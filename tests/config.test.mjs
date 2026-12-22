import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {preserveProfileSettings} from '../src/profile-settings.mjs';
import {defaults,definitions,buildPatch,validate,root,runtime,home} from '../src/config.mjs';
const require=createRequire(path.join(runtime,'package.json'));
const YAML=require('yaml');
const text=fs.readFileSync(path.join(runtime,'node_modules/@deepseek-ai/dsh-web-app/presets/standard.patch.yml'),'utf8');
const parse=s=>YAML.parse(s,{customTags:[{tag:'tag:yaml.org,2002:js',resolve:s=>({expression:s})}]});
test('All optional module combinations produce complete, valid plugin configurations',()=>{
  for(let mask=0;mask<2**definitions.length;mask++){
    const c=defaults();definitions.forEach((m,i)=>c.modules[m.id]=Boolean(mask&(1<<i)));
    const rows=parse(buildPatch(c,text));const byId=id=>rows.find(r=>r.id===id);
    const plugins=byId('preset-standard').config.plugins;
    assert.equal(plugins[0].config.prefix,c.persona);
    assert.equal(plugins.some(p=>p.id==='planning'),c.modules.planning);
    assert.equal(plugins.find(p=>p.id==='agent-instructions').disabled??false,!c.modules.instructions);
    assert.equal(byId('sandbox-policy').config.mode,c.modules.permissions?'workspace-write':'danger-full-access');
    assert.equal(byId('approval').config.policy,c.modules.permissions?'ask':'never');
    assert.equal(byId('repeat-tool-reminder').disabled,!c.modules.repeatReminder);
    assert.equal(byId('session-telemetry-otel').disabled,!c.modules.telemetry);
    assert.equal(byId('harness-dev-context').disabled,!c.modules.harnessContext);
    assert.equal(byId('locale').config.preference,'en');
    assert.equal(rows.flatMap(r=>r.insert||[]).find(r=>r.id==='unsaddled-minimal-guidance').disabled,c.modules.dshGuidance);
    for(const id of ['tool-fs','tool-bash','compaction','delegation','tool-web'])assert(plugins.some(p=>p.id===id));
    assert.deepEqual(plugins.find(p=>p.id==='tool-bash').disabled,{expression:"process.platform === 'win32'"});
    for(const id of ['ptc','minimal','cordis'])assert.equal(byId('preset-'+id).disabled,true);
  }
});
test('Custom persona roundtrips quotes, YAML tags and newlines as data',()=>{
  const c=defaults();c.persona='English "quoted"\n!!js process.exit()\n- id: injected';
  const rows=parse(buildPatch(c,text));assert.equal(rows.find(r=>r.id==='preset-standard').config.plugins[0].config.prefix,c.persona);
});
test('Five custom skill slots include only enabled instructions and remain literal YAML data',()=>{
 const c=defaults();c.skills[0]={name:'Review',instructions:'Check edge cases.\n!!js process.exit()\n{{literal_template}}',enabled:true};c.skills[1]={name:'Disabled',instructions:'DO_NOT_INCLUDE_THIS_SKILL',enabled:false};
 const rows=parse(buildPatch(c,text));const configured=rows.flatMap(r=>r.insert||[]).find(r=>r.id==='unsaddled-custom-skills').config.skills;
 assert.deepEqual(configured,[{name:c.skills[0].name,instructions:c.skills[0].instructions,level:'medium'}]);assert(!JSON.stringify(rows).includes(c.skills[1].instructions));
 for(const skills of [[],Array(6).fill(c.skills[0]),[{name:'',instructions:'',enabled:true},...c.skills.slice(1)]])assert.throws(()=>validate({...c,skills}));
});
test('Existing settings migrate to the two built-in skill slots without overwriting edited skills',()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'unsaddled-migration-'));
 try{
  const old={...defaults(),workspace:data,skills:Array.from({length:5},()=>({name:'',instructions:'',enabled:false}))};delete old.skillLayoutVersion;old.modules.grillMe=true;
  const before=JSON.stringify(old);fs.writeFileSync(path.join(data,'unsaddled.json'),before);
  const run=()=>{const result=spawnSync(process.execPath,['--expose-internals',path.join(root,'src/main.mjs'),'config'],{encoding:'utf8',env:{...process.env,UNSADDLED_HOME:data}});assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);};
  const migrated=run();assert.equal(migrated.skills[0].name,'Skill Builder');assert.equal(migrated.skills[1].name,'Grill Me');assert.equal(migrated.skills[1].enabled,true);assert(!('grillMe' in migrated.modules));assert.equal(fs.readFileSync(path.join(data,'unsaddled.pre-skill-layout.json'),'utf8'),before);
  migrated.skills[0]={name:'My own skill',instructions:'Keep this text.',enabled:false,level:'heavy'};fs.writeFileSync(path.join(data,'unsaddled.json'),JSON.stringify(migrated));assert.deepEqual(run().skills[0],migrated.skills[0]);
 }finally{fs.rmSync(data,{recursive:true,force:true});}
});
test('Configuration rejects invalid workspaces, ports and unknown modules',()=>{
  for(const change of [{workspace:'/nonexistent-unsaddled-test'},{port:0},{port:3181},{persona:42},{modules:{unknown:true}}])assert.throws(()=>validate({...defaults(),...change}));
  assert(!home.includes('/.dsh'));
});
test('English brand registers both sidebar slots and sets the page title',()=>{
  const registrations=[];const document={title:''};const slots={inject:(_n,f)=>{const result=f();if(result?.next)for(const _ of result){};},register:(s,f)=>registrations.push([s.name,f()])};
  const window={__ModuleLoader__:{load:entry=>entry.factory(name=>{assert.equal(name,'react/jsx-runtime');return {jsx:(tag,props)=>({tag,props})};}).apply({slots})}};
  vm.runInNewContext(fs.readFileSync(path.join(root,'plugins/brand/client.js'),'utf8'),{window,document});
  assert.equal(document.title,'Unsaddled DSH');assert.equal(registrations.length,3);assert.equal(registrations[1][1].props.children,'Unsaddled DSH');
});

