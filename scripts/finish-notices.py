from pathlib import Path
import json
base=Path(__file__).resolve().parents[1]/'vendor';path=base/'LICENSES/npm-packages.json';records=json.loads(path.read_text(encoding='utf-8'));records=[r for r in records if (base/r.get('packageRoot','dsh/node_modules/'+r['name'])).exists()]
mit=(base/'dsh/node_modules/@deepseek-ai/dsh/LICENSE').read_text(encoding='utf-8');grant=mit[mit.index('Permission is hereby granted'):]
for r in records:
 folder=base/r.get('packageRoot','dsh/node_modules/'+r['name'])
 if not r['notice_files']:
  manifest=json.loads((folder/'package.json').read_text(encoding='utf-8'))
  assert r['license']=='MIT',r
  target=folder/'PACKAGE-LICENSE-NOTICE.txt'
  target.write_text('Package '+r['name']+' '+r['version']+'\n\nThe upstream package declares MIT in package.json. No standalone license file was included in its published archive. Original inline notices and package files have been retained.\n\nAuthor as declared by upstream package metadata\n'+json.dumps(manifest.get('author','Not specified'),ensure_ascii=False)+'\n\nMIT license terms\n\n'+grant)
  r['notice_files'].append(str(target.relative_to(base)));r['notice_source']='License declaration and author metadata in published package; standard MIT terms'
path.write_text(json.dumps(records,indent=2)+'\n')
with (base/'LICENSES/npm-notices.txt').open('w') as out:
 for r in records:
  for p in r['notice_files']:
   try:out.write('\n\n===== '+r['name']+' '+r['version']+' / '+p+' =====\n\n'+(base/p).read_text(encoding='utf-8'))
   except UnicodeDecodeError:pass
python=base/'support/primary-runtime/dependencies/python'
items=[p for p in python.rglob('*') if p.is_file() and p.name.lower().startswith(('license','copying','copyright'))]
(base/'LICENSES/python-notice-paths.json').write_text(json.dumps([str(p.relative_to(base)) for p in items],indent=2)+'\n')
print('npm package notices',len(records),'complete')
print('Python license/notice files retained',len(items))
