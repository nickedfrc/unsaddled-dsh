const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('unsaddledSkills',{
 state:()=>ipcRenderer.invoke('unsaddled:skills-state'),
 expanded:value=>ipcRenderer.invoke('unsaddled:skills-expanded',value),
 toggle:(index,enabled)=>ipcRenderer.invoke('unsaddled:skills-toggle',{kind:'skill',index,enabled}),
 level:(index,level)=>ipcRenderer.invoke('unsaddled:skills-toggle',{kind:'level',index,level}),
 settings:()=>ipcRenderer.invoke('unsaddled:skills-settings'),
 mail:()=>ipcRenderer.invoke('unsaddled:skills-mail'),
 manage:()=>ipcRenderer.invoke('unsaddled:skills-manage')
});
