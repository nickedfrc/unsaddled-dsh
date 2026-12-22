import test from 'node:test';
import assert from 'node:assert/strict';
import {apply} from '../plugins/task-status/index.js';
test('Task status observes complete, blocked, failed and human-wait events without interrupting the agent',async t=>{
 const oldEndpoint=process.env.UNSADDLED_STATUS_URL,oldFetch=globalThis.fetch;
 process.env.UNSADDLED_STATUS_URL='http://127.0.0.1:3181/EXAMPLE/api/task-status';
 const calls=[],listeners=new Map(),disposers=[];let goal={id:'goal-example',revision:2,phase:'active',roundsStarted:3,objective:'DO_NOT_REPORT'};
 globalThis.fetch=async(url,options)=>{calls.push(JSON.parse(options.body));return {ok:true};};
 t.after(()=>{globalThis.fetch=oldFetch;if(oldEndpoint===undefined)delete process.env.UNSADDLED_STATUS_URL;else process.env.UNSADDLED_STATUS_URL=oldEndpoint;});
 const ctx={goals:{get:()=>goal},on:(event,listener)=>listeners.set(event,listener),effect:effect=>disposers.push(effect()),logger:{warn:()=>{}}};
 apply(ctx);const agent={session:{seq:4}};
 goal={...goal,phase:'complete'};listeners.get('goal/changed')({agent,change:{operation:'complete',goal}});
 goal={...goal,phase:'blocked'};listeners.get('goal/changed')({agent,change:{operation:'block',goal}});
 goal={...goal,phase:'active'};listeners.get('agent/error')({agent,error:Error('DO_NOT_REPORT')});
 let delegated=0;
 for(const event of ['user-questions/request','approval/request']){
  const result=listeners.get(event)({agent,callId:'example-call',wait:{callId:'example-call'},questions:['DO_NOT_REPORT']},()=>{delegated++;return 'delegated';});
  assert.equal(result,'delegated');
 }
 listeners.get('user-questions/request')({questions:[]},()=>{delegated++;});
 assert.equal(delegated,3);assert.deepEqual(calls.map(call=>call.kind),['complete','attention','failed','attention','attention']);assert(!JSON.stringify(calls).includes('DO_NOT_REPORT'));
 for(const dispose of disposers)dispose();
});
