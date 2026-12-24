'use strict';
const {app,BrowserWindow,ipcMain,Menu,screen,dialog}=require('electron');
const fs=require('node:fs');const path=require('node:path');
const {createHub}=require('../server.cjs');
let desk,pet,hub,localUrl,activeUrl,config;
function loadConfig(){try{return JSON.parse(fs.readFileSync(config,'utf8'));}catch{return {};}}
function validHub(input){
 if(typeof input!=='string'||input.length>300)throw Error('Invalid hub address.');
 const url=new URL(input);if(url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Enter only the hub origin (no path or credentials).');
 if(url.protocol!=='https:'&&url.protocol!=='http:')throw Error('Use HTTPS or HTTP.');
 return url.origin;
}
function guarded(win){
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',(e,target)=>{try{if(new URL(target).origin!==activeUrl)e.preventDefault();}catch{e.preventDefault();}});
 win.webContents.on('will-redirect',(e,target)=>{try{if(new URL(target).origin!==activeUrl)e.preventDefault();}catch{e.preventDefault();}});
 win.webContents.session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
}
async function connect(url){
 const response=await fetch(url+'/api/health',{signal:AbortSignal.timeout(4500),redirect:'error'});
 const body=await response.json();if(!response.ok||body.ok!==true||typeof body.version!=='string')throw Error('This address is not a Take a break hub.');
}
function prefs(){return {preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true};}
function showDesk(){
 if(desk&&!desk.isDestroyed()){desk.show();desk.focus();return;}
 desk=new BrowserWindow({title:'Take a break',width:1100,height:800,minWidth:760,minHeight:600,backgroundColor:'#f8f6ef',webPreferences:prefs(),show:false});
 guarded(desk);desk.once('ready-to-show',()=>desk.show());desk.on('closed',()=>{desk=null;});desk.loadURL(activeUrl);
}
function showPet(){
 if(pet&&!pet.isDestroyed()){pet.showInactive();return;}
 const area=screen.getPrimaryDisplay().workArea;pet=new BrowserWindow({title:'Desk buddy',width:235,height:245,x:area.x+area.width-255,y:area.y+area.height-265,frame:false,transparent:true,alwaysOnTop:true,skipTaskbar:true,resizable:false,hasShadow:false,webPreferences:prefs(),show:false});
 guarded(pet);pet.setAlwaysOnTop(true,'floating');pet.on('closed',()=>{pet=null;});pet.once('ready-to-show',()=>pet.showInactive());pet.loadURL(activeUrl+'/?pet=1');
}
function fromTrusted(e){try{return new URL(e.senderFrame.url).origin===activeUrl&&[desk,pet].some(w=>w&&!w.isDestroyed()&&w.webContents===e.sender);}catch{return false;}}
app.whenReady().then(async()=>{
 config=path.join(app.getPath('userData'),'hub.json');
 hub=createHub({dataFile:path.join(app.getPath('userData'),'rooms.json')});
 await new Promise((resolve,reject)=>{hub.once('error',reject);hub.listen(3210,'127.0.0.1',resolve);}).catch(async err=>{if(err.code!=='EADDRINUSE')throw err;await new Promise(resolve=>hub.listen(0,'127.0.0.1',resolve));});
 localUrl='http://127.0.0.1:'+hub.address().port;activeUrl=localUrl;
 if(process.env.TAKE_A_BREAK_SERVER||loadConfig().url){try{const url=validHub(process.env.TAKE_A_BREAK_SERVER||loadConfig().url);await connect(url);activeUrl=url;}catch{dialog.showErrorBox('Team hub unavailable','Starting the local hub. You can reconnect to your team hub from the welcome screen or settings.');}}
 ipcMain.on('pet:show',e=>{if(fromTrusted(e))showPet();});ipcMain.on('pet:close',e=>{if(fromTrusted(e)&&e.sender===pet?.webContents)pet.close();});ipcMain.on('desk:show',e=>{if(fromTrusted(e))showDesk();});
 ipcMain.handle('hub:set',async(e,input)=>{if(!fromTrusted(e))return {ok:false,error:'Untrusted request.'};try{const next=validHub(input);if(next.startsWith('http:')&&next!==localUrl){const result=await dialog.showMessageBox(desk,{type:'warning',buttons:['Cancel','Connect anyway'],defaultId:0,cancelId:0,message:'This hub uses unencrypted HTTP.',detail:'Only connect on a trusted, approved private network. Other people on the network may be able to read messages.'});if(result.response!==1)return {ok:false,error:'Connection cancelled.'};}
 await connect(next);fs.writeFileSync(config,JSON.stringify({url:next}),{mode:0o600});activeUrl=next;if(pet)pet.close();setTimeout(()=>desk?.loadURL(activeUrl),50);return {ok:true};}catch(err){return {ok:false,error:err.message};}});
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Take a break',submenu:[{label:'Open team room',click:showDesk},{label:'Show desktop dog',click:showPet},{label:'Hide desktop dog',click:()=>pet?.hide()},{type:'separator'},{role:'quit'}]}]));
 showDesk();
}).catch(err=>{dialog.showErrorBox('Could not start Take a break',err.message);app.quit();});
app.on('activate',showDesk);app.on('window-all-closed',()=>app.quit());app.on('before-quit',()=>hub?.close());
