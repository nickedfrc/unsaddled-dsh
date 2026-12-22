import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {root,runtime} from '../src/config.mjs';
import {apply,feedbackURL} from '../plugins/feedback/index.js';
test('Feedback command directs users to GitHub without recording private input or contacting a server',()=>{
 let command;apply({commands:{register:value=>command=value}});
 assert.equal(command.name,'feedback');assert.equal(command.recordInput,false);
 const result=command.handler({rawInput:'PRIVATE_EXAMPLE_NOT_FOR_PUBLICATION',agent:{session:{id:'PRIVATE_SESSION_EXAMPLE',append:()=>assert.fail('Feedback was recorded')}}});
 assert(result.text.includes(feedbackURL));assert(!result.text.includes('PRIVATE_'));
 const url=new URL(feedbackURL);assert.equal(url.origin,'https://github.com');assert.equal(url.pathname,'/nickedfrc/unsaddled-dsh/issues/new');assert.deepEqual([...url.searchParams],[['template','feedback.yml']]);
});
test('Message and slash-command Feedback actions open the same clean GitHub link',()=>{
 const opened=[],entries=[];let command;
 const window={open:(...args)=>opened.push(args),__ModuleLoader__:{load:entry=>entry.factory(()=>({jsx:(tag,props)=>({tag,props})})).apply({slots:{inject:(_name,register)=>register(),register:(options,component)=>entries.push({options,component})},inject:(_services,body)=>body({effect:effect=>effect(),commandUi:{decorate:value=>{command=value;return ()=>{};}}})})}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'plugins/feedback/client.js'),'utf8'),{window});
 entries[0].component().props.onClick();command.ui.run({sessionId:'PRIVATE_SESSION_EXAMPLE'});
 assert.equal(opened.length,2);for(const args of opened)assert.deepEqual(args,[feedbackURL,'_blank','noopener,noreferrer']);
});
test('Account menu Feedback no longer collects or appends account and device data',()=>{
 const source=fs.readFileSync(path.join(runtime,'node_modules/@deepseek-ai/dsh-client-ui-settings-account/lib/client.js'),'utf8');
 const match=source.match(/contactUs\(\) \{[\s\S]*?\},(?=\s*showLogin\()/);assert(match);
 const opened=[],window={open:(...args)=>opened.push(args)};
 const menu=vm.runInNewContext('({'+match[0]+'})',{window});menu.contactUs();
 assert.equal(opened.length,1);assert.equal(opened[0][0],feedbackURL);
 assert(!match[0].includes('snapshot'));assert(!match[0].includes('deviceInfo'));
});
