import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import tls from 'node:tls';
import {spawnSync} from 'node:child_process';
import {Mailbox,addresses,account,pythonTransport} from '../src/mail.mjs';
import {root} from '../src/config.mjs';
const login={host:'smtp.example.com',port:465,security:'tls',username:'user@example.com',password:'SYNTHETIC_TEST_PASSWORD',from:'user@example.com'};
function fixture(t,transport){const home=fs.mkdtempSync(path.join(os.tmpdir(),'unsaddled-mail-'));const mailbox=new Mailbox(home,transport);t.after(()=>{mailbox.close();fs.rmSync(home,{recursive:true,force:true});});return {home,mailbox};}
test('Mail requires an authenticated account, validates headers, and never returns saved passwords',async t=>{
 const calls=[];const {home,mailbox}=fixture(t,async request=>calls.push(request));
 await assert.rejects(()=>mailbox.send({}),/Connect/);
 assert.equal(mailbox.notify({id:'event-0',kind:'complete',rounds:1}),false);
 await mailbox.login(login);assert.equal(calls[0].action,'verify');assert(!JSON.stringify(mailbox.state()).includes(login.password));
 assert.equal(mailbox.state().reports,false);if(process.platform!=='win32')assert.equal(fs.statSync(path.join(home,'mail.json')).mode&0o777,0o600);
 for(const value of [[],['bad'],['reader@example.com\r\nBcc: leak@example.com']])assert.throws(()=>addresses(value));
 assert.throws(()=>account({...login,security:'none'}));assert.throws(()=>account({...login,host:'https://smtp.example.com'}));
 assert.throws(()=>mailbox.settings({to:[],reports:true}));
 await assert.rejects(()=>mailbox.send({to:['reader@example.com'],subject:'Hi\nBcc: leak@example.com',text:'Example'}));
 mailbox.settings({to:['reader@example.com'],reports:false});
 await mailbox.send({to:['reader@example.com'],subject:'Test',text:'Synthetic test message.'});assert.equal(calls[1].action,'send');
 const reopened=new Mailbox(home,async()=>{});assert.equal(reopened.state().account.from,login.from);assert(!JSON.stringify(reopened.state()).includes(login.password));reopened.close();
 mailbox.disconnect();assert.equal(fs.existsSync(path.join(home,'mail.json')),false);assert.equal(mailbox.state().connected,false);
});
test('Reports are opt-in, contain status without conversation data, deduplicate events, and contain delivery failures',async t=>{
 const calls=[];let fail=false;const {mailbox}=fixture(t,async request=>{calls.push(request);if(fail)throw Error('SMTP mock failure');});
 await mailbox.login(login);
 const event={id:'goal-example:complete:2',kind:'complete',rounds:2,objective:'DO_NOT_EMAIL_THIS_OBJECTIVE',chat:'DO_NOT_EMAIL_THIS_CHAT',summary:{task:'DO_NOT_EMAIL_THIS_TASK',stage:'DO_NOT_EMAIL_THIS_STAGE',progress:'DO_NOT_EMAIL_THIS_PROGRESS'}};
 assert.equal(mailbox.notify(event),false);
 mailbox.settings({to:['reader@example.com'],reports:true});
 assert.equal(mailbox.notify(event),true);assert.equal(mailbox.notify(event),false);await mailbox.queue;assert.equal(mailbox.notify(event),false);
 assert.equal(calls.length,2);assert(!JSON.stringify(calls[1]).includes('DO_NOT_EMAIL'));assert.equal(calls[1].subject,'DSH task complete');
 fail=true;mailbox.notify({id:'goal-example:error:3',kind:'failed',rounds:3});await mailbox.queue;
 assert.equal(mailbox.state().last.kind,'failed');assert(!JSON.stringify(mailbox.state()).includes('SMTP mock failure'));
 fail=false;mailbox.notify({id:'goal-example:question:4',kind:'attention',rounds:4});await mailbox.queue;
 assert.equal(mailbox.state().last.kind,'sent');
});
test('Disconnect cancels queued reports and an in-flight login cannot restore a disconnected account',async t=>{
 const calls=[];let release;
 const {mailbox}=fixture(t,async(request,signal)=>{
  calls.push(request);
  if(request.action==='verify'&&calls.length>1)await new Promise(resolve=>release=resolve);
 });
 await mailbox.login(login);mailbox.settings({to:['old@example.com'],reports:true});
 mailbox.notify({id:'old-complete',kind:'complete',rounds:1});mailbox.disconnect();await mailbox.queue;
 assert.equal(calls.length,1);
 const pending=mailbox.login(login);await new Promise(setImmediate);mailbox.disconnect();release();await assert.rejects(()=>pending,/Mailbox changed/);
 assert.equal(mailbox.state().connected,false);
});
test('Changing recipients invalidates queued reports before another recipient can receive them',async t=>{
 const calls=[];const {mailbox}=fixture(t,async request=>calls.push(request));await mailbox.login(login);
 mailbox.settings({to:['old@example.com'],reports:true});mailbox.notify({id:'old-event',kind:'complete',rounds:1});
 mailbox.settings({to:['new@example.com'],reports:true});await mailbox.queue;assert.equal(calls.length,1);
 mailbox.notify({id:'new-event',kind:'attention',rounds:2});await mailbox.queue;assert.deepEqual(calls[1].to,['new@example.com']);
 mailbox.close();assert.equal(mailbox.notify({id:'closed-event',kind:'failed',rounds:2}),false);
});
test('SMTP transport verifies TLS before authentication; login verification sends no message',()=>{
 const script=String.raw`
import importlib.util, unittest.mock as mock
spec=importlib.util.spec_from_file_location('mail_transport', __import__('sys').argv[1])
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
account={'host':'smtp.example.com','port':587,'security':'starttls','username':'user@example.com','password':'SYNTHETIC_TEST_PASSWORD','from':'user@example.com'}
with mock.patch.object(module.smtplib,'SMTP') as smtp, mock.patch.object(module.ssl,'create_default_context',wraps=module.ssl.create_default_context) as context:
    client=smtp.return_value
    module.execute({'account':account,'action':'verify'})
    names=[call[0] for call in client.method_calls]
    assert names==['ehlo','starttls','ehlo','login'], names
    tls=client.starttls.call_args.kwargs['context']
    assert tls.check_hostname and tls.verify_mode==module.ssl.CERT_REQUIRED
    client.send_message.assert_not_called()
with mock.patch.object(module.smtplib,'SMTP') as smtp:
    client=smtp.return_value
    client.starttls.side_effect=module.smtplib.SMTPException('TLS unavailable')
    try: module.execute({'account':account,'action':'verify'})
    except module.smtplib.SMTPException: pass
    else: raise AssertionError('TLS failure accepted')
    client.login.assert_not_called()
account['security']='tls';account['port']=465
with mock.patch.object(module.smtplib,'SMTP_SSL') as smtp:
    client=smtp.return_value;client.send_message.return_value={}
    module.execute({'account':account,'action':'send','to':['reader@example.com'],'subject':'Test','text':'Synthetic message'})
    message=client.send_message.call_args.args[0]
    assert message['To']=='reader@example.com' and message['Subject']=='Test'
    tls=smtp.call_args.kwargs['context'];assert tls.check_hostname and tls.verify_mode==module.ssl.CERT_REQUIRED
print('SMTP TLS, authentication and message checks passed')
`;
 const python=process.platform==='win32'?path.join(root,'vendor/python/python.exe'):path.join(root,'vendor/python/bin/python3');
 const result=spawnSync(python,['-c',script,path.join(root,'src/mail-transport.py')],{encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
 assert.equal(result.status,0,result.stderr+result.stdout);
});
test('Bundled Python authenticates and delivers a message to a local TLS SMTP fixture',{skip:process.platform==='win32'},async t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'unsaddled-smtp-'));const key=path.join(home,'key.pem'),cert=path.join(home,'cert.pem');
 const generated=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1,DNS:localhost'],{encoding:'utf8'});
 assert.equal(generated.status,0,'Could not generate the local SMTP fixture certificate.');
 const messages=[],connections=new Set();
 const server=tls.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},socket=>{
  connections.add(socket);socket.on('close',()=>connections.delete(socket));socket.on('error',()=>{});
  socket.write('220 localhost SMTP fixture\r\n');let buffer='',message=null;
  socket.on('data',chunk=>{
   buffer+=chunk;
   while(buffer.includes('\r\n')){
    const end=buffer.indexOf('\r\n'),line=buffer.slice(0,end);buffer=buffer.slice(end+2);
    if(message!==null){if(line==='.'){messages.push(message.join('\n'));message=null;socket.write('250 queued\r\n');}else message.push(line);continue;}
    if(line.toUpperCase().startsWith('EHLO'))socket.write('250-localhost\r\n250 AUTH PLAIN\r\n');
    else if(line.startsWith('AUTH PLAIN ')){
     assert.equal(Buffer.from(line.slice(11),'base64').toString(),'\0'+login.username+'\0'+login.password);socket.write('235 authenticated\r\n');
    }else if(line.toUpperCase().startsWith('MAIL FROM')||line.toUpperCase().startsWith('RCPT TO'))socket.write('250 accepted\r\n');
    else if(line.toUpperCase()==='DATA'){message=[];socket.write('354 send message\r\n');}
    else if(line.toUpperCase()==='QUIT'){socket.end('221 goodbye\r\n');}
    else socket.write('500 unsupported fixture command\r\n');
   }
  });
 });
 server.on('tlsClientError',()=>{});
 const previous=process.env.SSL_CERT_FILE;
 t.after(async()=>{if(previous===undefined)delete process.env.SSL_CERT_FILE;else process.env.SSL_CERT_FILE=previous;for(const socket of connections)socket.destroy();await new Promise(resolve=>server.close(resolve));fs.rmSync(home,{recursive:true,force:true});});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const transport=pythonTransport(root),request={action:'verify',account:{...login,host:'127.0.0.1',port:server.address().port}};
 process.env.SSL_CERT_FILE=cert;
 await transport(request,new AbortController().signal);assert.equal(messages.length,0);
 await transport({...request,action:'send',to:['reader@example.com'],subject:'Local SMTP test',text:'Synthetic fixture message.'},new AbortController().signal);
 assert.equal(messages.length,1);assert(messages[0].includes('To: reader@example.com'));assert(messages[0].includes('Synthetic fixture message.'));
 process.env.SSL_CERT_FILE=path.join(home,'missing-ca.pem');
 // A certificate that is not trusted must fail before AUTH, with no plaintext fallback.
 await assert.rejects(()=>transport(request,new AbortController().signal),/Mail operation failed/);
});
