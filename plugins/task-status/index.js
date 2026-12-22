export const name='unsaddled-task-status';
export const inject=['goals'];
export function apply(ctx) {
 const endpoint=process.env.UNSADDLED_STATUS_URL;
 if(!endpoint)return;
 const destination=new URL(endpoint);
 if(destination.hostname!=='127.0.0.1'||destination.protocol!=='http:')throw Error('Task status requires the local control service.');
 const abort=new AbortController();ctx.effect(()=>()=>abort.abort());
 const notify=(agent,id,kind,goal=ctx.goals.get(agent))=>{
  if(!goal)return;
  // Do not send objectives, prompts, errors, credentials or tool arguments to the mailbox.
  void fetch(endpoint,{method:'POST',headers:{Origin:destination.origin,'Content-Type':'application/json'},body:JSON.stringify({id:goal.id+':'+id,kind,rounds:goal.roundsStarted}),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(3000)])}).catch(error=>{
   if(!abort.signal.aborted)ctx.logger.warn('Task status could not reach the local mailbox.');
  });
 };
 ctx.on('goal/changed',({agent,change})=>{
  const goal=change.goal;if(!goal)return;
  if(change.operation==='complete')notify(agent,'complete:'+goal.revision,'complete',goal);
  else if(change.operation==='block')notify(agent,'blocked:'+goal.revision,'attention',goal);
 });
 ctx.on('agent/error',({agent})=>{const goal=ctx.goals.get(agent);if(goal&&goal.phase!=='complete')notify(agent,'error:'+agent.session.seq,'failed',goal);});
 ctx.on('user-questions/request',(request,next)=>{if(request.agent&&ctx.goals.get(request.agent)?.phase==='active')notify(request.agent,'question:'+(request.wait?.callId||request.agent.session.seq),'attention');return next();});
 ctx.on('approval/request',(request,next)=>{if(ctx.goals.get(request.agent)?.phase==='active')notify(request.agent,'approval:'+request.callId,'attention');return next();});
}
