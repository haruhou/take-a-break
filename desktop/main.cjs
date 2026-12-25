'use strict';
const {app,BrowserWindow,ipcMain,Menu,screen,dialog,clipboard}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {createHub}=require('../server.cjs');
const {editingMenu,editingContext}=require('./edit-menu.cjs');
const reviewMode=require('../package.json').version.includes('-review');
if(reviewMode){const reviewPath=path.join(app.getPath('userData'),'review-v03');fs.mkdirSync(reviewPath,{recursive:true});app.setPath('userData',reviewPath);}
let pet,hub,localUrl,activeUrl,config,dragOrigin;
const WIDTH=300, MAX_HEIGHT=590, MIN_HEIGHT=205;
function loadConfig(){try{return JSON.parse(fs.readFileSync(config,'utf8'));}catch{return {};}}
function validHub(input){
 if(typeof input!=='string'||input.length>300)throw Error('Invalid hub address.');
 const url=new URL(input);if(url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Enter only the hub origin (no path or credentials).');
 if(url.protocol!=='https:'&&url.protocol!=='http:')throw Error('Use HTTPS or HTTP.');return url.origin;
}
async function connect(url){
 const response=await fetch(url+'/api/health',{signal:AbortSignal.timeout(4500),redirect:'error'});
 const body=await response.json();if(!response.ok||body.ok!==true||typeof body.version!=='string')throw Error('This address is not a Take a break hub.');
 if(body.protocol!==2)throw Error('This hub is running a different version. Ask the administrator to update it.');
}
function prefs(){return{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true};}
function guard(win){
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 for(const event of ['will-navigate','will-redirect'])win.webContents.on(event,(e,target)=>{try{if(new URL(target).origin!==activeUrl)e.preventDefault();}catch{e.preventDefault();}});
 win.webContents.session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
 // Keep the native clipboard actions in trusted, focused editing controls.
 // A native menu is required for standard Mac keyboard shortcuts.
 win.webContents.on('context-menu',(_event,params)=>{
  const template=editingContext(params);
  if(template)Menu.buildFromTemplate(template).popup({window:win});
 });
}
function fromTrusted(event){try{return pet&&!pet.isDestroyed()&&event.sender===pet.webContents&&new URL(event.senderFrame.url).origin===activeUrl;}catch{return false;}}
function clampBounds(x,y,w,h){
 const display=screen.getDisplayNearestPoint({x:Math.round(x+w/2),y:Math.round(y+h/2)}).workArea;
 const height=Math.min(h,display.height),width=Math.min(w,display.width);
 return{x:Math.round(Math.max(display.x,Math.min(x,display.x+display.width-width))),y:Math.round(Math.max(display.y,Math.min(y,display.y+display.height-height))),width,height};
}
function openPanel(key){
 showPet();
 if(pet&&!pet.webContents.isLoading())pet.webContents.send('pet:panel',key);
 else pet?.webContents.once('did-finish-load',()=>pet?.webContents.send('pet:panel',key));
}
function showPet(){
 if(pet&&!pet.isDestroyed()){pet.show();return;}
 const area=screen.getPrimaryDisplay().workArea;
 let bounds=clampBounds(area.x+area.width-WIDTH-10,area.y+area.height-MIN_HEIGHT-20,WIDTH,MIN_HEIGHT);
 pet=new BrowserWindow({title:'Take a break',...bounds,frame:false,transparent:true,alwaysOnTop:true,skipTaskbar:false,resizable:false,hasShadow:false,webPreferences:prefs(),show:false});
 guard(pet);pet.setAlwaysOnTop(true,'floating');pet.on('closed',()=>{pet=null;dragOrigin=null;});pet.once('ready-to-show',()=>pet.show());pet.loadURL(activeUrl);
}
app.whenReady().then(async()=>{
 config=path.join(app.getPath('userData'),'hub.json');
 hub=createHub({dataFile:path.join(app.getPath('userData'),'rooms.json')});
 await new Promise((resolve,reject)=>{hub.once('error',reject);hub.listen(reviewMode?3211:3210,'127.0.0.1',resolve);}).catch(async err=>{if(err.code!=='EADDRINUSE')throw err;await new Promise(resolve=>hub.listen(0,'127.0.0.1',resolve));});
 localUrl='http://127.0.0.1:'+hub.address().port;activeUrl=localUrl;
 if(process.env.TAKE_A_BREAK_SERVER||loadConfig().url){try{const url=validHub(process.env.TAKE_A_BREAK_SERVER||loadConfig().url);await connect(url);activeUrl=url;}catch{dialog.showErrorBox('Team hub unavailable','Starting the local hub. Reconnect from the compact pet setup or settings.');}}
 ipcMain.on('pet:resize',(event,height)=>{if(!fromTrusted(event)||!Number.isFinite(height))return;const b=pet.getBounds();const h=Math.max(MIN_HEIGHT,Math.min(MAX_HEIGHT,Math.round(height)));if(Math.abs(b.height-h)>1)pet.setBounds(clampBounds(b.x,b.y,b.width,h));});
 ipcMain.on('pet:drag-start',event=>{if(fromTrusted(event))dragOrigin=pet.getBounds();});
 ipcMain.on('pet:drag-move',(event,dx,dy)=>{if(!fromTrusted(event)||!dragOrigin||!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>10000||Math.abs(dy)>10000)return;const b=pet.getBounds();pet.setBounds(clampBounds(dragOrigin.x+dx,dragOrigin.y+dy,b.width,b.height));});
 ipcMain.on('pet:drag-end',event=>{if(fromTrusted(event))dragOrigin=null;});
 ipcMain.on('pet:quit',event=>{if(fromTrusted(event))app.quit();});
 ipcMain.handle('pet:copy',(event,text)=>{if(!fromTrusted(event)||typeof text!=='string'||text.length>1000)throw Error('Invalid clipboard request.');clipboard.writeText(text);return true;});
 ipcMain.handle('hub:set',async(event,input,code)=>{
  if(!fromTrusted(event))return{ok:false,error:'Untrusted request.'};
  try{const next=validHub(input);if(code!==undefined&&(typeof code!=='string'||!/^[A-F0-9]{12}$/.test(code)))throw Error('Invalid invite code.');if(next.startsWith('http:')&&next!==localUrl){
   const result=await dialog.showMessageBox(pet,{type:'warning',buttons:['Cancel','Connect anyway'],defaultId:0,cancelId:0,message:'This hub uses unencrypted HTTP.',detail:'Only connect on a trusted, approved private network. Other people on the network may be able to read messages.'});if(result.response!==1)return{ok:false,error:'Connection cancelled.'};}
   await connect(next);fs.writeFileSync(config,JSON.stringify({url:next}),{mode:0o600});activeUrl=next;const joinUrl=code?next+'/?code='+code:next;setTimeout(()=>pet?.loadURL(joinUrl),50);return{ok:true};
  }catch(err){return{ok:false,error:err.message};}
 });
 const menus=[{label:'Take a break',submenu:[{label:'Show desktop dog',click:showPet},{label:'Team room',click:()=>openPanel('team')},{label:'Customize buddy',click:()=>openPanel('settings')},{label:'Connect to hub',click:()=>openPanel('server')},{type:'separator'},{role:'quit'}]},editingMenu()];
 Menu.setApplicationMenu(Menu.buildFromTemplate(menus));
 showPet();
}).catch(err=>{dialog.showErrorBox('Could not start Take a break',err.message);app.quit();});
app.on('activate',showPet);app.on('window-all-closed',()=>app.quit());app.on('before-quit',()=>hub?.close());
