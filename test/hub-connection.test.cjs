'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validHub,checkHub,HUB_TIMEOUT_MS}=require('../desktop/hub-connection.cjs');
const healthy={ok:true,version:'0.3.0-review.3-cloud',protocol:2,cloud:true};
test('normalize safe pasted origin, strip only the known attribution query, reject paths and credentials',()=>{
 assert.equal(validHub(' https://team.example/ '),'https://team.example');
 assert.equal(validHub('https://team.example?utm_source=chatgpt.com'),'https://team.example');
 for(const invalid of ['https://team.example/api/health','https://a:b@team.example','https://team.example#x','https://team.example?code=abc','https://team.example?utm_source=chatgpt.com&code=abc','file:///tmp','not-a-hub'])assert.throws(()=>validHub(invalid));
});
test('use the injected browser network provider with a 30-second deadline, no credentials or redirects',async()=>{
 assert.equal(HUB_TIMEOUT_MS,30_000);
 await checkHub('https://team.example',async(input,opts)=>{
  assert.equal(input,'https://team.example/api/health');
  assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');assert.ok(opts.signal instanceof AbortSignal);
  return Response.json(healthy);
 });
});
test('accept slower valid health response and reject invalid or incompatible hubs',async()=>{
 const good=await checkHub('https://team.example',async()=>{await new Promise(r=>setTimeout(r,80));return Response.json(healthy);},{timeoutMs:500});
 assert.equal(good.protocol,2);
 await assert.rejects(checkHub('https://team.example',async()=>Response.json({...healthy,protocol:99})),/different version/);
 await assert.rejects(checkHub('https://team.example',async()=>new Response('<html>oops</html>')),/not a Take a break hub/);
 await assert.rejects(checkHub('https://team.example',async()=>new Response('unavailable',{status:503})),/HTTP 503/);
});
test('give actionable timeout and proxy/network errors',async()=>{
 const keepAlive=setTimeout(()=>{},100);
 try{
  await assert.rejects(checkHub('https://team.example',(_url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true})),{timeoutMs:20}),/Connection timed out/);
 }finally{clearTimeout(keepAlive);}
 await assert.rejects(checkHub('https://team.example',async()=>{throw Error('net::ERR_PROXY_CONNECTION_FAILED');}),/ERR_PROXY_CONNECTION_FAILED/);
});
