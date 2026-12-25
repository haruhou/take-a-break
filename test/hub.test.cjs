'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHub}=require('../server.cjs');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
async function hub(options={}){const server=createHub(options);await new Promise(r=>server.listen(0,'127.0.0.1',r));return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(r=>server.close(r))};}
async function call(h,route,{method='GET',token,body,origin}={}){const res=await fetch(h.url+'/api/'+route,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(origin?{Origin:origin}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:res.status,body:await res.json()};}
const dog=(name='Mochi')=>({dogName:name,breed:'teddy',accessory:'tie'});
const create=(h,name='Alex')=>call(h,'rooms',{method:'POST',body:{...dog(name),roomName:'Design studio'}});
const join=(h,code,name)=>call(h,'join',{method:'POST',body:{...dog(name),code}});
test('independent rooms, invites, 10 member capacity and token isolation',async()=>{const h=await hub();try{
 const a=await create(h), another=await create(h,'Separate');assert.equal(a.status,201);assert.notEqual(a.body.room.code,another.body.room.code);assert.equal(a.body.members.length,1);assert.ok(!JSON.stringify(a.body.members).includes('tokenHash'));assert.ok(!Object.hasOwn(a.body.me,'name'));assert.ok(!Object.hasOwn(a.body.me,'color'));
 const code=a.body.room.code;for(let i=0;i<9;i++)assert.equal((await join(h,code,'Member '+i)).status,201);
 assert.equal((await join(h,code,'Extra')).status,409);assert.equal((await join(h,'000000000000','Wrong')).status,404);
 assert.equal((await call(h,'state')).status,401);
 const state=await call(h,'state',{token:a.body.token});assert.equal(state.body.members.length,10);assert.equal((await call(h,'state',{token:another.body.token})).body.members.length,1);
 }finally{await h.close();}});
test('office actions, messages, profiles, busy protection and direct privacy',async()=>{const h=await hub();try{
 const {body:a}=await create(h),{body:b}=await join(h,a.room.code,'Sam'),{body:c}=await join(h,a.room.code,'Jo'),{body:d}=await create(h,'Other room');
 const patch=await call(h,'profile',{method:'PATCH',token:b.token,body:{breed:'corgi',accessory:'glasses',status:'focus'}});
 assert.equal(patch.body.me.breed,'corgi');assert.equal(patch.body.me.accessory,'glasses');
 const send=(token,to,type,text)=>call(h,'events',{method:'POST',token,body:{to,type,text}});
 assert.equal((await send(a.token,b.me.id,'coffee')).status,409);
 assert.equal((await send(a.token,d.me.id,'coffee')).status,400);
 assert.equal((await call(h,'profile',{method:'PATCH',token:b.token,body:{status:'available'}})).status,200);
 assert.equal((await send(a.token,b.me.id,'coffee')).status,201);
 assert.equal((await send(b.token,a.me.id,'message','Coffee at 3?')).status,201);
 const received=await call(h,'state',{token:b.token}); assert.equal(received.body.events.length,2);assert.equal(received.body.events[1].text,'Coffee at 3?');assert.equal(received.body.events[1].fromName,'Sam');
 assert.equal((await call(h,'state',{token:c.token})).body.events.length,0);
 assert.equal((await call(h,'state',{token:d.token})).body.events.length,0);
 assert.equal((await call(h,'profile',{method:'PATCH',token:a.token,body:{breed:'invalid'}})).status,400);
 assert.equal((await call(h,'state',{token:a.token,origin:'https://bad.example'})).status,403);
 }finally{await h.close();}});
test('persistent room and removal/leave membership',async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'break-test-'));const dataFile=path.join(dir,'rooms.json');let h=await hub({dataFile});try{
 const {body:a}=await create(h),{body:b}=await join(h,a.room.code,'Sam');
 assert.equal((await call(h,'remove',{method:'POST',token:b.token,body:{memberId:a.me.id}})).status,403);
 await h.close();h=await hub({dataFile});const state=await call(h,'state',{token:a.token});assert.equal(state.body.members.length,2);
 assert.equal((await call(h,'remove',{method:'POST',token:a.token,body:{memberId:b.me.id}})).status,200);
 assert.equal((await call(h,'state',{token:b.token})).status,401);
 assert.equal((await call(h,'leave',{method:'POST',token:a.token})).status,200);
 assert.equal((await call(h,'state',{token:a.token})).status,401);
 assert.equal((await join(h,a.room.code,'No room')).status,404);
 }finally{await h.close();fs.rmSync(dir,{recursive:true,force:true});}});

