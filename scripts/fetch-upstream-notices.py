from pathlib import Path
import json,urllib.request,concurrent.futures,re
base=Path(__file__).resolve().parents[1]/'vendor';records=json.loads((base/'LICENSES/npm-packages.json').read_text(encoding='utf-8'))
def fetch(record):
 repo=record.get('repository');repo=repo.get('url','') if isinstance(repo,dict) else repo or ''
 match=re.search(r'github.com[:/]([^/]+/[^/#]+)',repo)
 if not match:return record['name'],None
 project=match[1].removesuffix('.git');
 for branch in ['main','master']:
  for filename in ['LICENSE','LICENSE.md','LICENSE.txt','COPYING','LICENCE']:
   url=f'https://raw.githubusercontent.com/{project}/{branch}/{filename}'
   try:
    data=urllib.request.urlopen(url,timeout=8).read()
    if len(data)>100 and len(data)<500000:
     p=base/'dsh/node_modules'/record['name']/'UPSTREAM-LICENSE';p.write_bytes(data);return record['name'],(str(p.relative_to(base)),url)
   except Exception:pass
 return record['name'],None
missing=[r for r in records if not r['notice_files']]
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
 for name,value in pool.map(fetch,missing):
  print(name,'OK' if value else 'MISSING',flush=True)
  if value:
   for r in records:
    if r['name']==name:r['notice_files'].append(value[0]);r['notice_source']=value[1]
(base/'LICENSES/npm-packages.json').write_text(json.dumps(records,indent=2)+'\n')
print('Remaining', [r['name'] for r in records if not r['notice_files']])
