'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHub}=require('../server.cjs');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
async function hub(options={}){const server=createHub(options);await new Promise(r=>server.listen(0,'127.0.0.1',r));return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(r=>server.close(r))};}
async function call(h,route,{method='GET',token,body,origin}={}){const res=await fetch(h.url+'/api/'+route,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(origin?{Origin:origin}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:res.status,body:await res.json()};}
const dog=(name='Alex')=>({name,dogName:name+'s dog',color:'biscuit',accessory:'tie'});
const create=(h,name='Alex')=>call(h,'rooms',{method:'POST',body:{...dog(name),roomName:'Design studio'}});
const join=(h,code,name)=>call(h,'join',{method:'POST',body:{...dog(name),code}});
test('independent rooms, invites, 10 member capacity and token isolation',async()=>{const h=await hub();try{
 const a=await create(h), another=await create(h,'Separate');assert.equal(a.status,201);assert.notEqual(a.body.room.code,another.body.room.code);assert.equal(a.body.members.length,1);assert.ok(!JSON.stringify(a.body.members).includes('tokenHash'));
 const code=a.body.room.code;for(let i=0;i<9;i++)assert.equal((await join(h,code,'Member '+i)).status,201);
 assert.equal((await join(h,code,'Extra')).status,409);assert.equal((await join(h,'000000000000','Wrong')).status,404);
 assert.equal((await call(h,'state')).status,401);
 const state=await call(h,'state',{token:a.body.token});assert.equal(state.body.members.length,10);assert.equal((await call(h,'state',{token:another.body.token})).body.members.length,1);
 }finally{await h.close();}});
test('office actions, messages, profiles, busy protection and direct privacy',async()=>{const h=await hub();try{
 const {body:a}=await create(h),{body:b}=await join(h,a.room.code,'Sam'),{body:c}=await join(h,a.room.code,'Jo'),{body:d}=await create(h,'Other room');
 const patch=await call(h,'profile',{method:'PATCH',token:b.token,body:{color:'sage',accessory:'glasses',status:'focus'}});
 assert.equal(patch.body.me.color,'sage');assert.equal(patch.body.me.accessory,'glasses');
 const send=(token,to,type,text)=>call(h,'events',{method:'POST',token,body:{to,type,text}});
 assert.equal((await send(a.token,b.me.id,'coffee')).status,409);
 assert.equal((await send(a.token,d.me.id,'coffee')).status,400);
 assert.equal((await call(h,'profile',{method:'PATCH',token:b.token,body:{status:'available'}})).status,200);
 assert.equal((await send(a.token,b.me.id,'coffee')).status,201);
 assert.equal((await send(b.token,a.me.id,'message','Coffee at 3?')).status,201);
 const received=await call(h,'state',{token:b.token}); assert.equal(received.body.events.length,2);assert.equal(received.body.events[1].text,'Coffee at 3?');
 assert.equal((await call(h,'state',{token:c.token})).body.events.length,0);
 assert.equal((await call(h,'state',{token:d.token})).body.events.length,0);
 assert.equal((await call(h,'profile',{method:'PATCH',token:a.token,body:{color:'invalid'}})).status,400);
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
