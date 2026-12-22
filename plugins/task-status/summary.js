// Use existing visible text only; neither model reasoning nor tool arguments enter the report.
export function brief(value,limit=600) {
 if(typeof value!=='string')return '';
 const clean=value.replace(/```[\s\S]*?(?:```|$)/g,' ').replace(/!\[[^\]]*\]\([^)]*\)/g,' ').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/https?:\/\/\S+/g,'[link]').replace(/\b(?:sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9_]{12,})\b/g,'[redacted]').replace(/((?:password|api[_ -]?key|app[_ -]?password|secret|token)\s*[:=]\s*)\S+/gi,'$1[redacted]').replace(/[\u0000-\u0008\u000b-\u001f]/g,' ').replace(/\s+/g,' ').trim();
 return clean.length>limit?clean.slice(0,limit-1)+'…':clean;
}
function visible(message) {
 if(!Array.isArray(message?.content))return '';
 return message.content.filter(part=>part?.type==='text'&&typeof part.text==='string').map(part=>part.text).join(' ');
}
export function summaryTracker() {
 const rows=new WeakMap();
 return {
  observe(session,event){
   if(event.type==='turn/start'){rows.set(session,{task:'',progress:''});return;}
   if(!['user/message','assistant/message'].includes(event.type))return;
   const row=rows.get(session)||{task:'',progress:''};
   if(event.type==='user/message'&&event.data.source?.kind==='user')row.task=brief(visible(event.data),280);
   if(event.type==='assistant/message'){const update=brief(visible(event.data));if(update)row.progress=update;}
   rows.set(session,row);
  },
  read(agent,goal,stage=''){
   const session=agent.session;let row=rows.get(session);
   if(!row&&typeof session.eventAt==='function'){
    row={task:'',progress:''};
    for(let seq=session.seq-1;seq>=Math.max(0,session.seq-64);seq--){
     const event=session.eventAt(seq);if(!event||event.type==='turn/start')break;
     if(!row.task&&event.type==='user/message'&&event.data.source?.kind==='user')row.task=brief(visible(event.data),280);
     if(!row.progress&&event.type==='assistant/message')row.progress=brief(visible(event.data));
    }
   }
   return {task:brief(goal?.objective||row?.task,280)||'Open DSH to review the task.',progress:row?.progress||'',stage:brief(stage,600)};
  }
 };
}
export function summaryFields(event) {
 const value=event?.summary;
 if(value===undefined)return '';
 if(!value||typeof value.task!=='string'||value.task.length>280||typeof value.stage!=='string'||value.stage.length>600||typeof value.progress!=='string'||value.progress.length>600)throw Error('Invalid task summary.');
 const labels={complete:'Completed.',failed:'Stopped after an error. Open DSH for details.',attention:'Waiting for your input or approval.'};
 return '\n\nTask overview:\n'+brief(value.task,280)+'\n\nCurrent stage:\n'+(brief(value.stage)||labels[event.kind]||labels.attention)+(value.progress?'\n\nLatest visible update (excerpt):\n'+brief(value.progress):'');
}
