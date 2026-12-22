(()=>{
 const element=id=>document.getElementById('mail-'+id);let busy=false,loaded=false;
 const recipients=()=>element('to').value.split(/[,;]/).map(value=>value.trim()).filter(Boolean);
 function render(state){
  element('login').hidden=state.connected;element('connected').hidden=!state.connected;
  if(state.connected){element('account').textContent=state.account.from+' · '+state.account.host;element('to').value=state.to.join(', ');element('reports').checked=state.reports;element('summaries').checked=!!state.summaries;const replies=state.replies||{};element('replies').checked=!!replies.enabled;element('imap-host').value=replies.host||(state.account.host==='smtp.qq.com'?'imap.qq.com':'');element('imap-port').value=replies.port||993;element('reply-status').textContent='Reply controls: '+(replies.status||'off')+(replies.status==='failed'?'. Inbox checks failed; use DSH or review IMAP settings.':'');}
  element('message').textContent=state.last?.message||'';
 }
 async function run(action,value,success){
  if(busy)return;busy=true;document.querySelectorAll('#mailbox button').forEach(button=>button.disabled=true);element('message').textContent='Working…';
  try{render(await window.unsaddled.mail(action,value));element('message').textContent=success;}catch(error){element('message').textContent=error.message;}finally{busy=false;document.querySelectorAll('#mailbox button').forEach(button=>button.disabled=false);}
 }
 element('login').onsubmit=event=>{event.preventDefault();const password=element('password').value;element('password').value='';run('login',{host:element('host').value,port:Number(element('port').value),security:element('security').value,username:element('user').value,password,from:element('from').value},'Connected. Choose recipients below.');};
 element('save').onclick=()=>run('settings',{to:recipients(),reports:element('reports').checked,summaries:element('summaries').checked},'Recipients and report preference saved.');
 element('reply-save').onclick=()=>run('replies',{enabled:element('replies').checked,host:element('imap-host').value,port:Number(element('imap-port').value)},'Reply control preference saved.');
 element('disconnect').onclick=()=>run('disconnect',{},'Disconnected. Saved account deleted.');
 element('compose').onsubmit=event=>{event.preventDefault();run('send',{to:recipients(),subject:element('subject').value,text:element('body').value},'Message sent.');};
 element('security').onchange=()=>{element('port').value=element('security').value==='tls'?'465':'587';};
 const refresh=async()=>{if(busy)return;try{const state=await window.unsaddled.mail('state');if(!loaded){render(state);loaded=true;}else{element('message').textContent=state.last?.message||'';element('reply-status').textContent='Reply controls: '+(state.replies?.status||'off')+(state.replies?.status==='failed'?'. Inbox checks failed; use DSH or review IMAP settings.':'');}}catch(error){element('message').textContent=error.message;}};
 refresh();
 // Refresh only on re-entry; polling would overwrite an unsaved recipient draft.
 window.refreshMail=refresh;
})();
