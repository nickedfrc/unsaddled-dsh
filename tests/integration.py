import json,urllib.request,http.cookiejar,html,re,os,subprocess,sys
from pathlib import Path
data=Path(os.environ.get('UNSADDLED_HOME',Path(__file__).resolve().parents[1]/'data'))
base=json.loads((data/'control.json').read_text(encoding='utf-8'))['url'].rstrip('/')
control_origin=urllib.parse.urlsplit(base)
control_origin=control_origin.scheme+'://'+control_origin.netloc
def call(route,body=None,origin=control_origin):
 data=None if body is None else json.dumps(body,ensure_ascii=False).encode()
 req=urllib.request.Request(base+'/api/'+route,data=data,headers={'Content-Type':'application/json','Origin':origin})
 with urllib.request.urlopen(req,timeout=45) as r:return json.load(r)
s=call('state');original=s['config']
mail=call('mail');assert mail['connected'] is False and mail['reports'] is False and 'password' not in json.dumps(mail)
assert mail['replies']['enabled'] is False
assert call('task-control',{'id':'synthetic-approval','action':'approval','toolName':'example','reason':'Synthetic approval','rounds':0})['command']=='unavailable'
assert call('task-status',{'id':'synthetic-event','kind':'complete','rounds':1})['accepted'] is False
try:call('mail/settings',{'to':['reader@example.com'],'reports':True},'https://example.com');raise AssertionError('Foreign origin mailbox mutation allowed')
except urllib.error.HTTPError as e:assert e.code==403
print('PASS mailbox defaults, credential-free state and foreign-origin protection')
assert urllib.request.urlopen(base+'/icon.png').status==200
try:
 # Exercise a real upstream settings row across managed service restarts.
 assert call('stop',{})['ok']
 profile=data/'profiles/unsaddled/cordis.patch.yml'
 with profile.open('a',encoding='utf-8') as stream:stream.write('\n- '+json.dumps({'id':'ui-settings-general','config':{'welcomeNoticeVersion':'2026-09-28.1','terminalFontSize':17}})+'\n')
 large=json.loads(json.dumps(original));instructions=('检查边界与恢复。'*2000)[:12000]
 for index,skill in enumerate(large['skills']):skill.update(name='Unicode '+str(index+1),instructions=instructions,enabled=True,level='medium')
 assert call('apply',large)['ok'];large_state=call('state');assert large_state['config']==large and large_state['active']==large
 print('PASS five full-length Unicode skills roundtrip without truncation')
 try:call('stop',{},'https://example.com');raise AssertionError('Foreign origin allowed')
 except urllib.error.HTTPError as e:assert e.code==403
 changed=json.loads(json.dumps(original));changed['modules'].update(permissions=True,planning=True,repeatReminder=True,instructions=False,harnessContext=True)
 assert call('apply',changed)['ok'];s=call('state');assert s['state']=='running' and s['active']==changed
 print('PASS module apply, server restart and active state')
finally:
 assert call('apply',original)['ok']
s=call('state');assert s['state']=='running' and s['active']==original
root=Path(__file__).resolve().parents[1];node=root/('vendor/node/node.exe' if sys.platform=='win32' else 'vendor/node/bin/node')
script="const fs=require('node:fs'),{createRequire}=require('node:module');const YAML=createRequire(process.argv[1])('yaml');const rows=YAML.parse(fs.readFileSync(process.argv[2],'utf8'),{customTags:[{tag:'tag:yaml.org,2002:js',resolve:s=>s}]});console.log(JSON.stringify(rows.filter(r=>r.id==='ui-settings-general').at(-1).config));"
ui_settings=json.loads(subprocess.check_output([str(node),'-e',script,str(root/'vendor/dsh/package.json'),str(profile)],text=True,encoding='utf-8'))
assert ui_settings['terminalFontSize']==17 and ui_settings['welcomeNoticeVersion']=='2026-09-28.1',ui_settings
assert (data/'profiles/unsaddled/cordis.before-settings-preservation.yml').exists()
print('PASS upstream settings survive skill/module changes and default restoration')
jar=http.cookiejar.CookieJar();o=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar));r=o.open(s['chatUrl']);b=r.read().decode();assert r.status==200 and 'unsaddled-brand' in b
chat_origin='http://127.0.0.1:'+str(s['config']['port'])+'/'
srcs=re.findall(r'<script[^>]*src="([^"]+)"',b)+re.findall(r'<link[^>]*as="script"[^>]*href="([^"]+)"',b)
for src in srcs:
 url=urllib.parse.urljoin(chat_origin,html.unescape(src));res=o.open(url);assert res.status==200;res.read()
brandurl=next(src for src in srcs if 'unsaddled-brand' in src);res=o.open(urllib.parse.urljoin(chat_origin,html.unescape(brandurl)));assert 'Unsaddled' in res.read().decode()
print('PASS authenticated chat, brand bundle and',len(srcs),'boot script bundles')
print('PASS foreign-origin mutation blocked and original defaults restored')
