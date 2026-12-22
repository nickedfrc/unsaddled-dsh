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
test('Bundled terminal opens and completes a command',{timeout:20000},()=>{
 const modulePath=require.resolve('node-pty');
 const code=`const pty=require(${JSON.stringify(modulePath)});const windows=process.platform==='win32';let output='';const p=pty.spawn(windows?'powershell.exe':'/bin/bash',windows?['-NoProfile','-NonInteractive','-Command','Write-Output UNSADDLED_PTY_OK']:['-c','printf UNSADDLED_PTY_OK'],{name:'xterm',cols:80,rows:24,cwd:process.cwd(),env:process.env});p.onData(data=>output+=data);p.onExit(result=>{process.stdout.write(output);process.exit(result.exitCode===0&&output.includes('UNSADDLED_PTY_OK')?0:1)});`;
 const output=execFileSync(process.execPath,['-e',code],{encoding:'utf8',timeout:15000});assert(output.includes('UNSADDLED_PTY_OK'));
});
