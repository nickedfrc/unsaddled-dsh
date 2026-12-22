import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {summaryFields} from '../plugins/task-status/summary.js';
import {ReplyControls,inboxSettings,validateInboxResult} from './mail-replies.mjs';

function string(value, name, maximum) {
 if(typeof value!=='string'||!value.trim()||value.length>maximum||/[\r\n\0]/.test(value))throw Error('Invalid '+name+'.');
 return value.trim();
}
export function addresses(value) {
 if(!Array.isArray(value)||value.length<1||value.length>20)throw Error('Choose between 1 and 20 recipients.');
 return [...new Set(value.map(value=>{
  const address=string(value,'email address',254);
  if(!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(address))throw Error('Enter a complete email address.');
  return address;
 }))];
}
export function account(value) {
 if(!value||!['tls','starttls'].includes(value.security))throw Error('Choose TLS or STARTTLS.');
 const host=string(value.host,'SMTP host',253);
 if(!/^[a-z\d](?:[a-z\d.-]*[a-z\d])?$/i.test(host))throw Error('Enter an SMTP hostname without a URL or port.');
 if(!Number.isInteger(value.port)||value.port<1||value.port>65535)throw Error('Enter a valid SMTP port.');
 const password=string(value.password,'app password',8192);
 return {host,port:value.port,security:value.security,username:string(value.username,'username',320),password,from:addresses([value.from])[0]};
}
export function pythonTransport(root) {
 const executable=process.platform==='win32'?path.join(root,'vendor/python/python.exe'):path.join(root,'vendor/python/bin/python3');
 return (request,signal)=>new Promise((resolve,reject)=>{
  const child=spawn(executable,[path.join(root,'src/mail-transport.py')],{stdio:['pipe','pipe','pipe'],windowsHide:true,signal,timeout:25000,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
  let output='';
  child.stdout.on('data',chunk=>{output+=chunk;if(output.length>1024*1024)child.kill();});
  child.stderr.resume();
  child.on('error',()=>reject(Error('Mail could not connect. Check the server and app password.')));
  child.on('close',code=>{
   if(code===0){try{const response=JSON.parse(output);if(response.ok)return resolve(response.result);}catch(error){/* A missing or malformed response is a failed operation. */}}
   reject(Error('Mail operation failed. Check the server, app password and recipients.'));
  });
  child.stdin.on('error',()=>{});
  child.stdin.end(JSON.stringify(request));
 });
}
export class Mailbox {
 constructor(home,transport) {
  this.file=path.join(home,'mail.json');this.transport=transport;this.record=null;this.generation=0;this.closed=false;this.busy=false;
  this.replies=new ReplyControls(message=>this.perform({action:'send',account:this.record.account,...message}),async(account,inbox,cursor)=>this.perform({action:'inbox',account,inbox,cursor}));
  this.queue=Promise.resolve();this.pending=new Set();this.sent=new Set();this.controllers=new Set();this.last=null;
  if(fs.existsSync(this.file)){
   try{
    const stored=JSON.parse(fs.readFileSync(this.file,'utf8'));
    this.record={account:account(stored.account),to:stored.to.length?addresses(stored.to):[],reports:stored.reports===true,summaries:stored.summaries===true,replies:inboxSettings(stored.replies||{enabled:false})};
    if(this.record.replies.enabled){this.assertSelf(this.record.to,this.record.reports);this.replies.configure(this.record.account,this.record.replies);}
   }catch(error){this.record=null;this.replies.clear();this.last={kind:'failed',message:'Saved mail settings could not be read. Reconnect or disconnect to replace them.',at:new Date().toISOString()};}
  }
 }
 state() {
  if(!this.record)return {connected:false,to:[],reports:false,summaries:false,replies:{enabled:false,status:'off'},last:this.last};
  const {password,...view}=this.record.account;
  return {connected:true,account:view,to:this.record.to,reports:this.record.reports,summaries:this.record.summaries===true,replies:{...(this.record.replies||{enabled:false}),status:this.replies.status},last:this.last};
 }
 persist() {
  fs.mkdirSync(path.dirname(this.file),{recursive:true,mode:0o700});
  const temporary=this.file+'.'+randomUUID()+'.tmp';
  fs.writeFileSync(temporary,JSON.stringify(this.record)+'\n',{mode:0o600});
  fs.renameSync(temporary,this.file);fs.chmodSync(this.file,0o600);
 }
 cancelPending() {this.replies.clear();this.generation++;for(const controller of this.controllers)controller.abort();this.pending.clear();this.sent.clear();}
 async perform(request) {
  if(this.closed)throw Error('Mailbox is closed.');
  const controller=new AbortController();this.controllers.add(controller);
  try{return await this.transport(request,controller.signal);}finally{this.controllers.delete(controller);}
 }
 async login(value) {
  if(this.busy)throw Error('A mailbox change is in progress.');this.busy=true;
  const generation=this.generation;
  try{
   const next=account(value);await this.perform({action:'verify',account:next});
   if(this.closed||generation!==this.generation)throw Error('Mailbox changed. Try connecting again.');
   this.cancelPending();this.record={account:next,to:[],reports:false,summaries:false,replies:{enabled:false}};this.last=null;this.persist();return this.state();
  }finally{this.busy=false;}
 }
 settings(value) {
  if(!this.record)throw Error('Connect an email account first.');
  if(typeof value?.reports!=='boolean')throw Error('Invalid report preference.');
  const to=value.to.length?addresses(value.to):[];
  if(value.reports&&!to.length)throw Error('Choose a recipient before enabling reports.');
  if(this.record.replies?.enabled)this.assertSelf(to,value.reports);
  this.cancelPending();this.record={...this.record,to,reports:value.reports,summaries:value.summaries===true};
  if(this.record.replies?.enabled)this.replies.configure(this.record.account,this.record.replies);this.persist();return this.state();
 }
 assertSelf(to,reports) {
  const sender=this.record.account.from.toLowerCase();
  if(!reports||to.length!==1||to[0].toLowerCase()!==sender||this.record.account.username.toLowerCase()!==sender)throw Error('Reply controls require reports to your own connected email address only.');
 }
 async replySettings(input) {
  if(!this.record)throw Error('Connect an email account first.');
  const settings=inboxSettings(input),generation=this.generation;
  let baseline=null;
  if(settings.enabled){this.assertSelf(this.record.to,this.record.reports);baseline=await this.perform({action:'inbox',account:this.record.account,inbox:settings,cursor:null});validateInboxResult(baseline);}
  if(this.closed||generation!==this.generation)throw Error('Mailbox changed. Review the current settings.');
  this.cancelPending();this.record={...this.record,replies:settings};this.persist();
  if(settings.enabled)this.replies.configure(this.record.account,settings,baseline.cursor);
  return this.state();
 }
 control(event,signal) {
  if(!event||typeof event.id!=='string'||event.id.length>400||!['approval','goal'].includes(event.action)||!Number.isInteger(event.rounds)||event.rounds<0)throw Error('Invalid task control.');
  if(event.action==='approval'&&(typeof event.toolName!=='string'||event.toolName.length>200||typeof event.reason!=='string'||event.reason.length>4000))throw Error('Invalid approval details.');
  if(!this.record?.replies?.enabled||!this.record.reports||this.closed){this.notify({...event,kind:'attention'});return Promise.resolve('unavailable');}
  return this.replies.offer({...event,summaryText:this.record.summaries?summaryFields({...event,kind:'attention'}):''},signal);
 }
 disconnect() {
  this.cancelPending();this.record=null;this.last=null;fs.rmSync(this.file,{force:true});return this.state();
 }
 async send(value) {
  if(!this.record)throw Error('Connect an email account first.');
  const to=addresses(value.to),subject=string(value.subject,'subject',200);
  if(typeof value.text!=='string'||!value.text.trim()||value.text.length>32000)throw Error('Write a message of up to 32,000 characters.');
  const generation=this.generation;
  await this.perform({action:'send',account:this.record.account,to,subject,text:value.text});
  if(generation===this.generation)this.last={kind:'sent',message:'Message sent.',at:new Date().toISOString()};
  return this.state();
 }
 notify(event) {
  if(!event||typeof event.id!=='string'||event.id.length>400||!['complete','failed','attention'].includes(event.kind)||!Number.isInteger(event.rounds)||event.rounds<0)throw Error('Invalid task status.');
  const overview=summaryFields(event);
  if(!this.record?.reports||this.closed||this.sent.has(event.id)||this.pending.has(event.id))return false;
  if(this.pending.size>=50){this.last={kind:'failed',message:'Report queue is full.',at:new Date().toISOString()};return false;}
  const generation=this.generation;this.pending.add(event.id);
  this.queue=this.queue.then(async()=>{
   if(this.closed||generation!==this.generation)return;
   const labels={complete:'complete',failed:'failed',attention:'needs your attention'};
   try{
    await this.perform({action:'send',account:this.record.account,to:this.record.to,subject:'DSH task '+labels[event.kind],text:'Your DSH task '+labels[event.kind]+'.\nGoal rounds started: '+event.rounds+'.\nOpen DSH to review the result or take action.'+(this.record.summaries?overview:'')+'\n\nReports omit model reasoning, tool arguments and file attachments.'});
    if(generation===this.generation){this.sent.add(event.id);if(this.sent.size>500)this.sent.delete(this.sent.values().next().value);this.last={kind:'sent',message:'Task report sent.',at:new Date().toISOString()};}
   }catch(error){if(generation===this.generation)this.last={kind:'failed',message:'Task report failed. Check your account and send a test message.',at:new Date().toISOString()};}
  }).finally(()=>this.pending.delete(event.id));
  return true;
 }
 close() {this.closed=true;this.cancelPending();}
}
