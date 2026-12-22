from pathlib import Path
import os,sys,subprocess,time,json,urllib.request,tempfile,socket
root=Path(__file__).resolve().parents[1]
data=Path(tempfile.mkdtemp(prefix='unsaddled-ci-'))
env={**os.environ,'UNSADDLED_HOME':str(data),'UNSADDLED_NO_OPEN':'1','UNSADDLED_DSH_APP':'/nonexistent/dsh'}
node=root/('vendor/node/node.exe' if sys.platform=='win32' else 'vendor/node/bin/node')
config=json.loads(subprocess.check_output([str(node),'--expose-internals',str(root/'src/main.mjs'),'config'],env=env,text=True,encoding='utf-8'))
ports=[socket.socket(),socket.socket()]
for sock in ports:sock.bind(('127.0.0.1',0))
config.update(port=ports[0].getsockname()[1],controlPort=ports[1].getsockname()[1]);(data/'unsaddled.json').write_text(json.dumps(config),encoding='utf-8')
for sock in ports:sock.close()
if len(sys.argv)>1:command=[str(Path(sys.argv[1]).resolve())]
else:
 node=root/('vendor/node/node.exe' if sys.platform=='win32' else 'vendor/node/bin/node')
 command=[str(node),'--expose-internals',str(root/'src/main.mjs'),'--no-open']
with (data/'ci.log').open('w') as log:
 process=subprocess.Popen(command,env=env,stdout=log,stderr=subprocess.STDOUT)
 try:
  for _ in range(160):
   if process.poll() is not None:raise RuntimeError('Launcher exited. '+(data/'ci.log').read_text(encoding='utf-8'))
   record=data/'control.json'
   if record.exists():
    try:
     base=json.loads(record.read_text(encoding='utf-8'))['url'];state=json.load(urllib.request.urlopen(base+'api/state'))
     if state['state']=='running':break
    except Exception:pass
   time.sleep(.25)
  else:raise RuntimeError('Startup timeout. '+(data/'ci.log').read_text(encoding='utf-8'))
  subprocess.run([sys.executable,str(root/'tests/integration.py')],env=env,check=True)
  origin=urllib.parse.urlsplit(base);origin=origin.scheme+'://'+origin.netloc
  req=urllib.request.Request(base+'api/quit',data=b'{}',headers={'Content-Type':'application/json','Origin':origin})
  urllib.request.urlopen(req,timeout=15).read()
  process.wait(timeout=20)
  assert process.returncode==0
  print('Standalone launcher integration passed on',sys.platform)
 finally:
  if process.poll() is None:process.terminate();process.wait(timeout=20)
