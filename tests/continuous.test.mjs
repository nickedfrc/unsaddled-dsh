import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {root} from '../src/config.mjs';
test('Continuous controls create only on explicit action and pause/resume the current goal revision',async()=>{
 let plugin,goal=null,createCalls=0;const mutations=[],registrations=[];
 const window={__ModuleLoader__:{load:entry=>{plugin=entry.factory(name=>{
  if(name==='react/jsx-runtime')return {};
  if(name==='react')return {};
  if(name==='react-dom')return {};
  throw Error('Unexpected module');
 });}}};
 const document={createElement:()=>({dataset:{}}),head:{appendChild:()=>{}}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'plugins/skill-controls/client.js'),'utf8'),{window,document});
 const ctx={slots:{inject:(_name,register)=>register(),register:options=>registrations.push(options)},sessions:{using:async(id,source,action)=>{assert.equal(id,'session-example');assert.equal(source.source,'goalActivation');return action({binding:{session:{getSnapshot:()=>({openState:'open'})}}});}},remote:{goals:{
  get:async()=>({ok:true,value:goal}),
  create:async(id,request)=>{createCalls++;assert.equal(id,'session-example');goal={...request,id:'goal-example',revision:1,phase:'active',activation:'armed',roundsStarted:0};return {ok:true,value:{ref:{id:goal.id,revision:goal.revision}}};},
  pause:async(id,ref)=>{mutations.push(['pause',id,ref.revision]);assert.equal(ref.revision,goal.revision);goal={...goal,revision:goal.revision+1,phase:'paused',activation:'disarmed'};return {ok:true,value:{}};},
  resume:async(id,ref)=>{mutations.push(['resume',id,ref.revision]);assert.equal(ref.revision,goal.revision);goal={...goal,revision:goal.revision+1,phase:'active',activation:'armed'};return {ok:true,value:{}};}
 }}};
 plugin.apply(ctx);assert.equal(createCalls,0);
 const task=registrations.find(row=>row.id==='unsaddled-skills').inject('session-example').task;
 assert.equal(await task.get(),null);
 for(const [objective,rounds] of [['',32],['Example',0],['Example',257],['Example',1.5]])await assert.rejects(()=>task.create(objective,rounds));
 assert.equal(createCalls,0);
 const created=await task.create('Finish the synthetic example',32);assert.equal(created.maxGoalRounds,32);assert.equal(created.activation,'armed');
 assert.equal((await task.change('pause')).phase,'paused');assert.equal((await task.change('resume')).activation,'armed');
 assert.deepEqual(mutations,[['pause','session-example',1],['resume','session-example',2]]);
 ctx.remote.goals.pause=async()=>({ok:false,error:{code:'GOAL_STALE_REVISION',message:'Goal changed. Refresh and retry.'}});
 await assert.rejects(()=>task.change('pause'),/Refresh and retry/);
});
