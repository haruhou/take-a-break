'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const COLORS = ['biscuit','cream','cocoa','charcoal','peach','sage'];
const ACCESSORIES = ['none','bow','tie','bandana','glasses'];
const STATUSES = ['available','focus','meeting','break'];
const ACTIONS = ['coffee','lunch','highfive','pat','stretch','hello','message'];
const LIMIT = 10;
const TTL = 25_000;
const id = () => crypto.randomUUID();
const secret = () => crypto.randomBytes(32).toString('hex');
const hash = (v) => crypto.createHash('sha256').update(v).digest('hex');
function fail(status, message) { const err = new Error(message); err.status = status; throw err; }
function str(value, max, name, required = true) {
  if (typeof value !== 'string') { if (!required && value == null) return ''; fail(400, `${name} is required.`); }
  const result = value.trim();
  if ((required && !result) || result.length > max) fail(400, `${name} must be ${required ? '1–' : 'at most '}${max} characters.`);
  return result;
}
function option(value, list, name) { if (!list.includes(value)) fail(400, `Invalid ${name}.`); return value; }
function profile(body) { return {name:str(body.name,24,'Your name'), dogName:str(body.dogName,24,'Dog name'), color:option(body.color, COLORS,'color'), accessory:option(body.accessory,ACCESSORIES,'accessory')}; }
function createHub({dataFile = null} = {}) {
  let data = { rooms: {} };
  if (dataFile && fs.existsSync(dataFile)) data = JSON.parse(fs.readFileSync(dataFile,'utf8'));
  const lastSeen = new Map();
  const attempts = new Map();
  const lastSent = new Map();
  function save() {
    if (!dataFile) return;
    fs.mkdirSync(path.dirname(dataFile),{recursive:true});
    fs.writeFileSync(`${dataFile}.tmp`, JSON.stringify(data), {mode:0o600});
    fs.renameSync(`${dataFile}.tmp`, dataFile);
  }
  function reply(res,status,body) {
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(JSON.stringify(body));
  }
  async function readBody(req) {
    let size=0; const chunks=[];
    for await (const chunk of req) { size+=chunk.length; if (size>8192) fail(413,'Request too large.'); chunks.push(chunk); }
    try { const body=JSON.parse(Buffer.concat(chunks).toString() || '{}'); if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400,'Invalid body.'); return body; } catch { fail(400,'Invalid JSON.'); }
  }
  function authorize(req) {
    const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '')?.[1];
    if (!token) fail(401,'Please join a room first.');
    const digest = hash(token);
    for (const room of Object.values(data.rooms)) {
      const user = room.members.find(m=>m.tokenHash===digest);
      if (user) { lastSeen.set(user.id,Date.now()); return {room,user}; }
    }
    fail(401,'Your session has expired. Join again.');
  }
  function person(m) { const {tokenHash,...safe}=m; return {...safe, online:Date.now()-(lastSeen.get(m.id)||0)<TTL}; }
  function view(room,user) {
    return { room:{code:room.code,name:room.name,ownerId:room.ownerId,capacity:LIMIT}, me:person(user), members:room.members.map(person), events:room.events.filter(e=>e.from===user.id||e.to===user.id).slice(-60) };
  }
  function limitJoin(req) {
    const key=req.socket.remoteAddress; const now=Date.now();
    if(attempts.size>2000)for(const [k,v] of attempts)if(now-v.since>60_000)attempts.delete(k);
    const prev=attempts.get(key); const next=!prev||now-prev.since>60_000?{since:now,n:1}:{since:prev.since,n:prev.n+1}; attempts.set(key,next);
    if(next.n>30)fail(429,'Too many join attempts. Try again in a minute.');
  }
  function addMember(room,body) {
    if(room.members.length>=LIMIT) fail(409,'This room is full (10 members).');
    const token=secret(); const user={id:id(), ...profile(body), status:'available', tokenHash:hash(token)};
    room.members.push(user); lastSeen.set(user.id,Date.now());
    if(!room.ownerId)room.ownerId=user.id;
    save(); return {token,...view(room,user)};
  }
  async function api(req,res,url) {
    const route=url.pathname;
    if(req.method==='GET'&&route==='/api/health') return reply(res,200,{ok:true,version:'0.1.0'});
    if(req.method==='POST'&&['/api/rooms','/api/join'].includes(route)) {
      limitJoin(req); const body=await readBody(req); profile(body);
      if(route==='/api/rooms') {
        const name=str(body.roomName,40,'Room name'); let code;
        if(Object.keys(data.rooms).length>=500)fail(503,'Room limit reached. Ask the hub administrator.');
        do { code=crypto.randomBytes(6).toString('hex').toUpperCase(); } while(data.rooms[code]);
        const room={code,name,ownerId:null,members:[],events:[]}; data.rooms[code]=room;
        return reply(res,201,addMember(room,body));
      }
      const code=str(body.code,12,'Invite code').toUpperCase();
      if(!/^[A-F0-9]{12}$/.test(code)||!Object.hasOwn(data.rooms,code))fail(404,'Room not found. Check your invite code.');
      return reply(res,201,addMember(data.rooms[code],body));
    }
    const {room,user}=authorize(req);
    if(req.method==='GET'&&route==='/api/state') return reply(res,200,view(room,user));
    if(req.method==='PATCH'&&route==='/api/profile') {
      const body=await readBody(req); Object.assign(user,profile({...user,...body}),{status:option(body.status??user.status,STATUSES,'status')}); save(); return reply(res,200,view(room,user));
    }
    if(req.method==='POST'&&route==='/api/events') {
      const now=Date.now(); const body=await readBody(req);
      const target=room.members.find(m=>m.id===body.to);
      if(!target||target.id===user.id)fail(400,'Select another team member.');
      if(target.status==='focus'||target.status==='meeting')fail(409,`${target.name} is busy. Try again later.`);
      const type=option(body.type,ACTIONS,'interaction');
      const text=type==='message'?str(body.text,140,'Message'):'';
      if(now-(lastSent.get(user.id)||0)<1000)fail(429,'One paw at a time! Wait a second.');
      lastSent.set(user.id,now);
      const event={id:id(),from:user.id,fromName:user.name,to:target.id,toName:target.name,type,text,at:now};
      room.events.push(event); room.events=room.events.filter(e=>now-e.at<7*86400000).slice(-600); save(); return reply(res,201,{event});
    }
    if(req.method==='POST'&&route==='/api/leave') {
      room.members=room.members.filter(m=>m.id!==user.id); room.events=room.events.filter(e=>e.from!==user.id&&e.to!==user.id); lastSeen.delete(user.id);lastSent.delete(user.id);
      if(!room.members.length)delete data.rooms[room.code];
      else if(room.ownerId===user.id)room.ownerId=room.members[0].id;
      save();return reply(res,200,{ok:true});
    }
    if(req.method==='POST'&&route==='/api/remove') {
      if(room.ownerId!==user.id)fail(403,'Only the room owner can remove a member.');
      const body=await readBody(req), target=room.members.find(m=>m.id===body.memberId&&m.id!==user.id);
      if(!target)fail(404,'Member not found.'); room.members=room.members.filter(m=>m.id!==target.id); room.events=room.events.filter(e=>e.from!==target.id&&e.to!==target.id); lastSeen.delete(target.id);lastSent.delete(target.id);save();return reply(res,200,view(room,user));
    }
    fail(404,'Not found.');
  }
  const server=http.createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://localhost');
      if(url.pathname.startsWith('/api/')){
        // Same-origin browser requests only; no cross-origin access.
        const origin=req.headers.origin;
        if(origin && new URL(origin).host!==req.headers.host)fail(403,'Cross-origin request denied.');
        return await api(req,res,url);
      }
      const assets={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/app.js':'app.js','/dog.js':'dog.js'};
      const file=Object.hasOwn(assets,url.pathname)?assets[url.pathname]:null;
      if(req.method!=='GET'||!file)fail(404,'Not found.');
      const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
      res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer'}); res.end(fs.readFileSync(path.join(__dirname,'public',file)));
    } catch(err) { if(!res.headersSent)reply(res,err.status||500,{error:err.status?err.message:'Something went wrong on the hub.'}); else res.end(); if(!err.status)console.error(err.message); }
  });
  return server;
}
if(require.main===module){const host=process.env.HOST||'127.0.0.1'; const port=Number(process.env.PORT||3210); const dataFile=process.env.DATA_FILE||path.join(__dirname,'.data','rooms.json'); createHub({dataFile}).listen(port,host,()=>console.log(`Take a break hub: http://${host}:${port}`));}
module.exports={createHub};
