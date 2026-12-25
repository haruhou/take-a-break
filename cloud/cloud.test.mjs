import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {fileURLToPath} from 'node:url';
const key='local-test-key-only';
const url='http://localhost';
async function setup(){
 const mf=new Miniflare(convertV4MiniflareOptions({name:'test-hub',modules:true,scriptPath:fileURLToPath(new URL('./worker.mjs',import.meta.url)),compatibilityDate:'2026-12-25',d1Databases:{DB:'test-hub'},bindings:{HUB_CREATE_KEY:key}}));
 const db=await mf.getD1Database('DB','test-hub');
 const schema=await readFile(new URL('./migrations/0001_initial.sql',import.meta.url),'utf8');
 for(const sql of schema.replace(/^--.*$/gm,'').split(';').filter(q=>q.trim()))await db.prepare(sql).run();
 async function call(route,{method='GET',body,token,origin}={}){
  const response=await mf.dispatchFetch(url+'/api/'+route,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(origin?{Origin:origin}:{})},...(body?{body:JSON.stringify(body)}:{})});
  return{status:response.status,body:await response.json()};
 }
 return{mf,db,call};
}
const dog=dogName=>({dogName,breed:'teddy',accessory:'none'});
test('Cloudflare runtime + D1: team security, capacity, both message modes, concurrent writes, removal',async()=>{
 const {mf,db,call}=await setup();
 try{
  const create=creationKey=>call('rooms',{method:'POST',body:{...dog('Mochi'),roomName:'Studio',creationKey}});
  const health=await call('health');assert.equal(health.body.protocol,2);assert.equal(health.body.pollIntervalMs,15000);
  assert.equal((await create('wrong')).status,403);
  const owner=await create(key);assert.equal(owner.status,201,JSON.stringify(owner.body));const a=owner.body;
  assert.equal((await create(key)).status,409);
  const join=dogName=>call('join',{method:'POST',body:{...dog(dogName),code:a.room.code}});
  const peers=await Promise.all(Array.from({length:9},(_,i)=>join('Dog '+i)));
  for(const p of peers)assert.equal(p.status,201,JSON.stringify(p.body));
  assert.equal((await join('Too many')).status,409);
  const [b,c,d]=peers.map(p=>p.body);
  const state=token=>call('state',{token});
  const send=(token,to,type,text)=>call('events',{method:'POST',token,body:{to,type,text}});
  const patch=(token,body)=>call('profile',{method:'PATCH',token,body});
  assert.equal((await state(undefined)).status,401);
  assert.equal((await call('state',{token:a.token,origin:'https://bad.example'})).status,403);
  assert.equal((await patch(c.token,{status:'meeting',breed:'corgi'})).status,200);
  assert.equal((await send(a.token,c.me.id,'coffee')).status,409);
  const [direct,broadcast]=await Promise.all([send(b.token,a.me.id,'message','Private'),send(a.token,'all','coffee')]);
  assert.equal(direct.status,201);assert.equal(broadcast.status,201);assert.equal(broadcast.body.event.recipientCount,8);assert.equal(broadcast.body.event.skippedCount,1);
  assert.ok(!('recipientIds' in broadcast.body.event));
  const aState=(await state(a.token)).body;assert.equal(aState.members.length,10);assert.equal(aState.events.length,2);
  assert.ok(!JSON.stringify(aState).includes('tokenHash'));
  assert.equal((await state(c.token)).body.events.length,0);
  assert.equal((await state(d.token)).body.events.length,1);
  assert.equal((await patch(c.token,{status:'available'})).status,200);assert.equal((await state(c.token)).body.events.length,0);
  assert.equal((await call('remove',{method:'POST',token:b.token,body:{memberId:d.me.id}})).status,403);
  assert.equal((await call('remove',{method:'POST',token:a.token,body:{memberId:d.me.id}})).status,200);assert.equal((await state(d.token)).status,401);
  const replacement=await join('New dog');assert.equal(replacement.status,201);assert.equal(replacement.body.events.length,0);
  const stored=await db.prepare('SELECT body FROM hub_state WHERE id=1').first();assert.ok(!stored.body.includes(a.token));
  assert.equal((await call('leave',{method:'POST',token:a.token})).status,200);assert.equal((await state(a.token)).status,401);
  const after=(await state(b.token)).body;assert.equal(after.events.length,0);assert.ok(after.room.ownerId!==a.me.id);
 }finally{await mf.dispose();}
});
