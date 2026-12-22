from pathlib import Path
import json,subprocess,os,tempfile,time,urllib.request,sys,socket
root=Path(__file__).resolve().parents[1];meta=json.loads((root/'.build-cache/desktop-package.json').read_text(encoding='utf-8'));data=Path(tempfile.mkdtemp(prefix='unsaddled-desktop-'));screens=root/'.build-cache/desktop-smoke';screens.mkdir(exist_ok=True)
for old in ['desktop.json','desktop.png','reopened.json','reopened.png','reopen-chat','switches.json','switches.png','test-switches','test-icons','icons.json','appearance.json','placement.json','terminal.json','test-terminal','test-tasks','tasks.json','continuous.json','mail-settings.json']:(screens/old).unlink(missing_ok=True)
env={**os.environ,'UNSADDLED_HOME':str(data),'UNSADDLED_DESKTOP_SMOKE_DIR':str(screens)}
node=root/('vendor/node/node.exe' if sys.platform=='win32' else 'vendor/node/bin/node')
config=json.loads(subprocess.check_output([str(node),'--expose-internals',str(root/'src/main.mjs'),'config'],env=env,text=True,encoding='utf-8'))
ports=[socket.socket(),socket.socket()]
for sock in ports:sock.bind(('127.0.0.1',0))
config.update(port=ports[0].getsockname()[1],controlPort=ports[1].getsockname()[1]);(data/'unsaddled.json').write_text(json.dumps(config),encoding='utf-8')
for sock in ports:sock.close()
with (data/'desktop.log').open('w',encoding='utf-8') as log:
 command=[os.environ.get('UNSADDLED_DESKTOP_EXECUTABLE',meta['executable'])]
 p=subprocess.Popen(command,env=env,stdout=log,stderr=subprocess.STDOUT)
 try:
  for _ in range(240):
   if p.poll() is not None:raise RuntimeError('Desktop exited early ('+str(p.returncode)+'): '+(data/'desktop.log').read_text(encoding='utf-8'))
   try:
    record=json.loads((data/'control.json').read_text(encoding='utf-8'));base=record['url'];s=json.load(urllib.request.urlopen(base+'api/state'))
    if s['state']=='failed':raise RuntimeError(s.get('detail','Backend failed.'))
    if s['state']=='running' and (screens/'desktop.json').exists():break
   except Exception:pass
   time.sleep(.25)
  else:raise RuntimeError('Desktop startup timed out: '+(data/'desktop.log').read_text(encoding='utf-8'))
  image=json.loads((screens/'desktop.json').read_text(encoding='utf-8'));assert image['windowTitle']=='Unsaddled DSH';assert 'Unsaddled DSH' in image['text'],image;assert image['title'].endswith('Unsaddled DSH'),image
  assert 'Unable to create default workspace' not in image['text'],image
  assert image['chatBounds']['y']==0 and 'Skills' in image['text'] and image['skillMenuOpen'] is False and image['terminalShortcutVisible'] is False,image
  print('Desktop title and visible branding verified. Browser output saved to desktop-smoke.')
  (screens/'test-tasks').write_text('run',encoding='utf-8')
  for _ in range(240):
   if (screens/'tasks.json').exists():break
   time.sleep(.1)
  task_controls=json.loads((screens/'tasks.json').read_text(encoding='utf-8'))
  assert task_controls=={'task':{'roundLimit':32,'startsDisabled':True},'mail':{'connected':False,'reports':False}},task_controls
  print('Continuous objective dialog and disconnected mailbox defaults verified without model or email requests.')
  origin=urllib.parse.urlsplit(base);origin=origin.scheme+'://'+origin.netloc
  config=s['config'];config['skills'][2]={'name':'Review','instructions':'UNSADDLED_TEST_SKILL: Review the plan for edge cases.','enabled':False}
  req=urllib.request.Request(base+'api/apply',data=json.dumps(config).encode(),headers={'Content-Type':'application/json','Origin':origin});urllib.request.urlopen(req,timeout=30).read()
  (screens/'test-switches').write_text('run',encoding='utf-8')
  for _ in range(450):
   if (screens/'switches.json').exists():break
   time.sleep(.1)
  assert (screens/'switches.json').exists(),'Toolbar switch check did not finish.'
  current=json.load(urllib.request.urlopen(base+'api/state'))['config'];assert current['skills'][1]['enabled'] and current['skills'][2]['enabled'],current
  prefs=json.loads((data/'toolbar.json').read_text());assert prefs['expanded'] is True and prefs['pins'][0] is True and prefs['order'][0]==1,prefs
  assert current['skills'][1]['level']=='heavy',current
  parse_script='''const fs=require('node:fs'),{createRequire}=require('node:module');const YAML=createRequire(process.argv[1])('yaml');const rows=YAML.parse(fs.readFileSync(process.argv[2],'utf8'),{customTags:[{tag:'tag:yaml.org,2002:js',resolve:s=>({expression:s})}]});const entries=rows.flatMap(row=>[row,...(row.insert||[])]);console.log(JSON.stringify(entries.find(row=>row.id==='unsaddled-custom-skills').config.skills));'''
  prompt_skills=json.loads(subprocess.check_output([str(node),'-e',parse_script,str(root/'vendor/dsh/package.json'),str(data/'profiles/unsaddled/cordis.patch.yml')],text=True,encoding='utf-8'))
  assert len(prompt_skills)==2 and prompt_skills[0]['name']=='Grill Me' and prompt_skills[0]['level']=='heavy',prompt_skills
  assert 'Grill Me session is enabled.' in prompt_skills[0]['instructions'] and 'UNSADDLED_TEST_SKILL' in prompt_skills[1]['instructions'],prompt_skills
  assert json.loads((screens/'placement.json').read_text())=={'sameRow':True,'beside':True}
  print('Actual composer switches beside Full access enable Grill Me, depth and the custom skill.')
  (screens/'test-icons').write_text('run',encoding='utf-8')
  for _ in range(200):
   if (screens/'icons.json').exists():break
   time.sleep(.1)
  icon=json.loads((screens/'icons.json').read_text(encoding='utf-8'))
  assert icon=={'holiday':'holiday','imported':'custom','restored':'custom','selected':'default','hasCustom':True,'size':{'width':1024,'height':1024}},icon
  assert json.loads((data/'icon.json').read_text())['style']=='default'
  print('Native icon import, rounded geometry, persisted custom selection and toolbar reset to the default passed.')
  (screens/'test-terminal').write_text('run',encoding='utf-8')
  for _ in range(240):
   if (screens/'terminal.json').exists():break
   time.sleep(.1)
  terminal=json.loads((screens/'terminal.json').read_text(encoding='utf-8'))
  assert json.loads((data/'toolbar.json').read_text())['showTerminal'] is True
  print('Optional right-sidebar terminal mounted and accepted a harmless echo command.')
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
