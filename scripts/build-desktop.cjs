const fs=require('node:fs/promises');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
(async()=>{
 const module=await import('@electron/packager');const packager=module.packager||module.default;
 const root=path.resolve(__dirname,'..');const staging=path.join(root,'.build-cache/desktop-app');
 await fs.rm(staging,{recursive:true,force:true});await fs.mkdir(staging,{recursive:true});
 for(const name of ['src','plugins','assets','docs','vendor','package.json','README.md','LICENSE','THIRD_PARTY_NOTICES.md'])await fs.cp(path.join(root,name),path.join(staging,name),{recursive:true,dereference:false,verbatimSymlinks:true});
 const paths=await packager({dir:staging,name:'Unsaddled DSH',executableName:'UnsaddledDSH',appBundleId:'io.github.nickedfrc.unsaddled-dsh',appVersion:'0.1.0',appCopyright:'Copyright (c) 2026 nickedfrc. Third-party notices included.',platform:process.platform,arch:process.arch,electronVersion:'45.8.2',electronZipDir:process.env.UNSADDLED_ELECTRON_ZIP_DIR||undefined,out:process.env.UNSADDLED_DESKTOP_OUTPUT_DIR||path.join(root,'dist/desktop'),icon:path.join(root,'assets',process.platform==='darwin'?'Unsaddled.icns':process.platform==='win32'?'Unsaddled.ico':'icon.png'),overwrite:true,prune:false,asar:false,derefSymlinks:false,download:{cacheRoot:path.join(root,'.build-cache/electron-cache')},extendInfo:{LSMinimumSystemVersion:'14.0',NSHumanReadableCopyright:'Copyright (c) 2026 nickedfrc. Third-party notices included.'}});
 const directory=paths[0];const appPath=process.platform==='darwin'?path.join(directory,'Unsaddled DSH.app'):directory;
 const appRoot=process.platform==='darwin'?path.join(appPath,'Contents/Resources/app'):path.join(directory,'resources/app');
 const notices=path.join(appRoot,'vendor/LICENSES/electron');await fs.mkdir(notices,{recursive:true});
 for(const name of ['LICENSE','LICENSES.chromium.html','version'])try{await fs.copyFile(path.join(directory,name),path.join(notices,name));}catch{}
 await fs.writeFile(path.join(notices,'SOURCES.txt'),'Electron 45.8.2\nhttps://github.com/electron/electron/releases/tag/v45.8.2\nhttps://github.com/electron/electron/blob/v45.8.2/DEPS\nElectron and Chromium retain their original notices. System libraries remain supplied by the operating system.\n');
 if(process.platform==='darwin')execFileSync('/usr/bin/codesign',['--force','--deep','--preserve-metadata=entitlements','--sign','-',appPath],{stdio:'inherit'});
 const executable=process.platform==='darwin'?path.join(appPath,'Contents/MacOS/UnsaddledDSH'):path.join(directory,process.platform==='win32'?'UnsaddledDSH.exe':'UnsaddledDSH');
 const metadata={directory,appPath,appRoot,executable,platform:process.platform,arch:process.arch};await fs.writeFile(path.join(root,'.build-cache/desktop-package.json'),JSON.stringify(metadata,null,2));console.log(JSON.stringify(metadata));
})().catch(error=>{console.error(error);process.exitCode=1});
