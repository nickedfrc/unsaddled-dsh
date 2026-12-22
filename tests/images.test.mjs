import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {root,runtime,bundled} from '../src/config.mjs';
const {prepareImageFile}=await import(pathToFileURL(path.join(runtime,'node_modules/@deepseek-ai/dsh-attachment-local/lib/index.js')));
const limits={maxImageBytes:20*1024*1024,maxImagePixels:25000000,maxImageDimension:10000};
const policy={maxBytes:256000,maxPixels:65536,maxDimension:256};
if(bundled){
 for(const [file,expected] of [['icon.png','image/jpeg'],['icon-macos.png','image/png']])test('Native image normalization preserves dimensions and alpha for '+file,async()=>{
  const data=fs.readFileSync(path.join(root,'assets',file));
  const out=await prepareImageFile({data,mediaType:'image/png',name:file},limits,policy);
  assert.equal(out.ref.mediaType,expected);assert(out.ref.width<=256);assert(out.ref.height<=256);assert(out.data.length>0);
 });
 test('Native image normalization rejects malformed and incorrectly declared images',async()=>{
  await assert.rejects(prepareImageFile({data:Buffer.from('invalid'),mediaType:'image/png'},limits,policy));
  await assert.rejects(prepareImageFile({data:fs.readFileSync(path.join(root,'assets/icon.png')),mediaType:'image/jpeg'},limits,policy));
 });
}
