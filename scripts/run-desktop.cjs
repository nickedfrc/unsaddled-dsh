const fs=require('node:fs');const path=require('node:path');const {spawn}=require('node:child_process');
const file=path.resolve(__dirname,'../.build-cache/desktop-package.json');
if(!fs.existsSync(file)){console.error('Build the desktop application with node scripts/build-desktop.cjs first.');process.exit(1);}
const {executable}=JSON.parse(fs.readFileSync(file,'utf8'));const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
const child=spawn(executable,[],{stdio:'inherit',env});child.on('error',error=>{console.error(error.message);process.exitCode=1;});child.on('exit',code=>process.exitCode=code||0);
