const {contextBridge, ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('takeABreak',Object.freeze({
  setServer:(url,code)=>ipcRenderer.invoke('hub:set',url,code),
  resize:height=>ipcRenderer.send('pet:resize',height),
  dragStart:()=>ipcRenderer.send('pet:drag-start'),
  dragMove:(dx,dy)=>ipcRenderer.send('pet:drag-move',dx,dy),
  dragEnd:()=>ipcRenderer.send('pet:drag-end'),
  copyText:text=>ipcRenderer.invoke('pet:copy',text),
  quit:()=>ipcRenderer.send('pet:quit'),
  onOpenPanel:callback=>{ipcRenderer.on('pet:panel',(_event,key)=>callback(key));}
}));