test('all ten fixed-colour breeds and single dog name are valid',async()=>{const h=await hub();try{
 const {body:a}=await create(h,'Mochi');
 const breeds=['teddy','bichon','dachshund','dalmatian','golden','corgi','shiba','beagle','frenchie','shepherd'];
 for(const breed of breeds){const r=await call(h,'profile',{method:'PATCH',token:a.token,body:{breed,dogName:'Mochi'}});assert.equal(r.status,200);assert.equal(r.body.me.breed,breed);assert.equal(r.body.me.dogName,'Mochi');assert.ok(!Object.hasOwn(r.body.me,'name'));assert.ok(!Object.hasOwn(r.body.me,'color'));}
 assert.equal((await call(h,'profile',{method:'PATCH',token:a.token,body:{dogName:''}})).status,400);
 }finally{await h.close();}});
test('legacy profile migrates without disturbing the room or session',async()=>{const crypto=require('node:crypto'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'break-migration-'));const dataFile=path.join(dir,'rooms.json'),token='2'.repeat(64),hash=crypto.createHash('sha256').update(token).digest('hex');
 const legacy={rooms:{ABCDEF123456:{code:'ABCDEF123456',name:'Old studio',ownerId:'a',members:[{id:'a',name:'Old owner',dogName:'Mochi',color:'sage',accessory:'none',status:'available',tokenHash:hash},{id:'b',name:'Other',dogName:'Pip',color:'peach',accessory:'tie',status:'available',tokenHash:'unused'}],events:[{id:'ev',from:'b',to:'a',fromName:'Other',toName:'Old owner',type:'message',text:'Hello',at:Date.now()}]}}};fs.writeFileSync(dataFile,JSON.stringify(legacy));
 const h=await hub({dataFile});try{const r=await call(h,'state',{token});assert.equal(r.status,200);assert.equal(r.body.room.code,'ABCDEF123456');assert.equal(r.body.me.dogName,'Mochi');assert.equal(r.body.me.breed,'teddy');assert.ok(!Object.hasOwn(r.body.me,'name'));assert.equal(r.body.events[0].fromName,'Pip');assert.equal(r.body.events[0].text,'Hello');const persisted=JSON.parse(fs.readFileSync(dataFile));assert.ok(!Object.hasOwn(persisted.rooms.ABCDEF123456.members[0],'color'));}
 finally{await h.close();fs.rmSync(dir,{recursive:true,force:true});}});

