#!/usr/bin/env python3
from pathlib import Path
import sys,os,shutil,subprocess,zipfile,tarfile,hashlib
root=Path(__file__).resolve().parents[1];target=sys.argv[1];dist=root/'dist'/target;dist.mkdir(parents=True,exist_ok=True)
app=dist/'app';app.mkdir(exist_ok=True)
for name in ['bin','src','plugins','assets','native','scripts','tests','docs','vendor','package.json','README.md','LICENSE','THIRD_PARTY_NOTICES.md']:
 source=root/name;dest=app/name
 if source.is_dir():shutil.copytree(source,dest,symlinks=True,dirs_exist_ok=True)
 else:shutil.copy2(source,dest)
# No unused Mach-O image helper is needed in the portable distributions.
for p in [app/'plugins/native-image/image-engine',app/'vendor/dsh/node_modules/unsaddled-native-image/image-engine']:
 p.unlink(missing_ok=True)
exe=dist/('UnsaddledDSH.exe' if target=='windows' else 'UnsaddledDSH')
env={**os.environ,'CGO_ENABLED':'0'}
command=['go','build','-trimpath','-o',str(exe)]
if target=='windows':command+=['-ldflags','-H=windowsgui -s -w']
else:command+=['-ldflags','-s -w']
command+=['.'];subprocess.run(command,cwd=root/'native/launcher',env=env,check=True)
license_dir=app/'vendor/LICENSES';shutil.copy2(Path(subprocess.check_output(['go','env','GOROOT'],text=True).strip())/'LICENSE',license_dir/'go-LICENSE')
output=root/'downloads';output.mkdir(exist_ok=True)
name='Unsaddled-DSH-v0.1.0-'+('Windows-x64.zip' if target=='windows' else 'Linux-x64.tar.gz');archive=output/name
if target=='windows':
 with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
  for p in dist.rglob('*'):
   if p.is_file():z.write(p,Path('Unsaddled DSH')/p.relative_to(dist))
else:
 with tarfile.open(archive,'w:gz',compresslevel=9) as t:t.add(dist,arcname='Unsaddled DSH')
(archive.with_name(name+'.sha256')).write_text(hashlib.sha256(archive.read_bytes()).hexdigest()+'  '+name+'\n')
print(archive)
