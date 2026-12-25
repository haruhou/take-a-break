'use strict';
// Run in actual Electron on the release's macOS/Windows runner.
const {app,session}=require('electron');
const http=require('node:http');
const assert=require('node:assert/strict');
const {checkHub}=require('../desktop/hub-connection.cjs');
app.disableHardwareAcceleration();
const watchdog=setTimeout(()=>{console.error('Electron network smoke watchdog expired');app.exit(1);},45_000);
app.whenReady().then(async()=>{
 let server;
 try{
  server=http.createServer((req,res)=>{
   if(req.url!=='/api/health'){res.writeHead(404);res.end();return;}
   // This intentionally exceeds the old 4.5-second connection cutoff.
   setTimeout(()=>{if(!res.destroyed){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,version:'0.3.0-review.3-cloud',protocol:2}));}},5200);
  });
  await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const url='http://127.0.0.1:'+server.address().port;
  const fetcher=(input,options)=>session.defaultSession.fetch(input,options);
  assert.equal((await checkHub(url,fetcher)).protocol,2);
  await assert.rejects(checkHub(url,fetcher,{timeoutMs:150}),/Connection timed out/);
  console.log('PASS: real Electron Session fetch accepted a health response after 5.2 seconds and respected a shorter timeout.');
  clearTimeout(watchdog);server.closeAllConnections();server.close();app.exit(0);
 }catch(err){console.error(err);clearTimeout(watchdog);server?.closeAllConnections();server?.close();app.exit(1);}
}).catch(err=>{console.error(err);clearTimeout(watchdog);app.exit(1);});
