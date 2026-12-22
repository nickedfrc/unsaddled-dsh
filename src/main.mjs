import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {root,home,runtime,definitions,load,save,prepare,childEnv,validate} from './config.mjs';
import {Mailbox,pythonTransport} from './mail.mjs';
const args=process.argv.slice(2);
const noOpen=args.includes('--no-open')||process.env.UNSADDLED_NO_OPEN==='1';
function openBrowser(url){const command=process.platform==='win32'?'rundll32.exe':process.platform==='darwin'?'/usr/bin/open':'xdg-open';const argv=process.platform==='win32'?['url.dll,FileProtocolHandler',url]:[url];spawn(command,argv,{stdio:'ignore',windowsHide:true}).on('error',e=>console.error('Open this URL in your browser: '+url));}
if(args[0]==='test') {
  const child=spawn(process.execPath,['--test',...['config','images','runtime','model-compat','guidance','mail','mail-replies','task-status','continuous','feedback'].map(name=>path.join(root,'tests/'+name+'.test.mjs'))],{stdio:'inherit',env:process.env});
  child.on('exit',code=>process.exit(code??1));
} else if(args[0]==='help'||args[0]==='--help') {
  console.log('Unsaddled DSH 0.1.0\n\nunsaddled                 Launch the English control panel and chat\nunsaddled --no-open       Run without opening a browser\nunsaddled config          Print configuration without credentials\nunsaddled dump            Inspect the composed DSH configuration\nunsaddled test            Run offline configuration tests\n\nUNSADDLED_HOME overrides the independent data directory.\nUNSADDLED_DSH_APP overrides the DSH application path.');
} else {
  let config=load();prepare(config);
  if(args[0]==='config') console.log(JSON.stringify(config,null,2));
  else if(args[0]==='dump') {
    const child=spawn(process.execPath,['--expose-internals',path.join(root,'src/run-dsh.mjs'),'--profile','unsaddled','--dump-config'],{cwd:config.workspace,env:childEnv(config),stdio:'inherit'});
    child.on('exit',code=>process.exit(code??1));
  } else if(args.some(a=>a!=='--no-open')) {console.error('Unknown argument. Use unsaddled help.');process.exitCode=1;}
  else await serve();
  async function serve() {
    const recordPath=path.join(home,'control.json');
    try {
      const old=JSON.parse(fs.readFileSync(recordPath,'utf8'));
      const url=new URL(old.url);
      if(url.hostname==='127.0.0.1' && /^\/[a-f0-9]{48}\/$/.test(url.pathname)){
        const reachable=await new Promise(resolve=>{
          const r=http.get(old.url+'api/state',res=>{let data='';res.on('data',b=>data+=b);res.on('end',()=>{try{const value=JSON.parse(data);resolve(value.home===home?value:false);}catch{resolve(false);}});});
          r.setTimeout(700,()=>r.destroy());r.on('error',()=>resolve(false));
        });
        if(reachable?.apiVersion===6){console.log('Control panel: '+old.url);if(!noOpen)openBrowser(old.url);return;}
        if(reachable){
          await fetch(old.url+'api/quit',{method:'POST',headers:{Origin:url.origin,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)});
          for(let i=0;i<40;i++){try{await fetch(old.url+'api/state',{signal:AbortSignal.timeout(300)});}catch{break;}await new Promise(r=>setTimeout(r,100));}
          config=load();console.log('Updated the previous Unsaddled background service.');
        }
      }
    }catch{}
    const token=randomBytes(24).toString('hex');
    const prefix='/'+token;
    const origin='http://127.0.0.1:'+config.controlPort;
    const dashboard=origin+prefix+'/';
    const mailbox=new Mailbox(home,pythonTransport(root));
    let engine=null, state='stopped', detail='', active=null, busy=false, chatUrl=null;
    const logPath=path.join(home,'engine.log');
    let log;
    const delay=ms=>new Promise(r=>setTimeout(r,ms));
    function alive(port) {
      return new Promise(resolve=>{
        const req=http.get('http://127.0.0.1:'+port+'/',res=>{res.resume();resolve(true);});
        req.setTimeout(500,()=>req.destroy());req.on('error',()=>resolve(false));
      });
    }
    async function stop() {
      const old=engine; engine=null;
      if(old && old.exitCode===null && old.signalCode===null) {
        const finished=once(old,'exit');
        old.kill('SIGTERM');
        await Promise.race([finished,delay(4000)]);
        if(old.exitCode===null && old.signalCode===null) {old.kill('SIGKILL');await finished;}
      }
      log?.end();log=null;state='stopped';active=null;
    }
    async function start() {
      if(engine) return;
      if(await alive(config.port)) throw Error('Chat port is already in use. Choose another port in the configuration.');
      prepare(config);state='starting';detail='';chatUrl=null;
      log=fs.createWriteStream(logPath,{flags:'a',mode:0o600});
      const c=spawn(process.execPath,['--expose-internals',path.join(root,'src/run-dsh.mjs'),'--profile','unsaddled','--host','127.0.0.1','--port',String(config.port),'--no-open'],{cwd:config.workspace,env:{...childEnv(config),UNSADDLED_STATUS_URL:dashboard+'api/task-status'},stdio:['ignore','pipe','pipe']});
      engine=c;
      let output='';c.stdout.on('data',chunk=>{output=(output+chunk.toString()).slice(-16000);const match=output.match(/dsh web: (http:\/\/127\.0\.0\.1:\d+\/[^\s]*)/);if(match)chatUrl=match[1];});
      c.stdout.pipe(log,{end:false});c.stderr.pipe(log,{end:false});
      c.on('error',e=>{state='failed';detail=e.message;engine=null;log?.end();});
      c.on('exit',(code,signal)=>{if(engine===c){engine=null;state='failed';detail='DSH exited ('+(signal||code)+'). See engine.log in the data folder.';active=null;log?.end();}});
      for(let i=0;i<120;i++) {
        if(engine!==c) throw Error(detail||'DSH failed to start.');
        if(chatUrl && await alive(config.port)) {state='running';active=structuredClone(config);return;}
        await delay(250);
      }
      await stop();throw Error('DSH did not become ready within 30 seconds. See engine.log.');
    }
    function json(res,code,value) {res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
    const server=http.createServer(async(req,res)=>{
      res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('X-Frame-Options','DENY');
      if(req.headers.host!==new URL(origin).host || !req.url.startsWith(prefix+'/')) return json(res,404,{error:'Not found'});
      const route=req.url.slice(prefix.length);
      try {
        if(req.method==='GET' && route==='/icon.png') {
          res.writeHead(200,{'Content-Type':'image/png'});return res.end(fs.readFileSync(path.join(root,'assets/icon.png')));
        }
        if(req.method==='GET' && route==='/') {
          res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"});
          return res.end(fs.readFileSync(path.join(root,'src/panel.html'),'utf8'));
        }
        if(req.method==='GET'&&route==='/api/state') return json(res,200,{apiVersion:6,config,definitions,state,detail,active,home,runtime,chatUrl:chatUrl||'http://127.0.0.1:'+config.port});
        if(req.method==='GET'&&route==='/api/mail')return json(res,200,mailbox.state());
        if(req.method!=='POST'||req.headers.origin!==origin) return json(res,403,{error:'Request origin rejected.'});
        if(['/api/mail/replies','/api/task-control','/api/mail/login','/api/mail/settings','/api/mail/send','/api/mail/disconnect','/api/task-status'].includes(route)){
          req.setEncoding('utf8');let body='',bytes=0;for await(const chunk of req){bytes+=Buffer.byteLength(chunk);if(bytes>128*1024)throw Error('Mail request too large.');body+=chunk;}
          const value=JSON.parse(body);
          if(route==='/api/task-control'){
            const lifetime=new AbortController();res.on('close',()=>lifetime.abort());
            return json(res,200,{command:await mailbox.control(value,lifetime.signal)});
          }
          if(route==='/api/mail/replies')return json(res,200,await mailbox.replySettings(value));
          if(route==='/api/task-status')return json(res,200,{accepted:mailbox.notify(value)});
          if(route==='/api/mail/login')return json(res,200,await mailbox.login(value));
          if(route==='/api/mail/settings')return json(res,200,mailbox.settings(value));
          if(route==='/api/mail/send')return json(res,200,await mailbox.send(value));
          return json(res,200,mailbox.disconnect());
        }
        if(busy) return json(res,409,{error:'A change is already in progress.'});
        if(!['/api/apply','/api/start','/api/stop','/api/quit'].includes(route))return json(res,404,{error:'Not found'});
        busy=true;
        try {
          if(route==='/api/apply') {
            req.setEncoding('utf8');let body='',bodyBytes=0;for await(const chunk of req){bodyBytes+=Buffer.byteLength(chunk,'utf8');if(bodyBytes>512*1024)throw Error('Request too large.');body+=chunk;}
            const next=validate(JSON.parse(body));
            if(next.controlPort!==config.controlPort) throw Error('Control port changes require restarting the launcher.');
            await stop();save(next);config=next;await start();
          } else if(route==='/api/quit'){mailbox.close();await stop();json(res,200,{ok:true});server.close(()=>process.exit(0));return;} else if(route==='/api/start')await start();
          else await stop();
          json(res,200,{ok:true});
        } finally {busy=false;}
      } catch(e) {detail=e.message;json(res,400,{error:e.message});}
    });
    server.on('error',e=>{console.error('Control panel failed: '+e.message);process.exitCode=1;});
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(config.controlPort,'127.0.0.1',resolve);});
    fs.writeFileSync(recordPath,JSON.stringify({url:dashboard,pid:process.pid}),{mode:0o600});
    console.log('Unsaddled DSH 0.1.0\nControl panel: '+dashboard+'\nData: '+home+'\nPress Control-C to stop.');
    for(const sig of ['SIGINT','SIGTERM'])process.once(sig,async()=>{mailbox.close();await stop();server.close(()=>process.exit(0));});
    try {await start();console.log('Chat ready at http://127.0.0.1:'+config.port);}catch(e){state='failed';detail=e.message;console.error(detail);}
    if(!noOpen)openBrowser(dashboard);
  }
}
