from pathlib import Path
import json,os,subprocess,tarfile,zipfile,hashlib,shutil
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
if platform=='linux':
 # The Debian installer gives Chromium's sandbox helper the required root owner
 # and setuid mode, without disabling the production renderer sandbox.
 stage=root/'.build-cache/debian';shutil.rmtree(stage,ignore_errors=True)
 application=stage/'opt/unsaddled-dsh';application.parent.mkdir(parents=True)
 shutil.copytree(meta['directory'],application,symlinks=True)
 # Build directories can be private (0700). Installed root-owned code must
 # remain readable and traversable by the desktop user.
 for item in [stage,*stage.rglob('*')]:
  if item.is_symlink():continue
  item.chmod(0o755 if item.is_dir() or item.stat().st_mode&0o111 else 0o644)
 (application/'chrome-sandbox').chmod(0o4755)
 control=stage/'DEBIAN';control.mkdir()
 (control/'control').write_text('Package: unsaddled-dsh\nVersion: 0.1.0\nArchitecture: amd64\nMaintainer: nickedfrc <nickedfrc@users.noreply.github.com>\nSection: utils\nPriority: optional\nDepends: libc6 (>= 2.35), libasound2t64 | libasound2, libatk1.0-0, libatk-bridge2.0-0, libcups2, libdrm2, libgbm1, libgtk-3-0, libnss3, libx11-6, libxcb1, libxcomposite1, libxdamage1, libxext6, libxfixes3, libxkbcommon0, libxrandr2\nDescription: Unsaddled DSH standalone desktop agent workspace\n Bundled Electron, DSH, Node and Python runtimes with optional modules.\n',encoding='utf-8')
 desktop=stage/'usr/share/applications/unsaddled-dsh.desktop';desktop.parent.mkdir(parents=True)
 desktop.write_text('[Desktop Entry]\nType=Application\nName=Unsaddled DSH\nComment=Desktop agent workspace\nExec=/opt/unsaddled-dsh/UnsaddledDSH %U\nIcon=unsaddled-dsh\nTerminal=false\nCategories=Development;Utility;\nStartupWMClass=UnsaddledDSH\n',encoding='utf-8')
 icon=stage/'usr/share/icons/hicolor/512x512/apps/unsaddled-dsh.png';icon.parent.mkdir(parents=True)
 shutil.copyfile(root/'assets/icon.png',icon)
 deb=downloads/'Unsaddled-DSH-v0.1.0-Linux-x64.deb'
 subprocess.run(['dpkg-deb','--root-owner-group','--build',str(stage),str(deb)],check=True)
 deb.with_name(deb.name+'.sha256').write_text(hashlib.sha256(deb.read_bytes()).hexdigest()+'  '+deb.name+'\n',encoding='utf-8')
 print(deb)
