import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import * as statusPlugin from '../plugins/task-status/index.js';
import {runtime} from '../src/config.mjs';
import {Mailbox} from '../src/mail.mjs';
const load=name=>import(pathToFileURL(path.join(runtime,'node_modules',name,'lib/index.js')));
const tick=()=>new Promise(setImmediate);
async function fixture(t,{enabled=false}={}){
 const {Context}=await load('@deepseek-ai/cordis');
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'unsaddled-approval-')),messages=[];
 const delivered=Promise.withResolvers(),mailbox=new Mailbox(home,async request=>{if(request.action==='inbox')return {cursor:{validity:'1',next:1},messages:[]};if(request.action==='send'){messages.push(request);delivered.resolve(request);}});
 const ctx=new Context(),oldEndpoint=process.env.UNSADDLED_STATUS_URL;
 const server=http.createServer(async(req,res)=>{try{let body='';for await(const chunk of req)body+=chunk;const value=JSON.parse(body);let result;if(req.url.endsWith('task-control')){const abort=new AbortController();res.on('close',()=>abort.abort());result={command:await mailbox.control(value,abort.signal)};}else{result={accepted:mailbox.notify(value)};}res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));}catch(error){res.statusCode=500;res.end('{}');}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));process.env.UNSADDLED_STATUS_URL='http://127.0.0.1:'+server.address().port+'/EXAMPLE/api/task-status';
 t.after(async()=>{await ctx.fiber.dispose();mailbox.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));fs.rmSync(home,{recursive:true,force:true});if(oldEndpoint===undefined)delete process.env.UNSADDLED_STATUS_URL;else process.env.UNSADDLED_STATUS_URL=oldEndpoint;});
 const account={host:'smtp.example.com',port:465,security:'tls',username:'user@example.com',from:'user@example.com',password:'SYNTHETIC_TEST_PASSWORD'};
 await mailbox.login(account);mailbox.settings({to:[account.from],reports:true});if(enabled)await mailbox.replySettings({enabled:true,host:'imap.example.com',port:993});
 let goal;ctx.provide('goals',{get:()=>goal,pause:()=>{goal={...goal,phase:'paused',revision:goal.revision+1};},resume:(_agent,ref)=>{assert.equal(ref.revision,goal.revision);goal={...goal,phase:'active',revision:goal.revision+1};}});await ctx.plugin(statusPlugin).await();
 return {ctx,mailbox,messages,delivered,account,setGoal:value=>goal=value};
}
function agentFixture(){const events=[{type:'turn/start',data:{turn:1}}];const session={id:'synthetic-session',get seq(){return events.length;},eventAt:index=>events[index],append:(type,data)=>events.push({type,data})};let cancelled=0;return {agent:{session,cancel:()=>cancelled++},events,cancelled:()=>cancelled};}
test('Ordinary no-goal approvals send a generic report while the normal decision stays pending',async t=>{
 const {ctx,messages,delivered}=await fixture(t),{scopeTarget}=await load('@deepseek-ai/dsh-scope'),{agent}=agentFixture();
 const decision=Promise.withResolvers();let finished=false;
 const pending=ctx.waterfall(scopeTarget(agent,agent),'approval/request',{agent,callId:'example-call',toolName:'example',reason:'DO_NOT_EMAIL_PRIVATE_REASON'},()=>decision.promise).then(value=>{finished=true;return value;});
 await delivered.promise;assert.equal(finished,false);assert.equal(messages.length,1);assert.equal(messages[0].subject,'DSH task needs your attention');assert(!messages[0].text.includes('DO_NOT_EMAIL'));
 decision.resolve('allowed-once');assert.equal(await pending,'allowed-once');
});
test('A self reply grants exactly one real approval, audits it, and closes the losing UI presentation',async t=>{
 const {ctx,mailbox,delivered,account}=await fixture(t,{enabled:true}),{ApprovalService}=await load('@deepseek-ai/dsh-user-approval'),{agent,events}=agentFixture();
 await ctx.plugin(ApprovalService,{policy:'ask'}).await();const uiClosed=Promise.withResolvers();
 ctx.on('approval/request',request=>new Promise(resolve=>request.signal.addEventListener('abort',()=>{uiClosed.resolve();resolve('cancelled');},{once:true})));
 const external=new AbortController(),pending=ctx.approval.request({agent,toolName:'example',callId:'only-this-call',reason:'Synthetic approval',signal:external.signal});
 const message=await delivered.promise;assert(mailbox.replies.accept({from:[account.from],to:[account.from],replyTo:message.messageId,text:'继续',automatic:false}));
 assert.equal(await pending,'allowed-once');await uiClosed.promise;assert.equal(external.signal.aborted,false);assert.deepEqual(events.filter(e=>e.type==='approval/decided').map(e=>e.data.outcome),['allowed-once']);assert.equal(events.some(e=>e.type==='approval/policy'),false);
 assert.equal(mailbox.replies.accept({from:[account.from],to:[account.from],replyTo:message.messageId,text:'继续',automatic:false}),false);
});
test('An app decision withdraws its email, and CANCEL stops the matching task without granting approval',async t=>{
 const {ctx,mailbox,messages,delivered,account}=await fixture(t,{enabled:true}),{ApprovalService}=await load('@deepseek-ai/dsh-user-approval'),subject=agentFixture();await ctx.plugin(ApprovalService,{policy:'ask'}).await();
 let decision=Promise.withResolvers();ctx.on('approval/request',()=>decision.promise);
 const pending=ctx.approval.request({agent:subject.agent,toolName:'example',callId:'app-decision'}),message=await delivered.promise;decision.resolve('rejected');assert.equal(await pending,'rejected');
 for(let i=0;i<30&&mailbox.replies.offers.size;i++)await tick();assert.equal(mailbox.replies.accept({from:[account.from],to:[account.from],replyTo:message.messageId,text:'继续',automatic:false}),false);
 decision=Promise.withResolvers();const cancel=ctx.approval.request({agent:subject.agent,toolName:'example',callId:'cancel-decision'});for(let i=0;i<100&&messages.length<2;i++)await new Promise(resolve=>setTimeout(resolve,5));assert.equal(messages.length,2);
 assert(mailbox.replies.accept({from:[account.from],to:[account.from],replyTo:messages[1].messageId,text:'取消',automatic:false}));assert.equal(await cancel,'cancelled');assert.equal(subject.cancelled(),1);
});
test('A paused goal resumes only the notified revision; later goal changes withdraw the old email',async t=>{
 const {ctx,mailbox,delivered,account,setGoal}=await fixture(t,{enabled:true}),{agent}=agentFixture();
 const goal={id:'synthetic-goal',revision:3,phase:'blocked',roundsStarted:2};setGoal(goal);ctx.emit('goal/changed',{agent,change:{operation:'block',goal}});
 const message=await delivered.promise;setGoal({...goal,revision:4});ctx.emit('goal/changed',{agent,change:{operation:'edit',goal:{...goal,revision:4}}});
 for(let i=0;i<30&&mailbox.replies.offers.size;i++)await tick();assert.equal(mailbox.replies.accept({from:[account.from],to:[account.from],replyTo:message.messageId,text:'继续',automatic:false}),false);
});
