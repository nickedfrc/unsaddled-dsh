from pathlib import Path
import json,subprocess,os,tempfile,time,urllib.request,sys
root=Path(__file__).resolve().parents[1];meta=json.loads((root/'.build-cache/desktop-package.json').read_text(encoding='utf-8'));data=Path(tempfile.mkdtemp(prefix='unsaddled-desktop-'));screens=root/'.build-cache/desktop-smoke';screens.mkdir(exist_ok=True)
for old in ['desktop.json','desktop.png','reopened.json','reopened.png','reopen-chat']:(screens/old).unlink(missing_ok=True)
env={**os.environ,'UNSADDLED_HOME':str(data),'UNSADDLED_DESKTOP_SMOKE_DIR':str(screens)}
with (data/'desktop.log').open('w',encoding='utf-8') as log:
 command=[os.environ.get('UNSADDLED_DESKTOP_EXECUTABLE',meta['executable'])]
 p=subprocess.Popen(command,env=env,stdout=log,stderr=subprocess.STDOUT)
 try:
  for _ in range(240):
   if p.poll() is not None:raise RuntimeError('Desktop exited early ('+str(p.returncode)+'): '+(data/'desktop.log').read_text(encoding='utf-8'))
   try:
    record=json.loads((data/'control.json').read_text(encoding='utf-8'));base=record['url'];s=json.load(urllib.request.urlopen(base+'api/state'))
    if s['state']=='running' and (screens/'desktop.json').exists():break
   except Exception:pass
   time.sleep(.25)
  else:raise RuntimeError('Desktop startup timed out: '+(data/'desktop.log').read_text(encoding='utf-8'))
  image=json.loads((screens/'desktop.json').read_text(encoding='utf-8'));assert image['windowTitle']=='Unsaddled DSH';assert 'Unsaddled DSH' in image['text'],image;assert image['title'].endswith('Unsaddled DSH'),image
  assert 'Unable to create default workspace' not in image['text'],image
  print('Desktop title and visible branding verified. Browser output saved to desktop-smoke.')
  subprocess.run([sys.executable,str(root/'tests/integration.py')],env=env,check=True)
  (screens/'reopen-chat').write_text('reopen',encoding='utf-8')
  for _ in range(100):
   if (screens/'reopened.json').exists():break
   time.sleep(.1)
  reopened=json.loads((screens/'reopened.json').read_text(encoding='utf-8'))
  assert reopened['title'].endswith('Unsaddled DSH') and 'Unsaddled DSH' in reopened['text'],reopened
  assert 'Unable to create default workspace' not in reopened['text'],reopened
  print('Chat reopened successfully after module restarts.')
  origin=urllib.parse.urlsplit(base);origin=origin.scheme+'://'+origin.netloc
  req=urllib.request.Request(base+'api/quit',data=b'{}',headers={'Content-Type':'application/json','Origin':origin});urllib.request.urlopen(req,timeout=20).read()
  p.wait(timeout=30);assert p.returncode==0,p.returncode
  print('Packaged desktop startup and shutdown passed on',sys.platform)
 finally:
  if p.poll() is None:p.terminate();p.wait(timeout=20)
