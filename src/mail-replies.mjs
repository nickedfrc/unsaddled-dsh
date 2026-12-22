import {randomBytes} from 'node:crypto';

// Capabilities live only in memory: restarting or changing mail settings withdraws every offer.
export class ReplyControls {
 constructor(send,read,{now=Date.now,expiry=30*60*1000,interval=30000}={}) {
  this.send=send;this.read=read;this.now=now;this.expiry=expiry;this.interval=interval;this.offers=new Map();this.timer=null;this.cursor=null;this.account=null;this.inbox=null;this.polling=false;this.epoch=0;this.status='off';
 }
 configure(account,inbox,cursor=null) {
  this.clear();this.account=account;this.inbox=inbox;this.cursor=cursor;this.status=inbox?'ready':'off';
 }
 clear() {
  this.epoch++;clearTimeout(this.timer);this.timer=null;
  for(const offer of [...this.offers.values()])offer.finish('unavailable');
  this.account=null;this.inbox=null;this.cursor=null;this.status='off';
 }
 async offer(event,signal) {
  if(!this.account||!this.inbox||signal?.aborted||this.offers.size>=50)return Promise.resolve('unavailable');
  if(!this.cursor){
   const epoch=this.epoch;
   try{const baseline=await this.read(this.account,this.inbox,null);validateInboxResult(baseline);if(epoch!==this.epoch||signal?.aborted)return 'unavailable';this.cursor=baseline.cursor;}
   catch(error){if(epoch===this.epoch)this.status='failed';return 'unavailable';}
  }
  if(signal?.aborted||this.offers.size>=50||!this.account||!this.inbox)return 'unavailable';
  const messageId='<unsaddled-'+randomBytes(32).toString('hex')+'@'+this.account.from.split('@')[1]+'>';
  return new Promise(resolve=>{
   let timer;
   const finish=value=>{if(!this.offers.delete(messageId))return;clearTimeout(timer);signal?.removeEventListener('abort',aborted);resolve(value);};
   const aborted=()=>finish('unavailable');
   const offer={expires:this.now()+this.expiry,finish};this.offers.set(messageId,offer);
   signal?.addEventListener('abort',aborted,{once:true});
   timer=setTimeout(aborted,this.expiry);timer.unref?.();
   const detail=event.action==='approval'?'Tool: '+event.toolName+'\nReason: '+(event.reason||'No reason was supplied.')+'\n\nContinue approves only this pending action once. It never changes future permissions.':'This task is paused. Continue resumes this exact task revision within its existing round budget.';
   const text='Your DSH task needs your attention.'+(event.summaryText||'')+'\n\n'+detail+'\n\nReview the action in DSH before approving. Reply to this email with only 继续 or CONTINUE on the first line, or 取消 or CANCEL to stop this task.\nValid for 30 minutes while DSH remains open. Settling this request in the app or restarting DSH invalidates this reply. Paused-task offers also expire when the goal revision changes. Do not forward this email: its reply reference authorizes this one action.';
   // No conversation, file attachment or tool arguments are included.
   void this.send({to:[this.account.from],subject:'DSH task needs your attention',text,messageId}).then(()=>this.schedule()).catch(()=>{this.status='failed';finish('unavailable');});
  });
 }
 schedule() {
  if(this.timer||!this.offers.size||!this.inbox)return;
  this.timer=setTimeout(()=>{this.timer=null;void this.poll();},this.interval);this.timer.unref?.();
 }
 async poll() {
  if(this.polling||!this.inbox||!this.offers.size)return;
  this.polling=true;const epoch=this.epoch;
  try {
   const result=await this.read(this.account,this.inbox,this.cursor);
   if(epoch!==this.epoch)return;
   validateInboxResult(result);
   if(this.cursor&&result.cursor.validity!==this.cursor.validity){
    // UID reuse cannot revive an old authorization. Withdraw all offers on mailbox reset.
    for(const offer of [...this.offers.values()])offer.finish('unavailable');
   }else for(const message of result.messages)this.accept(message);
   this.cursor=result.cursor;this.status='ready';
  }catch(error){if(epoch===this.epoch)this.status='failed';}
  finally{this.polling=false;this.schedule();}
 }
 accept(message) {
  if(!this.account||!message||!Array.isArray(message.from)||message.from.length!==1||typeof message.from[0]!=='string'||message.from[0].toLowerCase()!==this.account.from.toLowerCase()||!Array.isArray(message.to)||!message.to.some(value=>typeof value==='string'&&value.toLowerCase()===this.account.from.toLowerCase())||typeof message.text!=='string'||message.text.length>4096||message.automatic!==false)return false;
  // In-Reply-To must identify exactly one issued message, rather than a quoted body or subject.
  if(typeof message.replyTo!=='string')return false;
  const offer=this.offers.get(message.replyTo);
  if(!offer||this.now()>=offer.expires){offer?.finish('unavailable');return false;}
  const first=message.text.replace(/^\uFEFF/,'').split(/\r?\n/).find(line=>line.trim());
  if(!first||first.trim().startsWith('>'))return false;
  const command=first.trim().toLowerCase();
  if(['继续','continue','resume'].includes(command)){offer.finish('continue');return true;}
  if(['取消','cancel','stop'].includes(command)){offer.finish('cancel');return true;}
  return false;
 }
}
export function validateInboxResult(value) {
 if(!value||!value.cursor||typeof value.cursor.validity!=='string'||!/^\d+$/.test(value.cursor.validity)||!Number.isSafeInteger(value.cursor.next)||value.cursor.next<1||!Array.isArray(value.messages)||value.messages.length>50)throw Error('Invalid inbox response.');
}
export function inboxSettings(value) {
 if(typeof value?.enabled!=='boolean')throw Error('Choose whether email replies are enabled.');
 if(!value.enabled)return {enabled:false};
 if(typeof value.host!=='string'||value.host.length>253||!/^[a-z\d](?:[a-z\d.-]*[a-z\d])?$/i.test(value.host)||!Number.isInteger(value.port)||value.port<1||value.port>65535)throw Error('Enter an IMAP hostname and TLS port.');
 return {enabled:true,host:value.host,port:value.port};
}
