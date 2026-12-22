import path from 'node:path';
import {createRequire} from 'node:module';

// DSH Settings writes volatile plugin settings into this same Cordis patch.
// Replace the entries owned by Unsaddled, retaining the user's other entries
// as YAML nodes so secrets, quoted strings and expression tags stay intact.
export function preserveProfileSettings(managed,previous,runtime){
 if(!previous)return {text:managed,preserved:0};
 const YAML=createRequire(path.join(runtime,'package.json'))('yaml');
 const options={customTags:[{tag:'tag:yaml.org,2002:js',resolve:value=>value}]};
 const next=YAML.parseDocument(managed,options),old=YAML.parseDocument(previous,options);
 if(next.errors.length||old.errors.length||!YAML.isSeq(next.contents)||!YAML.isSeq(old.contents))throw Error('Cannot preserve DSH settings: the profile patch must be a valid YAML sequence.');
 const owned=new Set();
 for(const row of next.contents.items){
  const id=row.get('id');if(typeof id==='string')owned.add(id);
  const inserted=row.get('insert',true);if(YAML.isSeq(inserted))for(const item of inserted.items){const key=item.get('id');if(typeof key==='string')owned.add(key);}
 }
 const retained=[];
 for(const row of old.contents.items){
  if(!YAML.isMap(row))throw Error('Cannot preserve DSH settings: invalid profile entry.');
  if(owned.has(row.get('id')))continue;
  const copy=row.clone(),inserted=copy.get('insert',true);
  if(YAML.isSeq(inserted)){
   inserted.items=inserted.items.filter(item=>!YAML.isMap(item)||!owned.has(item.get('id')));
   if(!inserted.items.length){copy.delete('insert');if(!copy.items.length)continue;}
  }
  retained.push(copy);
 }
 if(!retained.length)return {text:managed,preserved:0};
 old.contents=next.contents;
 old.contents.items.push(...retained);
 return {text:old.toString(),preserved:retained.length};
}
