#!/usr/bin/env python3
"""Assemble a Windows/Linux runtime from the pinned core release payload."""
from pathlib import Path
import sys,os,json,urllib.request,tarfile,zipfile,shutil,hashlib,subprocess,re
root=Path(__file__).resolve().parents[1]
target=sys.argv[1]
platform={'windows':'win32','linux':'linux','macos':'darwin'}[target]
arch='arm64' if target=='macos' else 'x64'
vendor=root/'vendor';modules=vendor/'dsh/node_modules';cache=root/'.build-cache/downloads';cache.mkdir(parents=True,exist_ok=True)
def download(url,name):
 dest=cache/name
 if not dest.exists():urllib.request.urlretrieve(url,dest)
 return dest

def untar(file,destination,strip=0):
 destination.mkdir(parents=True,exist_ok=True)
 with tarfile.open(file) as archive:
  for member in archive:
   parts=Path(member.name).parts[strip:]
   if not parts or '..' in parts:continue
   relative=Path(*parts)
   if relative.is_absolute():raise RuntimeError('Absolute archive path rejected')
   member.name=str(relative)
   archive.extract(member,destination,filter='data')

def package(name,version):
 version=version.lstrip('~^')
 meta=json.load(urllib.request.urlopen('https://registry.npmjs.org/'+name.replace('/','%2F')+'/'+version))
 url=meta['dist']['tarball'];file=download(url,name.replace('/','_').replace('@','')+'-'+meta['version']+'.tgz')
 dest=modules/name
 if dest.exists():shutil.rmtree(dest)
 untar(file,dest,1)
 return meta
# Remove native artifacts tied to the source Mac.
for manifest in list(modules.glob('*/package.json'))+list(modules.glob('@*/*/package.json')):
 meta=json.loads(manifest.read_text(encoding='utf-8'));systems=meta.get('os',[])
 if systems and platform not in systems and '!'+platform not in systems:shutil.rmtree(manifest.parent)
# Restore this platform's published native optional packages.
optional={}
for manifest in list(modules.glob('*/package.json'))+list(modules.glob('@*/*/package.json')):
 for name,version in json.loads(manifest.read_text(encoding='utf-8')).get('optionalDependencies',{}).items():
  if '-'+platform+'-'+arch in name:optional[name]=version
for name,version in optional.items():
 try:package(name,version)
 except urllib.error.HTTPError as error:
  if error.code!=404:raise
  print('Optional package not published:',name,version)
# node-pty's archive includes the platform prebuilds and compilation sources.
pty_version=json.loads((modules/'node-pty/package.json').read_text(encoding='utf-8'))['version'];package('node-pty',pty_version)
# Pinned official Node distribution, verified against its upstream checksum manifest.
version='24.21.0';stem=f'node-v{version}-{platform}-{arch}'
if platform=='win32':stem=f'node-v{version}-win-{arch}'
filename=stem+('.zip' if platform=='win32' else '.tar.gz')
url=f'https://nodejs.org/dist/v{version}/'
archive=download(url+filename,filename)
checks=urllib.request.urlopen(url+'SHASUMS256.txt').read().decode();expected=next(line.split()[0] for line in checks.splitlines() if line.split()[-1]==filename)
assert hashlib.sha256(archive.read_bytes()).hexdigest()==expected
node=vendor/'node';node.mkdir(exist_ok=True)
if platform=='win32':
 with zipfile.ZipFile(archive) as z:
  for item in z.infolist():
   parts=Path(item.filename).parts[1:]
   if not parts or '..' in parts:continue
   dest=node/Path(*parts)
   if item.is_dir():dest.mkdir(parents=True,exist_ok=True)
   else:dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(z.read(item))
else:untar(archive,node,1)
# Portable CPython. The standard library is included, optional packages are omitted.
python=vendor/'python';python.mkdir(exist_ok=True)
req=urllib.request.Request('https://api.github.com/repos/astral-sh/python-build-standalone/releases/tags/20261215',headers={'Accept':'application/vnd.github+json'})
if os.environ.get('GH_TOKEN'):req.add_header('Authorization','Bearer '+os.environ['GH_TOKEN'])
release=json.load(urllib.request.urlopen(req))
suffix={'win32':'x86_64-pc-windows-msvc-install_only.tar.gz','linux':'x86_64-unknown-linux-gnu-install_only.tar.gz','darwin':'aarch64-apple-darwin-install_only.tar.gz'}[platform]
asset=next(a for a in release['assets'] if a['name'].startswith('cpython-3.12.16+') and a['name'].endswith(suffix))
file=download(asset['browser_download_url'],asset['name'])
if asset.get('digest'):assert 'sha256:'+hashlib.sha256(file.read_bytes()).hexdigest()==asset['digest']
untar(file,python,1);pyversion='3.12.16'
for site in list(python.glob('lib/python*/site-packages'))+list(python.glob('Lib/site-packages')):
 shutil.rmtree(site);site.mkdir()
shutil.copytree(root/'plugins/native-image',modules/'unsaddled-native-image',dirs_exist_ok=True)
lock=json.loads((vendor/'runtime-lock.json').read_text(encoding='utf-8'));lock.update(platform=platform,arch=arch,python=pyversion,electron='45.8.2',imageBackend='macos-imageio' if platform=='darwin' else 'jimp-png-jpeg-gif');(vendor/'runtime-lock.json').write_text(json.dumps(lock,indent=2)+'\n')
subprocess.run([sys.executable,str(root/'scripts/apply-branding.py')],check=True)
subprocess.run([sys.executable,str(root/'scripts/apply-workspace.py')],check=True)
subprocess.run([sys.executable,str(root/'scripts/apply-model-compat.py')],check=True)
subprocess.run([sys.executable,str(root/'scripts/apply-composer-slot.py')],check=True)
print('Prepared',target,arch,'Node',version,'Python',pyversion)
