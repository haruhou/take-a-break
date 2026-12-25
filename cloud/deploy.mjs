// Deploy an independent pilot to an already selected Cloudflare Workers Free account.
// No GitHub changes, paid-plan changes, custom domains, or unrelated project resources.
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const cwd=dirname(fileURLToPath(import.meta.url));
const wrangler=join(cwd,'node_modules/wrangler/bin/wrangler.js');
const configPath=join(cwd,'wrangler.deployed.json'),keyPath=join(cwd,'.cloud-admin-key');
const configTemplate=join(cwd,'wrangler.jsonc');
const run=(args,capture=false)=>{
 const p=spawnSync(process.execPath,[wrangler,...args],{cwd,encoding:'utf8',env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_HIDE_BANNER:'true'},stdio:capture?['inherit','pipe','inherit']:'inherit'});
 if(p.error||p.status!==0)throw new Error('Cloudflare command did not complete: '+args.join(' '));
 if(capture){return p.stdout;}return '';
};
const save=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n',{mode:0o600});
async function main(){
 if(!existsSync(wrangler))throw Error('Run npm ci --prefix cloud first.');
 console.log('Checking the Cloudflare account. If not signed in, run: cd cloud && npx wrangler login');
 run(['whoami']);
 const rl=createInterface({input:process.stdin,output:process.stdout});
 let approval;
 try{approval=await rl.question('Confirm in the Cloudflare dashboard that Workers is on the FREE plan, and that its shared quota has room. Type FREE to create/deploy only Take a break resources: ');}finally{rl.close();}
 if(approval.trim()!=='FREE')throw Error('Cancelled. No cloud resources were created or changed.');
 let config;
 if(existsSync(configPath)){
  config=JSON.parse(readFileSync(configPath,'utf8'));
  if(!/^take-a-break-team-[a-f0-9]{8}$/.test(config.name)||config.d1_databases?.[0]?.database_name!==config.name)throw Error('Unexpected deployment configuration. Stop and inspect it.');
 }else{
  config=JSON.parse(readFileSync(configTemplate,'utf8'));
  config.name='take-a-break-team-'+randomBytes(4).toString('hex');
  config.d1_databases[0].database_name=config.name;
  // Save the deployment identity before creation, so a partial run can be resumed.
  save(configPath,config);
 }
 const binding=config.d1_databases[0];
 if(binding.database_id==='00000000-0000-0000-0000-000000000000'){
  const getDatabase=()=>JSON.parse(run(['d1','list','--json','--config',configPath],true)).find(db=>db.name===config.name);
  let db=getDatabase();
  if(!db){run(['d1','create',config.name,'--location','apac','--config',configPath]);db=getDatabase();}
  const uuid=db?.uuid??db?.id;
  if(!/^[a-f0-9-]{36}$/i.test(uuid||''))throw Error('Could not identify the newly created D1 database.');
  binding.database_id=uuid;save(configPath,config);
 }
 if(!existsSync(keyPath))save(keyPath,{HUB_CREATE_KEY:randomBytes(32).toString('hex')});
 run(['d1','migrations','apply','DB','--remote','--config',configPath]);
 // Secrets are uploaded as a Worker secret (not plain config, not printed).
 const output=run(['deploy','--config',configPath,'--secrets-file',keyPath],true);
 console.log(output);
 const deployed=output.match(/https:\/\/[a-z0-9.-]+\.workers\.dev\b/i)?.[0];
 if(deployed){
  try{const response=await fetch(deployed+'/api/health',{signal:AbortSignal.timeout(10000)});const health=await response.json();if(!response.ok||health.protocol!==2||!health.createKeyRequired)throw Error('Unexpected health response');console.log('\nHub verified: '+deployed);}
  catch{console.log('\nDeployment returned '+deployed+' but this computer could not verify it. Test /api/health before inviting coworkers.');}
 }else{console.log('\nRead the Worker URL in Cloudflare Dashboard → Workers & Pages → '+config.name+'.');}
 console.log('Room owner only: open '+keyPath+' locally and copy HUB_CREATE_KEY. Do not share it with teammates or commit it.\nTeammates use the invite link you generate in the room.');
}
main().catch(err=>{console.error(err.message);process.exitCode=1;});