test('broadcast reaches the eligible eight teammates in a full team, no duplicates or cross-room leaks',async()=>{
 const h=await hub();try{
  const {body:a}=await create(h,'Mochi'),peers=[];
  for(let i=0;i<9;i++){const r=await join(h,a.room.code,'Dog '+i);assert.equal(r.status,201);peers.push(r.body);}
  const {body:other}=await create(h,'Unrelated');
  assert.equal((await call(h,'profile',{method:'PATCH',token:peers[0].token,body:{status:'focus'}})).status,200);
  const send=(token,to,type,text)=>call(h,'events',{method:'POST',token,body:{to,type,text}});
  const sent=await send(a.token,'all','message','Coffee break in five?');
  assert.equal(sent.status,201);assert.equal(sent.body.event.to,'all');assert.equal(sent.body.event.recipientCount,8);assert.equal(sent.body.event.skippedCount,1);
  assert.ok(!Object.hasOwn(sent.body.event,'recipientIds'));
  const original=await call(h,'state',{token:a.token});assert.equal(original.body.events.length,1);
  for(const p of peers){
   const r=await call(h,'state',{token:p.token});
   if(p===peers[0]){assert.equal(r.body.events.length,0);continue;}
   assert.equal(r.body.events.length,1);assert.equal(r.body.events[0].id,sent.body.event.id);assert.equal(r.body.events[0].text,'Coffee break in five?');
   assert.equal(r.body.events[0].toName,'All dogs');
  }
  assert.equal((await call(h,'state',{token:other.token})).body.events.length,0);
  assert.equal((await send(a.token,'all','coffee')).status,429);
  assert.equal((await call(h,'profile',{method:'PATCH',token:peers[0].token,body:{status:'available'}})).status,200);
  assert.equal((await call(h,'state',{token:peers[0].token})).body.events.length,0);
  // A recipient removed after a broadcast stops having access; replacing them
  // does not expose an earlier broadcast to the new team member.
  assert.equal((await call(h,'remove',{method:'POST',token:a.token,body:{memberId:peers[1].me.id}})).status,200);
  assert.equal((await call(h,'state',{token:peers[1].token})).status,401);
  const replacement=await join(h,a.room.code,'New dog');assert.equal(replacement.status,201);assert.equal(replacement.body.events.length,0);
  assert.equal((await send(peers[2].token,peers[3].me.id,'message','Only for you')).status,201);
  assert.equal((await call(h,'state',{token:a.token})).body.events.length,1);
  const third=(await call(h,'state',{token:peers[3].token})).body.events;
  assert.equal(third.length,2);assert.equal(third.at(-1).text,'Only for you');
 }finally{await h.close();}
});
test('all-busy and singleton broadcast blocked; group action survives restart for only original recipients',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'break-broadcast-')),dataFile=path.join(dir,'rooms.json');let h=await hub({dataFile});
 try{
  const {body:a}=await create(h,'Mochi');
  const send=(token)=>call(h,'events',{method:'POST',token,body:{to:'all',type:'coffee'}});
  assert.equal((await send(a.token)).status,409);
  const {body:b}=await join(h,a.room.code,'Biscuit'),{body:c}=await join(h,a.room.code,'Pip');
  await call(h,'profile',{method:'PATCH',token:b.token,body:{status:'meeting'}});
  await call(h,'profile',{method:'PATCH',token:c.token,body:{status:'focus'}});
  assert.equal((await send(a.token)).status,409);
  await call(h,'profile',{method:'PATCH',token:c.token,body:{status:'available'}});
  const sent=await send(a.token);assert.equal(sent.status,201);assert.equal(sent.body.event.recipientCount,1);
  await h.close();h=await hub({dataFile});
  assert.equal((await call(h,'state',{token:b.token})).body.events.length,0);
  const r=await call(h,'state',{token:c.token});assert.equal(r.body.events[0].id,sent.body.event.id);assert.equal(r.body.events[0].type,'coffee');
  assert.equal((await join(h,a.room.code,'Late arrival')).body.events.length,0);
  await call(h,'leave',{method:'POST',token:c.token});
  assert.equal((await call(h,'state',{token:a.token})).body.events.length,0);
 }finally{await h.close();fs.rmSync(dir,{recursive:true,force:true});}
});
test('shared hub advertises its invitation origin and version, and serves all four sprite sheets',async()=>{
 const h=await hub({publicUrl:'http://192.168.1.20:3211'});try{
  const health=await call(h,'health');assert.equal(health.body.protocol,2);assert.equal(health.body.version,require('../package.json').version);
  const a=await create(h);assert.equal(a.body.room.hubUrl,'http://192.168.1.20:3211');
  for(const name of ['teddy-sprites.png','breeds-a.png','breeds-b.png','breeds-c.png']){
   const res=await fetch(h.url+'/'+name);assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/png');const bytes=Buffer.from(await res.arrayBuffer());assert.equal(bytes.subarray(1,4).toString(),'PNG');
  }
 }finally{await h.close();}
});
