const fs=require('node:fs');const path=require('node:path');
function defaults(){return {showChat:true,showSkills:true,showTerminal:false,expanded:false,pins:[false,false,false,false,false],order:[0,1,2,3,4]};}
function normalize(value){
 if(!value||typeof value.showChat!=='boolean'||typeof value.showSkills!=='boolean'||typeof value.expanded!=='boolean'||(value.showTerminal!==undefined&&typeof value.showTerminal!=='boolean')||!Array.isArray(value.pins)||value.pins.length!==5||value.pins.some(v=>typeof v!=='boolean')||!Array.isArray(value.order)||value.order.length!==5||new Set(value.order).size!==5||value.order.some(v=>!Number.isInteger(v)||v<0||v>4))throw Error('Invalid toolbar preferences.');
 return {showChat:value.showChat,showSkills:value.showSkills,showTerminal:value.showTerminal??false,expanded:value.showSkills&&value.expanded,pins:[...value.pins],order:[...value.order]};
}
function read(data){try{return normalize(JSON.parse(fs.readFileSync(path.join(data,'toolbar.json'),'utf8')));}catch{return defaults();}}
function save(data,value){const prefs=normalize(value);fs.mkdirSync(data,{recursive:true,mode:0o700});const file=path.join(data,'toolbar.json');fs.writeFileSync(file+'.tmp',JSON.stringify(prefs,null,2)+'\n',{mode:0o600});fs.renameSync(file+'.tmp',file);return prefs;}
module.exports={read,save,defaults};
