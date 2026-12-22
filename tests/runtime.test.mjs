import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {runtime} from '../src/config.mjs';
const require=createRequire(path.join(runtime,'package.json'));
test('Bundled file-search executable runs on this platform',()=>{
 const {rgPath}=require('@vscode/ripgrep');assert(execFileSync(rgPath,['--version'],{encoding:'utf8'}).includes('ripgrep'));
});
test('Bundled terminal opens and completes a command',{timeout:15000},()=>new Promise((resolve,reject)=>{
 const pty=require('node-pty');const windows=process.platform==='win32';const command=windows?'powershell.exe':'/bin/bash';const args=windows?['-NoProfile','-Command','Write-Output UNSADDLED_PTY_OK']:['-c','printf UNSADDLED_PTY_OK'];
 let output='';const p=pty.spawn(command,args,{name:'xterm',cols:80,rows:24,cwd:process.cwd(),env:process.env});p.onData(data=>output+=data);p.onExit(result=>{try{assert.equal(result.exitCode,0);assert(output.includes('UNSADDLED_PTY_OK'),output);resolve()}catch(e){reject(e)}});
}));
