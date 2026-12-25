// Independently hosted, protocol-2 Take a break hub. No other project data or bindings.
const VERSION='0.3.0-review.3-cloud';
const BREEDS=['teddy','bichon','dachshund','dalmatian','golden','corgi','shiba','beagle','frenchie','shepherd'];
const ACCESSORIES=['none','bow','tie','bandana','glasses'];
const STATUSES=['available','focus','meeting','break'];
const ACTIONS=['coffee','lunch','highfive','pat','stretch','hello','message'];
const LIMIT=10, HISTORY=7*86400000, TTL=75_000, POLL=15_000;
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const digest=async value=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
const id=()=>crypto.randomUUID();
function fail(status,message){throw Object.assign(new Error(message),{status});}
function str(value,max,name){if(typeof value!=='string'||!value.trim()||value.trim().length>max)fail(400,`${name} must be 1–${max} characters.`);return value.trim();}
function option(value,list,name){if(!list.includes(value))fail(400,`Invalid ${name}.`);return value;}
function profile(body){return{dogName:str(body.dogName,24,'Dog name'),breed:option(body.breed??'teddy',BREEDS,'breed'),accessory:option(body.accessory??'none',ACCESSORIES,'accessory')};}
function json(body,status=200){return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});}
async function body(req){
 const reader=req.body?.getReader();if(!reader)return {};
 const parts=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();fail(413,'Request too large.');}parts.push(value);}}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let at=0;for(const part of parts){bytes.set(part,at);at+=part.length;}
 let data;try{data=JSON.parse(new TextDecoder().decode(bytes)||'{}');}catch{fail(400,'Invalid JSON.');}
 if(!data||typeof data!=='object'||Array.isArray(data))fail(400,'Invalid body.');return data;
}
async function load(db){
 const row=await db.prepare('SELECT revision, body FROM hub_state WHERE id=1').first();
 if(!row)fail(503,'Hub storage is not initialized.');return{revision:row.revision,...JSON.parse(row.body)};
}
// Every membership/status/message change uses an atomic conditional write.
// Concurrent operations retry on a fresh snapshot instead of overwriting each other.
async function mutate(db,fn){
 for(let attempt=0;attempt<12;attempt++){
  const snapshot=await load(db),result=fn(snapshot);
  const saved=await db.prepare('UPDATE hub_state SET body=?, revision=revision+1 WHERE id=1 AND revision=?')
   .bind(JSON.stringify({room:snapshot.room}),snapshot.revision).run();
  if(saved.meta.changes===1)return result;
 }
 fail(503,'The team hub is busy. Please try again.');
}
async function creationKey(env,input){
 if(!env.HUB_CREATE_KEY||typeof input!=='string'||input.length>128)fail(403,'A valid hub creation key is required.');
 const [a,b]=await Promise.all([digest(input),digest(env.HUB_CREATE_KEY)]);
 let difference=0;for(let i=0;i<a.length;i++)difference|=a.charCodeAt(i)^b.charCodeAt(i);
 if(difference)fail(403,'A valid hub creation key is required.');
}
async function admission(db){
 const minute=Math.floor(Date.now()/60000);
 const r=await db.prepare('INSERT INTO admissions (id,window,attempts) VALUES (1,?,1) ON CONFLICT(id) DO UPDATE SET window=excluded.window, attempts=CASE WHEN admissions.window=excluded.window THEN admissions.attempts+1 ELSE 1 END WHERE admissions.window<>excluded.window OR admissions.attempts<60').bind(minute).run();
 if(!r.meta.changes)fail(429,'Too many join attempts. Try again in a minute.');
}
async function authHash(req){const token=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('Authorization')||'')?.[1];if(!token)fail(401,'Please join a room first.');return digest(token);}
function authorize(room,hash){const user=room?.members.find(m=>m.tokenHash===hash);if(!user)fail(401,'Your session has expired. Join again.');return user;}
async function touch(db,memberId){
 const now=Date.now();
 await db.prepare('INSERT INTO presence(member_id,last_seen) VALUES (?,?) ON CONFLICT(member_id) DO UPDATE SET last_seen=excluded.last_seen WHERE presence.last_seen < ?').bind(memberId,now,now-40000).run();
}
function eventView({recipientIds,...visible}){return visible;}
const busy=m=>m.status==='focus'||m.status==='meeting';
const visible=(ev,memberId)=>ev.from===memberId||ev.to===memberId||(ev.to==='all'&&ev.recipientIds?.includes(memberId));
function prune(room,now=Date.now()){room.events=room.events.filter(e=>now-e.at<HISTORY).slice(-600);}
async function view(db,room,user,origin){
 const members=room.members;
 const result=await db.prepare('SELECT member_id,last_seen FROM presence WHERE member_id IN ('+members.map(()=>'?').join(',')+')').bind(...members.map(m=>m.id)).all();
 const seen=new Map(result.results.map(r=>[r.member_id,r.last_seen]));
 const person=m=>({id:m.id,dogName:m.dogName,breed:m.breed,accessory:m.accessory,status:m.status,online:Date.now()-(seen.get(m.id)||0)<TTL});
 return {room:{code:room.code,name:room.name,ownerId:room.ownerId,capacity:LIMIT,hubUrl:origin},me:person(user),members:members.map(person),events:room.events.filter(ev=>Date.now()-ev.at<HISTORY&&visible(ev,user.id)).slice(-60).map(eventView),pollIntervalMs:POLL};
}
function erase(room,memberId){
 room.members=room.members.filter(m=>m.id!==memberId);
 room.events=room.events.filter(e=>e.from!==memberId&&e.to!==memberId);
 for(const ev of room.events)if(ev.to==='all')ev.recipientIds=(ev.recipientIds||[]).filter(x=>x!==memberId);
 room.events=room.events.filter(e=>e.to!=='all'||e.recipientIds.length);
 if(room.ownerId===memberId)room.ownerId=room.members[0]?.id;
}
async function api(req,env,url){
 const db=env.DB,route=url.pathname,method=req.method,origin=url.origin;
 if(req.headers.has('Origin')&&req.headers.get('Origin')!==origin)fail(403,'Cross-origin request denied.');
 if(method==='GET'&&route==='/api/health')return json({ok:true,version:VERSION,protocol:2,cloud:true,createKeyRequired:true,pollIntervalMs:POLL});
 if(method==='POST'&&['/api/rooms','/api/join'].includes(route)){
  const input=await body(req),details=profile(input),creating=route==='/api/rooms';
  await admission(db);
  if(creating)await creationKey(env,input.creationKey);
  const name=creating?str(input.roomName,40,'Room name'):null,code=creating?random(6).toUpperCase():str(input.code,12,'Invite code').toUpperCase();
  const token=random(32),user={id:id(),...details,status:'available',tokenHash:await digest(token),lastSent:0};
  const room=await mutate(db,snapshot=>{
   if(creating){if(snapshot.room)fail(409,'This hub already has a team room. Ask the owner for an invite.');snapshot.room={code,name,ownerId:user.id,members:[],events:[]};}
   const r=snapshot.room;if(!r||r.code!==code)fail(404,'Room not found. Check your invite code.');
   if(r.members.length>=LIMIT)fail(409,'This room is full (10 members).');
   r.members.push(user);return r;
  });
  await touch(db,user.id);return json({token,...await view(db,room,user,origin)},201);
 }
 const hash=await authHash(req);
 if(method==='GET'&&route==='/api/state'){
  const {room}=await load(db),user=authorize(room,hash);
  await touch(db,user.id);return json(await view(db,room,user,origin));
 }
 const allowed=(method==='PATCH'&&route==='/api/profile')||(method==='POST'&&['/api/events','/api/leave','/api/remove'].includes(route));
 if(!allowed)fail(404,'Not found.');
 const input=await body(req);
 const result=await mutate(db,snapshot=>{
  const room=snapshot.room,user=authorize(room,hash);
  if(route==='/api/profile'){
   Object.assign(user,profile({...user,...input}),{status:option(input.status??user.status,STATUSES,'status')});
   for(const ev of room.events){if(ev.from===user.id)ev.fromName=user.dogName;if(ev.to===user.id)ev.toName=user.dogName;}
   return{room,user};
  }
  if(route==='/api/events'){
   const now=Date.now(),broadcast=input.to==='all',peers=room.members.filter(m=>m.id!==user.id),target=broadcast?null:peers.find(m=>m.id===input.to);
   if(!broadcast&&!target)fail(400,'Select another team member.');
   if(!broadcast&&busy(target))fail(409,`${target.dogName} is busy. Try again later.`);
   const recipients=broadcast?peers.filter(m=>!busy(m)):[target];
   if(!recipients.length)fail(409,peers.length?'All other dogs are busy. Try again later.':'Invite someone to your room first.');
   const type=option(input.type,ACTIONS,'interaction'),text=type==='message'?str(input.text,140,'Message'):'';
   if(now-user.lastSent<1000)fail(429,'One paw at a time! Wait a second.');
   user.lastSent=now;
   const event={id:id(),from:user.id,fromName:user.dogName,to:broadcast?'all':target.id,toName:broadcast?'All dogs':target.dogName,type,text,at:now,...(broadcast?{recipientIds:recipients.map(m=>m.id),recipientCount:recipients.length,skippedCount:peers.length-recipients.length}:{})};
   room.events.push(event);prune(room,now);return{event,user};
  }
  if(route==='/api/remove'){
   if(room.ownerId!==user.id)fail(403,'Only the room owner can remove a member.');
   const target=room.members.find(m=>m.id===input.memberId&&m.id!==user.id);
   if(!target)fail(404,'Member not found.');erase(room,target.id);return{room,user,removed:target.id};
  }
  erase(room,user.id);if(!room.members.length)snapshot.room=null;return{left:user.id};
 });
 if(result.left||result.removed)await db.prepare('DELETE FROM presence WHERE member_id=?').bind(result.left||result.removed).run();
 if(result.left)return json({ok:true});
 await touch(db,result.user.id);
 if(result.event)return json({event:eventView(result.event)},201);
 return json(await view(db,result.room,result.user,origin));
}
export default{
 async fetch(req,env){
  const url=new URL(req.url);
  if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(req);
  try{return await api(req,env,url);}catch(err){return json({error:err.status?err.message:'Something went wrong on the hub.'},err.status||500);}
 },
 async scheduled(_event,env){
  // Expired events disappear from responses exactly after seven days; delete
  // old stored records daily, even when nobody sends new interactions.
  const db=env.DB,{room}=await load(db);
  if(room?.events.some(e=>Date.now()-e.at>=HISTORY))await mutate(db,s=>{if(s.room)prune(s.room);});
  await db.prepare('DELETE FROM presence WHERE last_seen<?').bind(Date.now()-86400000).run();
 }
};
