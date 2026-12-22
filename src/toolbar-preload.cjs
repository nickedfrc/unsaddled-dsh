const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('unsaddled',{
 state:()=>ipcRenderer.invoke('unsaddled:state'),
 toggle:(kind,index,enabled)=>ipcRenderer.invoke('unsaddled:toggle',{kind,index,enabled}),
 manage:()=>ipcRenderer.invoke('unsaddled:manage'),
 chat:()=>ipcRenderer.invoke('unsaddled:chat')
});