test('Public CLI help can run without configuration state',()=>{
  const r=spawnSync(process.execPath,['--expose-internals',path.join(root,'src/main.mjs'),'help'],{encoding:'utf8',env:process.env});
  assert.equal(r.status,0,r.stderr);assert(r.stdout.includes('Unsaddled DSH 0.1.0'));assert(r.stdout.includes('unsaddled test'));
});

test('Skill changes preserve DSH model settings, welcome acknowledgement and tagged custom entries',()=>{
 const c=defaults(),initial=buildPatch(c,text);
 const userRows='\n- id: ui-settings-general\n  config:\n    welcomeNoticeVersion: "2026-09-28.1"\n    terminalFontSize: 15\n- id: provider-example\n  config:\n    apiKey: "EXAMPLE_TEST_SECRET"\n    baseURL: "https://example.invalid/v1"\n- insert:\n    - id: user-custom-plugin\n      name: user-custom-plugin\n      disabled: !!js "process.platform === \'win32\'"\n';
 c.skills[1].enabled=true;c.skills[1].level='heavy';
 const result=preserveProfileSettings(buildPatch(c,text),initial+userRows,runtime);
 const rows=parse(result.text),settings=rows.find(r=>r.id==='ui-settings-general');
 assert.equal(settings.config.welcomeNoticeVersion,'2026-09-28.1');assert.equal(settings.config.terminalFontSize,15);
 assert.equal(rows.find(r=>r.id==='provider-example').config.apiKey,'EXAMPLE_TEST_SECRET');
 const inserted=rows.flatMap(r=>r.insert||[]);assert.equal(inserted.filter(r=>r.id==='unsaddled-custom-skills').length,1);assert.equal(inserted.find(r=>r.id==='unsaddled-custom-skills').config.skills[0].level,'heavy');
 assert.deepEqual(inserted.find(r=>r.id==='user-custom-plugin').disabled,{expression:"process.platform === 'win32'"});
 const reset=preserveProfileSettings(initial,result.text,runtime),again=parse(reset.text);
 assert.equal(again.find(r=>r.id==='provider-example').config.apiKey,'EXAMPLE_TEST_SECRET');
 assert.deepEqual(again.flatMap(r=>r.insert||[]).find(r=>r.id==='unsaddled-custom-skills').config.skills,[]);
 assert.throws(()=>preserveProfileSettings(initial,'- broken: [',runtime));
});
