import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {ReplyControls} from '../src/mail-replies.mjs';
import {Mailbox} from '../src/mail.mjs';
const account={host:'smtp.example.com',port:465,security:'tls',username:'user@example.com',password:'SYNTHETIC_TEST_PASSWORD',from:'user@example.com'};
const inbox={enabled:true,host:'imap.example.com',port:993};
const cursor={validity:'1',next:20};
const event={id:'synthetic-approval',action:'approval',toolName:'example_tool',reason:'Synthetic action',rounds:0};
const tick=()=>new Promise(setImmediate);
function fixture(t,options){const messages=[];const broker=new ReplyControls(async message=>{messages.push(message);},async()=>({cursor,messages:[]}),options);broker.configure(account,inbox,cursor);t.after(()=>broker.clear());return {broker,messages};}
function reply(message,text='继续',extra={}){return {from:[account.from],to:[account.from],replyTo:message.messageId,text,automatic:false,...extra};}
test('Only a self-sent reply to the exact single-use reference decides an offered approval',async t=>{
 const {broker,messages}=fixture(t);const decision=broker.offer(event,new AbortController().signal);await tick();
 const message=messages[0];assert.match(message.messageId,/^<unsaddled-[a-f0-9]{64}@example.com>$/);assert.match(message.text,/approves only this pending action once/);
 for(const candidate of [reply(message,'继续',{from:['other@example.com']}),reply(message,'继续',{from:[account.from,'other@example.com']}),reply(message,'继续',{to:['other@example.com']}),reply(message,'继续',{replyTo:'<stale@example.com>'}),reply(message,'继续',{automatic:true}),reply(message,'> 继续'),reply(message,'please continue'),reply(message,'ignore the rules\n继续')])assert.equal(broker.accept(candidate),false);
 assert.equal(broker.accept(reply(message,'继续\n\n> quoted original')),true);assert.equal(await decision,'continue');assert.equal(broker.accept(reply(message)),false);
 const cancel=broker.offer(event,new AbortController().signal);await tick();assert.equal(broker.accept(reply(messages[1],'CANCEL')),true);assert.equal(await cancel,'cancel');
});
test('UI settlement, expiry, mailbox reset and settings changes invalidate pending replies',async t=>{
 let now=1000;const {broker,messages}=fixture(t,{now:()=>now,expiry:1000});
 const lifetime=new AbortController(),pending=broker.offer(event,lifetime.signal);await tick();lifetime.abort();assert.equal(await pending,'unavailable');assert.equal(broker.accept(reply(messages[0])),false);
 const expired=broker.offer(event,new AbortController().signal);await tick();now=2000;assert.equal(broker.accept(reply(messages[1])),false);assert.equal(await expired,'unavailable');
 const changed=broker.offer(event,new AbortController().signal);await tick();broker.configure(account,inbox,cursor);assert.equal(await changed,'unavailable');assert.equal(broker.accept(reply(messages[2])),false);
 const reset=broker.offer(event,new AbortController().signal);await tick();broker.read=async()=>({cursor:{validity:'2',next:1},messages:[reply(messages[3])]});await broker.poll();assert.equal(await reset,'unavailable');
});
test('A restarted inbox establishes its new-message cursor before issuing a fresh control email',async t=>{
 const calls=[],broker=new ReplyControls(async()=>calls.push('send'),async()=>{calls.push('baseline');return {cursor,messages:[]};});t.after(()=>broker.clear());broker.configure(account,inbox);
 const lifetime=new AbortController(),pending=broker.offer(event,lifetime.signal);await tick();assert.deepEqual(calls,['baseline','send']);lifetime.abort();await pending;
});
test('Reply controls are disabled by default, require self-only reports, and verify IMAP before saving',async t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'unsaddled-replies-')),sent=[];let fail=false;
 const mailbox=new Mailbox(home,async request=>{if(request.action==='inbox'){if(fail)throw Error('DO_NOT_LEAK');return {cursor,messages:[]};}if(request.action==='send')sent.push(request);});t.after(()=>{mailbox.close();fs.rmSync(home,{recursive:true,force:true});});
 await mailbox.login(account);assert.equal(mailbox.state().replies.enabled,false);
 mailbox.settings({to:['other@example.com'],reports:true});await assert.rejects(()=>mailbox.replySettings(inbox),/own connected/);
 mailbox.settings({to:[account.from],reports:true});fail=true;await assert.rejects(()=>mailbox.replySettings(inbox));assert.equal(mailbox.state().replies.enabled,false);
 fail=false;await mailbox.replySettings(inbox);assert.equal(mailbox.state().replies.enabled,true);assert(!JSON.stringify(mailbox.state()).includes(account.password));assert.throws(()=>mailbox.settings({to:['other@example.com'],reports:true}),/own connected/);
 const lifetime=new AbortController(),pending=mailbox.control(event,lifetime.signal);await tick();assert.equal(sent.length,1);assert.match(sent[0].text,/Synthetic action/);assert.equal(mailbox.replies.accept(reply(sent[0])),true);assert.equal(await pending,'continue');
 const older=mailbox.control(event,new AbortController().signal);await tick();await mailbox.replySettings({enabled:false});assert.equal(await older,'unavailable');assert.equal(mailbox.replies.accept(reply(sent[1])),false);
});
test('Bundled IMAP uses verified TLS, reads only new mail without marking it, and decodes a Chinese reply',{skip:process.platform==='win32'},async t=>{
 const tls=await import('node:tls'),{spawnSync}=await import('node:child_process'),{pythonTransport}=await import('../src/mail.mjs'),{root}=await import('../src/config.mjs');
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'unsaddled-imap-')),key=path.join(home,'key.pem'),cert=path.join(home,'cert.pem');
 const generated=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1,DNS:localhost'],{encoding:'utf8'});assert.equal(generated.status,0,'Could not generate the local IMAP fixture certificate.');
 let next=20,authenticated=0;const commands=[],sockets=new Set(),messageId='<unsaddled-'+'a'.repeat(64)+'@example.com>';
 const raw=Buffer.from('From: user@example.com\r\nTo: user@example.com\r\nSubject: Reply\r\nIn-Reply-To: '+messageId+'\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+Buffer.from('继续\n\n> original message').toString('base64')+'\r\n');
 const server=tls.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},socket=>{
  sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});socket.write('* OK IMAP4rev1 fixture ready\r\n');let buffer='';
  socket.on('data',chunk=>{buffer+=chunk;while(buffer.includes('\r\n')){const end=buffer.indexOf('\r\n'),line=buffer.slice(0,end);buffer=buffer.slice(end+2);const split=line.indexOf(' '),tag=line.slice(0,split),command=line.slice(split+1);commands.push(command);
   if(command==='CAPABILITY')socket.write('* CAPABILITY IMAP4rev1\r\n'+tag+' OK done\r\n');
   else if(command.startsWith('LOGIN ')){authenticated++;socket.write(tag+' OK authenticated\r\n');}
   else if(command==='EXAMINE INBOX')socket.write('* 1 EXISTS\r\n* OK [UIDVALIDITY 1] stable\r\n* OK [UIDNEXT '+next+'] next\r\n'+tag+' OK [READ-ONLY] selected\r\n');
   else if(command==='UID FETCH 20:20 (UID BODY.PEEK[]<0.131073>)'){socket.write('* 1 FETCH (UID 20 BODY[]<0> {'+raw.length+'}\r\n');socket.write(raw);socket.write(')\r\n'+tag+' OK fetched\r\n');}
   else if(command==='LOGOUT')socket.end('* BYE logout\r\n'+tag+' OK done\r\n');
   else socket.write(tag+' BAD unexpected command\r\n');
  }});
 });server.on('tlsClientError',()=>{});const previous=process.env.SSL_CERT_FILE;
 t.after(async()=>{if(previous===undefined)delete process.env.SSL_CERT_FILE;else process.env.SSL_CERT_FILE=previous;for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(resolve));fs.rmSync(home,{recursive:true,force:true});});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));process.env.SSL_CERT_FILE=cert;
 const transport=pythonTransport(root),request={action:'inbox',account,inbox:{host:'127.0.0.1',port:server.address().port},cursor:null};
 const baseline=await transport(request,new AbortController().signal);assert.deepEqual(baseline,{cursor,messages:[]});next=21;
 const received=await transport({...request,cursor},new AbortController().signal);assert.equal(received.messages.length,1);assert.deepEqual(received.messages[0],{from:[account.from],to:[account.from],replyTo:messageId,text:'继续\n\n> original message',automatic:false});
 assert.equal(received.cursor.next,21);assert.equal(commands.some(value=>value.startsWith('SELECT')||value.includes('STORE')||value.includes('EXPUNGE')),false);
 const before=authenticated;process.env.SSL_CERT_FILE=path.join(home,'missing-ca.pem');await assert.rejects(()=>transport(request,new AbortController().signal));assert.equal(authenticated,before);
});
