'use strict';

const HUB_TIMEOUT_MS=30_000;
class HubResponseError extends Error {}

function validHub(input){
 if(typeof input!=='string'||input.length>300)throw Error('Invalid hub address.');
 let url;
 try{url=new URL(input.trim());}catch{throw Error('Enter a valid hub address, for example https://your-hub.example.');}
 if(!['https:','http:'].includes(url.protocol))throw Error('Use HTTPS or HTTP.');
 // Chat links may add one known attribution parameter. Never send it to the Hub.
 const attributionOnly=url.searchParams.size===1&&url.searchParams.get('utm_source')==='chatgpt.com';
 if(url.username||url.password||url.pathname!=='/'||(url.search&&!attributionOnly)||url.hash)throw Error('Enter only the hub origin (no path or credentials).');
 return url.origin;
}

/** The caller supplies Electron's default Session fetch, not Node's global fetch. */
async function checkHub(input,fetcher,{timeoutMs=HUB_TIMEOUT_MS}={}){
 const origin=validHub(input);
 const signal=AbortSignal.timeout(timeoutMs);
 try{
  const response=await fetcher(origin+'/api/health',{
   method:'GET',signal,redirect:'error',cache:'no-store',credentials:'omit'
  });
  if(!response.ok)throw new HubResponseError('The hub responded with HTTP '+response.status+'. Check its address and try again.');
  let body;
  try{body=await response.json();}catch(error){
   if(signal.aborted)throw error;
   throw new HubResponseError('This address is not a Take a break hub.');
  }
  if(body?.ok!==true||typeof body.version!=='string')throw new HubResponseError('This address is not a Take a break hub.');
  if(body.protocol!==2)throw new HubResponseError('This hub is running a different version. Ask the administrator to update it.');
  return body;
 }catch(error){
  if(signal.aborted||error?.name==='TimeoutError')throw Error('Connection timed out after '+Math.ceil(timeoutMs/1000)+' seconds. Check the hub address and your network, then try again.');
  if(error instanceof HubResponseError)throw error;
  const code=String(error?.message||'').match(/\bERR_[A-Z0-9_]+\b/)?.[0];
  throw Error('Could not connect to the hub'+(code?' ('+code+')':'')+'. Check that its /api/health page opens in your browser, then try again.');
 }
}
module.exports={validHub,checkHub,HUB_TIMEOUT_MS};
