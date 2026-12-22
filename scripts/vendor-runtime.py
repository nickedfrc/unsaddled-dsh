#!/usr/bin/env python3
"""Prepare a pinned local DSH payload with per-package license records."""
from pathlib import Path
import json,struct,shutil,os,stat,re
root=Path(__file__).resolve().parents[1]
resources=Path(os.environ.get('UNSADDLED_DSH_APP','/Applications/DeepSeek Harness.app'))/'Contents/Resources'
vendor=root/'vendor'
if vendor.exists():raise SystemExit('vendor already exists. Inspect it before replacing the pinned runtime.')
vendor.mkdir()
excluded=('dsh/node_modules/@deepseek-ai/libreoffice-kit','dsh/node_modules/@img/sharp-','dsh/node_modules/sharp/','dsh/node_modules/sherpa-onnx-darwin-arm64/','dsh/node_modules/sherpa-onnx-node/','dsh/node_modules/@deepseek-ai/dsh-experimental-speech-to-text-sensevoice/')
with (resources/'app.asar').open('rb') as f:
 header=struct.unpack('<4I',f.read(16));tree=json.loads(f.read(header[3]))
 def extract(v,p):
  if any(p.startswith(x.rstrip('/')) for x in excluded):return
  dest=vendor/p
  if 'files' in v:
   dest.mkdir(parents=True,exist_ok=True)
   for k,child in v['files'].items():extract(child,p+'/'+k)
  elif 'link' in v:
   target=vendor/v['link'];dest.symlink_to(os.path.relpath(target,dest.parent))
  else:
   if v.get('unpacked'):shutil.copy2(resources/'app.asar.unpacked'/p,dest)
   else:
    f.seek(header[1]+8+int(v['offset']));dest.write_bytes(f.read(v['size']))
    if v.get('executable'):dest.chmod(0o755)
 extract(tree['files']['dsh'],'dsh')
support=vendor/'support/primary-runtime/dependencies'
support.mkdir(parents=True)
for name in ['node','pnpm','python']:
 shutil.copytree(resources/'runtime/primary-runtime/dependencies'/name,support/name,symlinks=True)
# The app bundles standard-library Python. Optional scientific/document packages are user-installed.
site=support/'python/lib/python3.12/site-packages'
shutil.rmtree(site)
site.mkdir()
(vendor/'support/bin').mkdir()
(vendor/'support/bin/node').symlink_to('../primary-runtime/dependencies/node/bin/node')
# Convenience path used by the launcher and bundled shell environment.
(vendor/'node').symlink_to('support/primary-runtime/dependencies/node')
(vendor/'python').symlink_to('support/primary-runtime/dependencies/python')
licenses=[]
for package in (vendor/'dsh/node_modules').glob('*/package.json'):
 licenses.append(package)
for package in (vendor/'dsh/node_modules').glob('@*/*/package.json'):
 licenses.append(package)
records=[]
notices=[]
for package in sorted(licenses):
 manifest=json.loads(package.read_text(encoding='utf-8'));name=manifest.get('name',package.parent.name)
 files=[p for p in package.parent.iterdir() if p.is_file() and re.match(r'(?i)^(licen[cs]e|copying|notice|copyright)',p.name)]
 record={'name':name,'version':manifest.get('version'),'license':manifest.get('license'),'repository':manifest.get('repository'),'notice_files':[str(p.relative_to(vendor)) for p in files]}
 records.append(record)
 for p in files:
  try:notices.append('\n\n===== '+name+' '+str(manifest.get('version',''))+' / '+p.name+' =====\n\n'+p.read_text(encoding='utf-8'))
  except UnicodeDecodeError:pass
(vendor/'LICENSES').mkdir()
(vendor/'LICENSES/npm-packages.json').write_text(json.dumps(records,indent=2)+'\n')
(vendor/'LICENSES/npm-notices.txt').write_text('Third-party package notices for the pinned Unsaddled DSH runtime.\n'+''.join(notices))
(vendor/'runtime-lock.json').write_text(json.dumps({'dsh':'0.2.1-rc.5','node':'24.21.0','python':'3.12.14','pnpm':'11.28.5','platform':'darwin','arch':'arm64','officePreview':False,'imageBackend':'native-macos','pythonPackages':'standard-library-only'},indent=2))
print('Pinned runtime extracted. Office engines and libvips were excluded. Native image backend is installed separately.')
print('npm packages',len(records),'notice documents',len(notices))
