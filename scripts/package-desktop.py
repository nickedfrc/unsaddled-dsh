from pathlib import Path
import json,os,subprocess,tarfile,zipfile,hashlib
root=Path(__file__).resolve().parents[1];meta=json.loads((root/'.build-cache/desktop-package.json').read_text(encoding='utf-8'));downloads=root/'downloads';downloads.mkdir(exist_ok=True)
platform=meta['platform'];name='Unsaddled-DSH-v0.1.0-'+('macOS-arm64.zip' if platform=='darwin' else 'Windows-x64.zip' if platform=='win32' else 'Linux-x64.tar.gz');target=downloads/name
if platform=='darwin':subprocess.run(['ditto','-c','-k','--sequesterRsrc','--keepParent',meta['appPath'],str(target)],check=True)
elif platform=='win32':
 directory=Path(meta['directory'])
 with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=7) as archive:
  for p in directory.rglob('*'):
   if p.is_file():archive.write(p,Path('Unsaddled DSH')/p.relative_to(directory))
else:
 with tarfile.open(target,'w:gz',compresslevel=7) as archive:archive.add(meta['directory'],arcname='Unsaddled DSH')
target.with_name(name+'.sha256').write_text(hashlib.sha256(target.read_bytes()).hexdigest()+'  '+name+'\n',encoding='utf-8')
print(target)
