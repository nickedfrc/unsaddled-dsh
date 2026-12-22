from pathlib import Path
import json,urllib.request,urllib.error,tarfile,concurrent.futures,re
base=Path(__file__).resolve().parents[1]/'vendor'
records=json.loads((base/'LICENSES/npm-packages.json').read_text(encoding='utf-8'))
missing=[r for r in records if not r['notice_files']]
def collect(record):
 name=record['name'];version=record['version'];folder=base/'dsh/node_modules'/name
 try:
  data=json.load(urllib.request.urlopen('https://registry.npmjs.org/'+name.replace('/','%2F')+'/'+version,timeout=20))
  with urllib.request.urlopen(data['dist']['tarball'],timeout=30) as stream:
   with tarfile.open(fileobj=stream,mode='r|gz') as archive:
    for member in archive:
     p=member.name.split('/')
     if member.isfile() and len(p)<=3 and re.match(r'(?i)^(licen[cs]e|copying|copyright|notice)',p[-1]):
      content=archive.extractfile(member).read()
      if len(content)<500000:
       target=folder/('UPSTREAM-'+p[-1]);target.write_bytes(content);return name,str(target.relative_to(base)),data['dist']['tarball']
 except Exception as e:return name,None,str(e)
 return name,None,'No license document in the npm tarball'
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
 for name,file,source in pool.map(collect,missing):
  print(name,'OK' if file else source,flush=True)
  for r in records:
   if r['name']==name and file:r['notice_files'].append(file);r['notice_source']=source
# Same-repository notice fallback for distributions that omit their shared license.
for r in records:
 if r['notice_files']:continue
 ref=None
 if r['name'].startswith('@aws-sdk/'):ref=base/'dsh/node_modules/@aws-sdk/client-bedrock-runtime/LICENSE'
 if r['name'].startswith('@deepseek-ai/'):ref=base/'dsh/node_modules/@deepseek-ai/dsh/LICENSE'
 if r['name'].startswith('@koromix/'):ref=base/'dsh/node_modules/koffi/LICENSE.txt'
 if ref and ref.exists():
  target=base/'dsh/node_modules'/r['name']/'UPSTREAM-LICENSE';target.write_bytes(ref.read_bytes());r['notice_files'].append(str(target.relative_to(base)));r['notice_source']='Same repository, shipped shared license'
(base/'LICENSES/npm-packages.json').write_text(json.dumps(records,indent=2)+'\n')
with (base/'LICENSES/npm-notices.txt').open('w') as output:
 for r in records:
  for file in r['notice_files']:
   try:output.write('\n\n===== '+r['name']+' '+r['version']+' / '+file+' =====\n\n'+(base/file).read_text(encoding='utf-8'))
   except UnicodeDecodeError:pass
print('Remaining notices',[(r['name'],r['version']) for r in records if not r['notice_files']])
