export const name='unsaddled-task-status';
export const inject=['goals'];
export function apply(ctx) {
 const endpoint=process.env.UNSADDLED_STATUS_URL;
 if(!endpoint)return;
 const destination=new URL(endpoint);
 if(destination.hostname!=='127.0.0.1'||destination.protocol!=='http:')throw Error('Task status requires the local control service.');
 const abort=new AbortController(),goalWaits=new Map(),cancelling=new WeakSet();ctx.effect(()=>()=>{abort.abort();for(const wait of goalWaits.values())wait.abort();});
 const post=(url,event,signal)=>fetch(url,{method:'POST',headers:{Origin:destination.origin,'Content-Type':'application/json'},body:JSON.stringify(event),signal});
 const notify=(agent,id,kind,goal)=>{
  if(!agent)return;
  goal??=ctx.goals.get(agent);
  // Ordinary reports omit objectives, prompts, errors, credentials and tool arguments.
  void post(endpoint,{id:(goal?.id||agent.session.id)+':'+id,kind,rounds:goal?.roundsStarted||0},AbortSignal.any([abort.signal,AbortSignal.timeout(3000)])).catch(()=>{
   if(!abort.signal.aborted)ctx.logger.warn('Task status could not reach the local mailbox.');
  });
 };
 const control=async(event,signal)=>{
  try{
   const response=await post(new URL('task-control',endpoint),event,AbortSignal.any([abort.signal,signal,AbortSignal.timeout(30*60*1000)]));
   if(!response.ok)return 'unavailable';
   const result=await response.json();return ['continue','cancel'].includes(result.command)?result.command:'unavailable';
  }catch(error){return 'unavailable';}
 };
 ctx.on('goal/changed',({agent,change})=>{
  goalWaits.get(agent)?.abort();goalWaits.delete(agent);
  const goal=change.goal;if(!goal)return;
  if(change.operation==='complete')notify(agent,'complete:'+goal.revision,'complete',goal);
  else if(['block','pause'].includes(change.operation)&&!cancelling.has(agent)){
   const wait=new AbortController();goalWaits.set(agent,wait);
   void control({id:goal.id+':blocked:'+goal.revision,action:'goal',rounds:goal.roundsStarted},wait.signal).then(command=>{
    if(wait.signal.aborted||abort.signal.aborted)return;
    const current=ctx.goals.get(agent);if(!current||current.id!==goal.id||current.revision!==goal.revision)return;
    if(command==='continue')ctx.goals.resume(agent,{id:goal.id,revision:goal.revision});
    if(command==='cancel')agent.cancel({kind:'user'});
   }).catch(()=>ctx.logger.warn('Open DSH to review the task before continuing.')).finally(()=>{if(goalWaits.get(agent)===wait)goalWaits.delete(agent);});
  }
 });
 ctx.on('agent/disposed',({agent})=>{goalWaits.get(agent)?.abort();goalWaits.delete(agent);});
 ctx.on('agent/error',({agent})=>{const goal=ctx.goals.get(agent);if(goal?.phase!=='complete')notify(agent,'error:'+agent.session.seq,'failed',goal);});
 ctx.on('user-questions/request',(request,next)=>{if(request.agent)notify(request.agent,'question:'+(request.wait?.callId||request.agent.session.seq),'attention');return next();});
 ctx.on('approval/request',async(request,next)=>{
  const goal=ctx.goals.get(request.agent),wait=new AbortController();
  const signal=AbortSignal.any([wait.signal,request.signal||abort.signal]);
  const mail=control({id:(goal?.id||request.agent.session.id)+':approval:'+(request.callId||request.agent.session.seq),action:'approval',rounds:goal?.roundsStarted||0,toolName:request.toolName||'Unknown tool',reason:(request.reason||'').slice(0,4000)},signal).then(command=>({source:'mail',command}));
  // The normal approval card remains available. An unavailable responder does not win the race.
  const ui=Promise.resolve().then(next).then(outcome=>({source:'ui',outcome}),()=>({source:'ui',outcome:'unavailable'}));
  try{
   let result=await Promise.race([mail,ui]);
   if(result.source==='mail'&&result.command==='unavailable')result=await ui;
   else if(result.source==='ui'&&result.outcome==='unavailable')result=await mail;
   if(signal.aborted)return 'cancelled';
   if(result.source==='ui')return result.outcome;
   if(result.command==='cancel'){
    const current=ctx.goals.get(request.agent);
    if(current?.phase==='active'){cancelling.add(request.agent);try{ctx.goals.pause(request.agent,{id:current.id,revision:current.revision});}finally{cancelling.delete(request.agent);}}
    request.agent.cancel({kind:'user'});return 'cancelled';
   }
   return result.command==='continue'?'allowed-once':'unavailable';
  }finally{wait.abort();}
 },{prepend:true});
}
