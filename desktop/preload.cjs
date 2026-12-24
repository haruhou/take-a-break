const {contextBridge, ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('takeABreak',Object.freeze({
  showPet:()=>ipcRenderer.send('pet:show'),
  closePet:()=>ipcRenderer.send('pet:close'),
  showDesk:()=>ipcRenderer.send('desk:show'),
  setServer:(url)=>ipcRenderer.invoke('hub:set',url)
}));
