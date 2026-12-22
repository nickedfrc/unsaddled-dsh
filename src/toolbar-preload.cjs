const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('unsaddled',{
 state:()=>ipcRenderer.invoke('unsaddled:state'),
 toggle:(kind,index,enabled)=>ipcRenderer.invoke('unsaddled:toggle',{kind,index,enabled}),
 manage:()=>ipcRenderer.invoke('unsaddled:manage'),
 chat:()=>ipcRenderer.invoke('unsaddled:chat')
 ,preferences:()=>ipcRenderer.invoke('unsaddled:preferences')
 ,savePreferences:value=>ipcRenderer.invoke('unsaddled:preferences-save',value)
 ,setLevel:(index,level)=>ipcRenderer.invoke('unsaddled:toggle',{kind:'level',index,level})
 ,iconState:()=>ipcRenderer.invoke('unsaddled:icon-state')
 ,selectIcon:style=>ipcRenderer.invoke('unsaddled:icon-select',style)
 ,importIcon:()=>ipcRenderer.invoke('unsaddled:icon-import')
 ,mail:(action,value)=>ipcRenderer.invoke('unsaddled:mail',action,value)
});
