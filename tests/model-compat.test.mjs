import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {runtime,root} from '../src/config.mjs';
const modules=path.join(runtime,'node_modules');
const plugin=await import(pathToFileURL(path.join(modules,'@deepseek-ai/dsh-llm-pi-ai/lib/index.js')));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'plugins/model-compat/catalog.json'),'utf8'));
function adapterFor(provider,baseURL,model){
 let adapter;
 const ctx={fiber:{entry:{options:{id:'llm-pi-ai'}}},inject(){},on(){},logger:{warn(){},error(){}},get(name){if(name==='credentials')return {resolve:async()=>({value:'sk-unsaddled-test-only'}),readRecord:async()=>undefined};},llm:{registerConfigurableProviders:()=>({replace(){}}),registerModelDiscovery(){},registerAdapter(_routes,value){adapter=value;return {replace(){}};}}};
 plugin.apply(ctx,plugin.Config({providers:{[provider]:{baseURL,apiKeyEnv:'UNSADDLED_TEST_KEY',models:[{id:model}],streamIdleTimeoutMs:5000}}}));
 return adapter;
}
function event(type,body){return `event: ${type}\ndata: ${JSON.stringify({...body,type})}\n\n`;}
function reply(api,model,mode){
 const tool=mode==='tool';const args={value:'OK'};
 if(api==='openai-responses'){
  const item=tool?{type:'function_call',id:'fc_test',call_id:'call_test',name:'probe',arguments:JSON.stringify(args),status:'completed'}:{type:'message',id:'msg_test',role:'assistant',status:'completed',content:[{type:'output_text',text:'OK',annotations:[]}]};
  let out=event('response.created',{response:{id:'resp_test',object:'response',model,status:'in_progress',output:[]}});
  out+=event('response.output_item.added',{output_index:0,item:tool?{...item,arguments:''}:{...item,content:[]}});
  if(tool)out+=event('response.function_call_arguments.delta',{item_id:item.id,output_index:0,delta:JSON.stringify(args)});
  else out+=event('response.content_part.added',{item_id:item.id,output_index:0,content_index:0,part:{type:'output_text',text:'',annotations:[]}})+event('response.output_text.delta',{item_id:item.id,output_index:0,content_index:0,delta:'OK'});
  return out+event('response.output_item.done',{output_index:0,item})+event('response.completed',{response:{id:'resp_test',object:'response',model,status:'completed',output:[item],usage:{input_tokens:10,output_tokens:4,total_tokens:14,input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}}});
 }
 if(api==='anthropic-messages'){
  let out=event('message_start',{message:{id:'msg_test',type:'message',role:'assistant',model,content:[],stop_reason:null,usage:{input_tokens:10,output_tokens:0}}});
  out+=event('content_block_start',{index:0,content_block:tool?{type:'tool_use',id:'call_test',name:'probe',input:{}}:{type:'text',text:''}});
  out+=event('content_block_delta',{index:0,delta:tool?{type:'input_json_delta',partial_json:JSON.stringify(args)}:{type:'text_delta',text:'OK'}});
  return out+event('content_block_stop',{index:0})+event('message_delta',{delta:{stop_reason:tool?'tool_use':'end_turn',stop_sequence:null},usage:{output_tokens:4}})+event('message_stop',{});
 }
 if(api==='google-generative-ai')return 'data: '+JSON.stringify({candidates:[{index:0,content:{role:'model',parts:[tool?{functionCall:{name:'probe',args},thoughtSignature:'opaque-test-signature'}:{text:'OK'}]},finishReason:'STOP'}],usageMetadata:{promptTokenCount:10,candidatesTokenCount:4,totalTokenCount:14}})+'\n\n';
 const chunk=delta=>({id:'chat_test',object:'chat.completion.chunk',created:0,model,choices:[{index:0,delta,finish_reason:null}]});
 const first=tool?{tool_calls:[{index:0,id:'call_test',type:'function',function:{name:'probe',arguments:JSON.stringify(args)}}]}:{content:'OK'};
 return 'data: '+JSON.stringify(chunk(first))+'\n\ndata: '+JSON.stringify({id:'chat_test',object:'chat.completion.chunk',created:0,model,choices:[{index:0,delta:{},finish_reason:tool?'tool_calls':'stop'}],usage:{prompt_tokens:10,completion_tokens:4,total_tokens:14}})+'\n\ndata: [DONE]\n\n';
}
test('Current model routes send text, tool calls and provider errors through the actual DSH adapter',{timeout:60000},async()=>{
 let selected,mode='text';const requests=[];
 const server=http.createServer(async(req,res)=>{
  let raw='';for await(const part of req)raw+=part;
  const body=JSON.parse(raw);requests.push({model:selected.id,api:selected.api,mode,body,url:req.url});
  if(mode==='error'){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:{type:'invalid_request_error',message:'UNSADDLED_TEST_REJECTION'}}));return;}
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});res.end(reply(selected.api,selected.id,mode));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  for(const spec of [...catalog.models,{provider:'deepseek',id:'deepseek-flash',api:'openai-completions'}]){
   selected=spec;const adapter=adapterFor(spec.provider,`http://127.0.0.1:${server.address().port}`+(spec.provider==='google'?'/v1beta':'/v1'),spec.id);
   const descriptor=await adapter.resolveModel(spec.provider,spec.id);assert.equal(descriptor.id,spec.id);
   for(const next of ['text','tool','error']){
    mode=next;const chunks=[];
    for await(const chunk of adapter.stream({provider:spec.provider,model:spec.id,system:'Local compatibility test.',messages:[{role:'user',content:[{type:'text',text:'Reply OK or call probe.'}]}],tools:[{name:'probe',description:'Local test tool.',parameters:{type:'object',properties:{value:{type:'string'}},required:['value'],additionalProperties:false}}],maxTokens:128,...(spec.provider==='deepseek'?{}:{reasoningEffort:'medium'}),signal:AbortSignal.timeout(10000)}))chunks.push(chunk);
    const finish=chunks.find(c=>c.type==='finish');assert(finish,JSON.stringify(chunks));assert.equal(finish.reason.kind,next==='error'?'error':next==='tool'?'tool-calls':'stop',JSON.stringify(chunks));
    if(next==='text')assert(chunks.some(c=>c.type==='text-delta'&&c.text.includes('OK')));
    if(next==='tool')assert(chunks.some(c=>c.type==='block-end'&&c.block.type==='tool-call'&&c.block.name==='probe'&&JSON.parse(c.block.arguments).value==='OK'));
    const wire=requests.at(-1);assert(wire.url.includes(spec.id)||wire.body.model===spec.id);assert(Array.isArray(wire.body.tools)&&JSON.stringify(wire.body.tools).includes('probe'),'Tool declaration missing from '+spec.id);
    if(next!=='error'&&spec.provider==='google'){assert.equal(wire.body.generationConfig.thinkingConfig.thinkingLevel,'MEDIUM');assert.equal(wire.body.generationConfig.thinkingConfig.thinkingBudget,undefined);}
    if(next!=='error'&&spec.provider==='anthropic'){assert.equal(wire.body.thinking.type,'adaptive');assert.equal(wire.body.thinking.budget_tokens,undefined);assert.equal(wire.body.temperature,undefined);}
   }
  }
 }finally{await new Promise(resolve=>server.close(resolve));}
});
