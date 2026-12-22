const {app,BrowserWindow,WebContentsView,Menu,shell,dialog,ipcMain,nativeImage}=require('electron');
const path=require('node:path');
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const toolbarSettings=require('./toolbar-settings.cjs');
const product='Unsaddled DSH';
app.setName(product);
const data=process.env.UNSADDLED_HOME||path.join(app.getPath('appData'),product);
app.setPath('userData',data);
if(process.env.UNSADDLED_DESKTOP_SMOKE_DIR)app.disableHardwareAcceleration();
const root=path.resolve(__dirname,'..');
const icons=require('./icon-settings.cjs')(nativeImage,data,path.join(root,'assets/icon-macos.png'),image=>{if(process.platform==='darwin')app.dock.setIcon(image);else if(window&&!window.isDestroyed())window.setIcon(image);});
let window,view,child,controlURL,chatURL,quitting=false,owned=false,settingsVisible=false;
function resizeView(){if(window&&!window.isDestroyed()&&view){const [width,height]=window.getContentSize();view.setBounds({x:0,y:0,width,height});}}
function openSettings(){settingsVisible=true;if(view)view.setVisible(false);window?.webContents.focus();window?.webContents.executeJavaScript('window.refreshMail?.()').catch(()=>{});}
function openMailSettings(){openSettings();window?.webContents.executeJavaScript('document.getElementById("mailbox").scrollIntoView({block:"start"});window.refreshMail?.()').catch(()=>{});}
function resumeChat(){settingsVisible=false;if(view){view.setVisible(true);view.webContents.focus();}}
const errors=[];
function progress(stage,error){const folder=process.env.UNSADDLED_DESKTOP_SMOKE_DIR;if(!folder)return;fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'startup.json'),JSON.stringify({stage,error:error?.stack||error?.message||null},null,2));}
function external(url){try{const parsed=new URL(url);if(['https:','http:'].includes(parsed.protocol))shell.openExternal(url);}catch{}}
async function showPage(url){if(window&&!window.isDestroyed()){settingsVisible=false;view.setVisible(true);await view.webContents.loadURL(url);}}
async function openChat(){if(!controlURL)return;const state=await(await fetch(controlURL+'api/state')).json();if(state.state==='running'){chatURL=state.chatUrl;await showPage(chatURL);}else await showPage(controlURL);}
async function controlState(){if(!controlURL)return;return (await fetch(controlURL+'api/state')).json();}
function toolbarState(state){return {state:state.state,skills:state.config.skills.map(s=>({name:s.name,enabled:s.enabled,configured:Boolean(s.instructions.trim()),level:s.level||'medium'}))};}
let applying=false;
async function toggleSetting(value,{reload=true}={}){
 if(applying)throw Error('A setting change is already running.');
 if(!value||!['grill','skill','level'].includes(value.kind)||(value.kind!=='level'&&typeof value.enabled!=='boolean')||(value.kind==='level'&&!['light','medium','heavy'].includes(value.level)))throw Error('Invalid skill setting.');
 applying=true;
 try{const state=await controlState();if(!state)throw Error('Workspace is starting.');const config=state.config;
 const index=value.kind==='grill'?1:value.index;if(!Number.isInteger(index)||index<0||index>4)throw Error('Invalid skill slot.');if(value.kind==='level')config.skills[index].level=value.level;else{if(value.enabled&&!config.skills[index].instructions.trim())throw Error('Add instructions in Manage skills first.');config.skills[index].enabled=value.enabled;}
 const response=await fetch(controlURL+'api/apply',{method:'POST',headers:{Origin:new URL(controlURL).origin,'Content-Type':'application/json'},body:JSON.stringify(config)});const result=await response.json();if(!response.ok)throw Error(result.error);
 if(reload)await openChat();return toolbarState(await controlState());
 }finally{applying=false;}
}
function registerToolbar(){
 const handle=(channel,fn)=>ipcMain.handle(channel,(event,...args)=>{if(event.sender!==window.webContents)throw Error('Toolbar request denied.');return fn(...args);});
 handle('unsaddled:state',async()=>{const state=await controlState();return state?toolbarState(state):null;});
 handle('unsaddled:toggle',toggleSetting);
 handle('unsaddled:manage',()=>controlURL&&showPage(controlURL+'#skills'));
 handle('unsaddled:chat',resumeChat);
 handle('unsaddled:preferences',()=>toolbarSettings.read(data));
 handle('unsaddled:preferences-save',value=>toolbarSettings.save(data,value));
 handle('unsaddled:icon-state',()=>icons.state());
 handle('unsaddled:icon-select',style=>icons.select(style));
 handle('unsaddled:mail',async(action,value)=>{
  if(!['state','login','settings','replies','send','disconnect'].includes(action))throw Error('Invalid mailbox action.');
  if(!controlURL)throw Error('Workspace is starting.');
  const options=action==='state'?{}:{method:'POST',headers:{Origin:new URL(controlURL).origin,'Content-Type':'application/json'},body:JSON.stringify(value||{})};
  const response=await fetch(controlURL+'api/mail'+(action==='state'?'':'/'+action),{...options,signal:AbortSignal.timeout(30000)});
  const result=await response.json();if(!response.ok)throw Error(result.error);return result;
 });
 handle('unsaddled:icon-import',async()=>{const result=await dialog.showOpenDialog(window,{title:'Choose application icon',properties:['openFile'],filters:[{name:'PNG or JPEG image',extensions:['png','jpg','jpeg']}]});return result.canceled?icons.state():icons.importFile(result.filePaths[0]);});
 const skillHandle=(channel,fn)=>ipcMain.handle(channel,(event,...args)=>{
  if(event.sender!==view.webContents||event.senderFrame!==view.webContents.mainFrame||!chatURL||new URL(event.senderFrame.url).origin!==new URL(chatURL).origin)throw Error('Skill request denied.');
  return fn(...args);
 });
 skillHandle('unsaddled:skills-state',async()=>{const state=await controlState();return state?{...toolbarState(state),preferences:toolbarSettings.read(data)}:null;});
 skillHandle('unsaddled:skills-expanded',expanded=>{if(typeof expanded!=='boolean')throw Error('Invalid expanded state.');return toolbarSettings.save(data,{...toolbarSettings.read(data),expanded});});
 skillHandle('unsaddled:skills-settings',openSettings);
 skillHandle('unsaddled:skills-mail',openMailSettings);
 skillHandle('unsaddled:skills-manage',()=>controlURL&&showPage(controlURL+'#skills'));
 skillHandle('unsaddled:skills-toggle',async value=>{if(!value||!['skill','level'].includes(value.kind))throw Error('Invalid skill request.');const state=await toggleSetting(value,{reload:false});setTimeout(()=>{if(!quitting)openChat().catch(error=>errors.push(String(error)));},300);return state;});

}
async function stop(){if(controlURL&&owned){try{await fetch(controlURL+'api/quit',{method:'POST',headers:{Origin:new URL(controlURL).origin,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)});}catch{child?.kill();}}else{child?.kill();}}
function menu(){Menu.setApplicationMenu(Menu.buildFromTemplate([
 ...(process.platform==='darwin'?[{label:product,submenu:[{role:'about'},{type:'separator'},{role:'quit'}]}]:[]),
 {label:'File',submenu:[{label:'Chat',accelerator:'CmdOrCtrl+1',click:()=>openChat().catch(error=>dialog.showErrorBox(product,error.message))},{label:'App settings',accelerator:'CmdOrCtrl+,',click:openSettings},{id:'unsaddled-outgoing-mail',label:'Outgoing mail',click:openMailSettings},{label:'Control panel',click:()=>controlURL&&showPage(controlURL)},{type:'separator'},{role:'quit'}]},
 {label:'Edit',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
 {label:'View',submenu:[{label:'Reload chat',accelerator:'CmdOrCtrl+R',click:()=>view.webContents.reload()},{label:'Force reload chat',click:()=>view.webContents.reloadIgnoringCache()},{type:'separator'},{label:'Actual size',accelerator:'CmdOrCtrl+0',click:()=>view.webContents.setZoomLevel(0)},{label:'Zoom in',accelerator:'CmdOrCtrl+=',click:()=>view.webContents.setZoomLevel(view.webContents.getZoomLevel()+0.5)},{label:'Zoom out',accelerator:'CmdOrCtrl+-',click:()=>view.webContents.setZoomLevel(view.webContents.getZoomLevel()-0.5)},{role:'togglefullscreen'}]},
 {label:'Help',submenu:[{label:'Source and downloads',click:()=>external('https://github.com/nickedfrc/unsaddled-dsh')}]}
]));}
async function captureSmoke(name='desktop'){progress('capture-'+name);const folder=process.env.UNSADDLED_DESKTOP_SMOKE_DIR;if(!folder)return;for(let i=0;i<80;i++){try{if(await view.webContents.executeJavaScript("document.body.innerText.includes('Unsaddled DSH')"))break;}catch{}await new Promise(r=>setTimeout(r,250));}await new Promise(r=>setTimeout(r,1000));await view.webContents.executeJavaScript(`(async()=>{for(let i=0;i<80;i++){if(document.body.innerText.includes('Preview Notice')){const button=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Continue');if(button&&!button.disabled)button.click();await new Promise(r=>setTimeout(r,100));continue;}const dialog=[...document.querySelectorAll('[role=dialog]')].find(d=>d.innerText.trim().startsWith('Get started'));if(dialog){dialog.querySelector('button[aria-label="Close"]')?.click();await new Promise(r=>setTimeout(r,100));continue;}return;}})()`);await new Promise(r=>setTimeout(r,300));fs.mkdirSync(folder,{recursive:true});
 progress('read-document-'+name);const snapshot=await view.webContents.executeJavaScript('({title:document.title,text:document.body.innerText,skillMenuOpen:Boolean(document.querySelector("#composer-skills-panel")),terminalShortcutVisible:Boolean(document.querySelector("#composer-terminal-toggle")),pageErrors:window.__unsaddledErrors||[],html:document.body.innerHTML.slice(0,12000),readyState:document.readyState})');
 const toolbarText=await window.webContents.executeJavaScript('document.body.innerText');
 progress('capture-image-'+name);fs.writeFileSync(path.join(folder,name+'.png'),(await(settingsVisible?window.webContents.capturePage():view.webContents.capturePage())).toPNG());
 fs.writeFileSync(path.join(folder,name+'-toolbar.png'),(await window.webContents.capturePage({x:0,y:0,width:window.getContentSize()[0],height:window.getContentSize()[1]})).toPNG());
 fs.writeFileSync(path.join(folder,name+'.json'),JSON.stringify({windowTitle:window.getTitle(),...snapshot,toolbarText,chatBounds:view.getBounds(),errors},null,2));
}
async function connect(){for(let i=0;i<180;i++){if(quitting)return;if(controlURL){try{const response=await fetch(controlURL+'api/state');const state=await response.json();if(state.state==='running'){chatURL=state.chatUrl;progress('loading-chat');await showPage(chatURL);progress('chat-loaded');await captureSmoke();return;}if(state.state==='failed'){await showPage(controlURL);return;}}catch(e){errors.push(String(e));}}await new Promise(r=>setTimeout(r,250));}await showPage(controlURL||'data:text/plain,Unsaddled%20DSH%20could%20not%20start.%20Review%20launcher.log.');}
async function boot(){
 progress('boot');
 fs.mkdirSync(data,{recursive:true,mode:0o700});
 window=new BrowserWindow({width:1280,height:860,minWidth:900,minHeight:620,title:product,show:true,icon:path.join(root,'assets/icon.png'),backgroundColor:'#101514',webPreferences:{preload:path.join(root,'src/toolbar-preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
 icons.restore();
 view=new WebContentsView({webPreferences:{preload:path.join(root,'src/skill-preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});window.contentView.addChildView(view);progress('view-created');
 window.on('resize',resizeView);resizeView();
 window.on('closed',()=>{if(!view.webContents.isDestroyed())view.webContents.close();});
 window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 window.webContents.on('will-navigate',event=>event.preventDefault());
 registerToolbar();await window.loadFile(path.join(root,'src/desktop-shell.html'));progress('toolbar-loaded');
 view.webContents.on('page-title-updated',event=>{event.preventDefault();window.setTitle(product);});
 view.webContents.on('console-message',(event,...args)=>{const info=event.details||(typeof args[0]==='object'?args[0]:event);const message=info.message||args[1];if(message)errors.push(String(message).slice(0,4000));});
 view.webContents.on('dom-ready',()=>view.webContents.executeJavaScript(`window.__unsaddledErrors=[];window.addEventListener('error',e=>window.__unsaddledErrors.push(e.message));window.addEventListener('unhandledrejection',e=>window.__unsaddledErrors.push(String(e.reason?.stack||e.reason)));`).catch(()=>{}));
 view.webContents.on('preload-error',(_event,_file,error)=>errors.push('Preload: '+error.message));
 window.webContents.on('console-message',(event,...args)=>{const info=event.details||(typeof args[0]==='object'?args[0]:event);const message=info.message||args[1];if(message)errors.push('Settings: '+String(message).slice(0,4000));});
 view.webContents.setWindowOpenHandler(({url})=>{try{const origin=new URL(url).origin;if([controlURL,chatURL].filter(Boolean).some(local=>new URL(local).origin===origin))showPage(url);else external(url);}catch{}return {action:'deny'};});
 view.webContents.on('will-navigate',(event,url)=>{const origin=controlURL&&new URL(controlURL).origin;const chatOrigin=chatURL&&new URL(chatURL).origin;try{if(![origin,chatOrigin].includes(new URL(url).origin)){event.preventDefault();external(url);}}catch{event.preventDefault();}});
 await view.webContents.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<html lang="en"><body style="background:#101514;color:#e8efeb;font:20px system-ui;display:grid;place-content:center;height:90vh"><h1>Unsaddled DSH</h1><p>Starting your workspace…</p></body></html>'));
 menu();
 progress('starting-backend');
 const node=process.platform==='win32'?path.join(root,'vendor/node/node.exe'):path.join(root,'vendor/node/bin/node');
 const log=fs.createWriteStream(path.join(data,'launcher.log'),{flags:'a',mode:0o600});
 child=spawn(node,['--expose-internals',path.join(root,'src/main.mjs'),'--no-open'],{cwd:root,env:{...process.env,UNSADDLED_HOME:data,UNSADDLED_NO_OPEN:'1'},windowsHide:true,stdio:['ignore','pipe','pipe']});
 let output='';child.stdout.pipe(log,{end:false});child.stderr.pipe(log,{end:false});
 child.stdout.on('data',chunk=>{output=(output+chunk.toString()).slice(-16000);const match=output.match(/Control panel: (http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]+\/)/);if(match)controlURL=match[1];if(output.includes('Press Control-C to stop.'))owned=true;});
 child.on('error',error=>{errors.push(error.message);dialog.showErrorBox(product,error.message);app.quit();});
 child.on('exit',code=>{log.end();if(quitting)return;if(code===0){if(owned)app.quit();}else{dialog.showErrorBox(product,'The workspace could not start. Review launcher.log in '+data);app.quit();}});
 await connect();await window.webContents.executeJavaScript('window.refreshMail?.()');progress('connected');
 if(process.env.UNSADDLED_DESKTOP_SMOKE_DIR){const command=path.join(process.env.UNSADDLED_DESKTOP_SMOKE_DIR,'test-tasks');fs.watchFile(command,{interval:100},async stat=>{if(!stat.size)return;fs.unwatchFile(command);try{
  resumeChat();await view.webContents.executeJavaScript("document.querySelector('#composer-continuous-toggle').click()");
  const task=await view.webContents.executeJavaScript(`(async()=>{for(let i=0;i<100;i++){const popup=document.querySelector('[role=dialog][aria-label="Continuous task"]');if(popup&&!popup.innerText.includes('Updating…')){const error=popup.querySelector('[role=alert]');if(error)throw Error(error.textContent);const start=popup.querySelector('#continuous-start'),rounds=popup.querySelector('#continuous-rounds');if(!start||!start.disabled||Number(rounds?.value)!==32)throw Error('Continuous task defaults are invalid.');return {roundLimit:32,startsDisabled:true};}await new Promise(r=>setTimeout(r,100));}throw Error('Continuous task popup did not load.');})()`);
  await captureSmoke('continuous');view.webContents.sendInputEvent({type:'keyDown',keyCode:'Escape'});view.webContents.sendInputEvent({type:'keyUp',keyCode:'Escape'});
  const mailMenu=Menu.getApplicationMenu().getMenuItemById('unsaddled-outgoing-mail');if(!mailMenu)throw Error('Outgoing mail menu entry missing.');mailMenu.click();await window.webContents.executeJavaScript('window.refreshMail()');
  const mail=await window.webContents.executeJavaScript(`(()=>{const section=document.querySelector('#mailbox');section.scrollIntoView();if(document.querySelector('#mail-login').hidden||!document.querySelector('#mail-connected').hidden||document.querySelector('#mail-reports').checked||document.querySelector('#mail-replies').checked)throw Error('Mailbox defaults are invalid.');return {connected:false,reports:false};})()`);
  await captureSmoke('mail-settings');resumeChat();fs.writeFileSync(path.join(process.env.UNSADDLED_DESKTOP_SMOKE_DIR,'tasks.json'),JSON.stringify({task,mail}));
 }catch(error){errors.push(String(error));progress('interaction-failed',error);console.error(error);}});}
 if(process.env.UNSADDLED_DESKTOP_SMOKE_DIR){const command=path.join(process.env.UNSADDLED_DESKTOP_SMOKE_DIR,'test-icons');fs.watchFile(command,{interval:100},async stat=>{if(!stat.size)return;fs.unwatchFile(command);try{
  const original=icons.state();if(original.style!=='default'||original.hasCustom)throw Error('Expected isolated default icon.');
  const holiday=icons.select('holiday');if(holiday.style!=='holiday'||icons.restore().style!=='holiday')throw Error('Christmas whale selection was not restored.');
  const imported=icons.importFile(path.join(root,'assets/icon.png'));if(imported.style!=='custom'||!imported.hasCustom)throw Error('Custom icon was not selected.');
  const restored=icons.restore();if(restored.style!=='custom')throw Error('Icon preference was not restored.');
  const record=JSON.parse(fs.readFileSync(path.join(data,'icon.json'),'utf8')),icon=nativeImage.createFromPath(path.join(data,'icons',record.customFile));if(icon.getSize().width!==1024||icon.toBitmap()[3]!==0)throw Error('Custom icon geometry is invalid.');
  openSettings();await window.webContents.executeJavaScript('window.refreshIcon()');
  await captureSmoke('appearance');
  await window.webContents.executeJavaScript(`(async()=>{document.querySelector('#icon-default').click();for(let i=0;i<30;i++){if((await window.unsaddled.iconState()).style==='default')return;await new Promise(r=>setTimeout(r,100));}throw Error('Default icon was not restored.');})()`);
  resumeChat();let rejected=false;try{icons.select('../escape');}catch{rejected=true;}if(!rejected)throw Error('Invalid icon choice accepted.');
  fs.writeFileSync(path.join(process.env.UNSADDLED_DESKTOP_SMOKE_DIR,'icons.json'),JSON.stringify({holiday:holiday.style,imported:imported.style,restored:restored.style,selected:icons.state().style,hasCustom:icons.state().hasCustom,size:icon.getSize()}));
 }catch(error){errors.push(String(error));progress('interaction-failed',error);console.error(error);}});}
 if(process.env.UNSADDLED_DESKTOP_SMOKE_DIR){const command=path.join(process.env.UNSADDLED_DESKTOP_SMOKE_DIR,'test-terminal');fs.watchFile(command,{interval:100},async stat=>{if(!stat.size)return;fs.unwatchFile(command);try{
  openSettings();await window.webContents.executeJavaScript(`document.querySelector('#show-terminal').click()`);
  for(let i=0;i<40&&!toolbarSettings.read(data).showTerminal;i++)await new Promise(r=>setTimeout(r,100));if(!toolbarSettings.read(data).showTerminal)throw Error('Terminal shortcut was not enabled.');resumeChat();
  for(let i=0;i<50;i++){if(await view.webContents.executeJavaScript("Boolean(document.querySelector('#composer-terminal-toggle'))"))break;await new Promise(r=>setTimeout(r,100));}
  await view.webContents.executeJavaScript("document.querySelector('#composer-terminal-toggle').click()");
  let mounted=false;for(let i=0;i<150;i++){if(await view.webContents.executeJavaScript("Boolean(document.querySelector('.xterm-helper-textarea'))")){mounted=true;break;}await new Promise(r=>setTimeout(r,100));}if(!mounted)throw Error('Sidebar terminal did not mount.');
  await view.webContents.executeJavaScript("document.querySelector('.xterm-helper-textarea').focus()");await view.webContents.insertText('echo UNSADDLED_TERMINAL_READY');view.webContents.sendInputEvent({type:'keyDown',keyCode:'Return'});view.webContents.sendInputEvent({type:'keyUp',keyCode:'Return'});
  await captureSmoke('terminal');await view.webContents.executeJavaScript("document.querySelector('#composer-terminal-toggle').click()");
 }catch(error){errors.push(String(error));progress('interaction-failed',error);console.error(error);}});}
 if(process.env.UNSADDLED_DESKTOP_SMOKE_DIR){const command=path.join(process.env.UNSADDLED_DESKTOP_SMOKE_DIR,'reopen-chat');fs.watchFile(command,{interval:100},async stat=>{if(!stat.size)return;fs.unwatchFile(command);try{await openChat();await captureSmoke('reopened');}catch(error){errors.push(String(error));progress('interaction-failed',error);console.error(error);}});}
 if(process.env.UNSADDLED_DESKTOP_SMOKE_DIR){const command=path.join(process.env.UNSADDLED_DESKTOP_SMOKE_DIR,'test-switches');fs.watchFile(command,{interval:100},async stat=>{if(!stat.size)return;fs.unwatchFile(command);try{
  const waitChat=async expression=>{for(let i=0;i<160;i++){try{if(!view.webContents.isLoading()&&await view.webContents.executeJavaScript(expression))return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('Composer did not become ready: '+expression);};
  const waitConfig=async predicate=>{for(let i=0;i<160;i++){if(predicate((await controlState()).config)){await new Promise(r=>setTimeout(r,900));return;}await new Promise(r=>setTimeout(r,100));}throw Error('Skill change did not apply.');};
  await openChat();await waitChat("Boolean(document.querySelector('#composer-skills-toggle'))");
  const placement=await view.webContents.executeJavaScript(`(()=>{const skill=document.querySelector('#composer-skills-toggle'),permission=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Full access');if(!permission)throw Error('Full access control missing.');const a=permission.getBoundingClientRect(),b=skill.getBoundingClientRect();return {sameRow:Math.abs(a.top+a.height/2-b.top-b.height/2)<5,beside:b.left>=a.right-1};})()`);if(!placement.sameRow||!placement.beside)throw Error('Skills is not beside Full access.');
  await view.webContents.executeJavaScript("document.querySelector('#composer-skills-toggle').click()");
  for(const index of [1,2]){await waitChat(`Boolean(document.querySelector('#composer-skill-${index}')&&!document.querySelector('#composer-skill-${index}').disabled)`);await view.webContents.executeJavaScript(`document.querySelector('#composer-skill-${index}').click()`);await waitConfig(c=>c.skills[index].enabled);}
  await waitChat("Boolean(document.querySelector('#composer-depth-1')&&!document.querySelector('#composer-depth-1').disabled)");await view.webContents.executeJavaScript("(()=>{const depth=document.querySelector('#composer-depth-1');depth.value='heavy';depth.dispatchEvent(new Event('change',{bubbles:true}));})()");await waitConfig(c=>c.skills[1].level==='heavy');await waitChat("Boolean(document.querySelector('#composer-skills-panel'))");
  await view.webContents.executeJavaScript('window.unsaddledSkills.settings()');
  await window.webContents.executeJavaScript(`(async()=>{document.querySelector('#pin-options input').click();for(let i=0;i<30;i++){if((await window.unsaddled.preferences()).pins[0])break;await new Promise(r=>setTimeout(r,100));}document.querySelector('#pin-options .pin-row button:last-child').click();for(let i=0;i<30;i++){if((await window.unsaddled.preferences()).order[0]===1)break;await new Promise(r=>setTimeout(r,100));}})()`);resumeChat();
  await captureSmoke('switches');fs.writeFileSync(path.join(process.env.UNSADDLED_DESKTOP_SMOKE_DIR,'placement.json'),JSON.stringify(placement));
 }catch(error){errors.push(String(error));progress('interaction-failed',error);console.error(error);}});}

}
if(!app.requestSingleInstanceLock())app.quit();else{
 app.on('second-instance',()=>{if(window){if(window.isMinimized())window.restore();window.show();window.focus();}});
 app.whenReady().then(boot).catch(error=>{progress('failed',error);if(process.env.UNSADDLED_DESKTOP_SMOKE_DIR){console.error(error);app.exit(1);}else{dialog.showErrorBox(product,error.message);app.quit();}});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',event=>{if(quitting)return;event.preventDefault();quitting=true;stop().finally(()=>app.quit());});
}
