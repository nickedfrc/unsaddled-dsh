import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {preserveProfileSettings} from './profile-settings.mjs';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const app = process.env.UNSADDLED_DSH_APP || process.env.UNSADDLED_APP || '/Applications/DeepSeek Harness.app';
export const bundled = fs.existsSync(path.join(root,'vendor/dsh/package.json'));
export const runtime = bundled ? path.join(root,'vendor/dsh') : path.join(app, 'Contents/Resources/app.asar/dsh');
export const support = bundled ? path.join(root,'vendor/support') : path.join(app,'Contents/Resources/runtime');
export const home = path.resolve(process.env.UNSADDLED_HOME || path.join(root, 'data'));
export const definitions = [
  {id:'dshGuidance', name:'DSH default guidance', description:'Include system-prompt guidance contributed by DSH tools and the Harness identity. Off keeps your persona, enabled skills, goal-tool policy and explicit plan-mode guidance; tool schemas and runtime facts remain.', enabled:false},
  {id:'permissions', name:'Permission boundaries', description:'Use workspace-only writes and ask when additional access is needed. Off uses DSH Full access with approvals disabled.', enabled:false},
  {id:'planning', name:'Plan mode', description:'Load the DSH planning workflow and its approval tools.', enabled:false},
  {id:'repeatReminder', name:'Repeated tool reminders', description:'Show an advisory reminder for identical repeated tool calls.', enabled:false},
  {id:'instructions', name:'Workspace instructions', description:'Read AGENTS.md and CLAUDE.md from the workspace.', enabled:true},
  {id:'harnessContext', name:'Harness development context', description:'Include DSH development guidance in model context.', enabled:false},
  {id:'telemetry', name:'Session telemetry', description:'Enable the upstream feedback-only session telemetry exporter.', enabled:false}
];
export function defaults() {
  return {version:1, workspace:path.join(home,'workspace'), port:3180, controlPort:3181,
    persona:'You are Unsaddled DSH, a coding assistant powered by {{model}}. Help the user complete their task. Respond in English unless the user requests another language.',
    skillLayoutVersion:2,modules:Object.fromEntries(definitions.map(m=>[m.id,m.enabled])),skills:[
      {name:'Skill Builder',instructions:fs.readFileSync(path.join(root,'plugins/skill-builder/PROMPT.md'),'utf8'),enabled:false,level:'medium'},
      {name:'Grill Me',instructions:fs.readFileSync(path.join(root,'plugins/grill-me/PROMPT.md'),'utf8'),enabled:false,level:'medium'},
      ...Array.from({length:3},()=>({name:'',instructions:'',enabled:false,level:'medium'}))]};
}
export function validate(c) {
  if (!c || typeof c !== 'object' || c.version !== 1) throw Error('Unsupported configuration version.');
  if (!path.isAbsolute(c.workspace) || !fs.statSync(c.workspace).isDirectory()) throw Error('Workspace must be an existing absolute directory.');
  for (const p of [c.port,c.controlPort]) if(!Number.isInteger(p)||p<1024||p>65535) throw Error('Ports must be integers from 1024 to 65535.');
  if (c.port===c.controlPort) throw Error('Chat and control ports must be different.');
  if(typeof c.persona!=='string'||c.persona.length>12000) throw Error('Persona must contain at most 12,000 characters.');
  if(!c.modules || definitions.some(m=>typeof c.modules[m.id]!=='boolean') || Object.keys(c.modules).some(k=>!definitions.some(m=>m.id===k))) throw Error('Invalid module selections.');
  if(!Array.isArray(c.skills)||c.skills.length!==5||c.skills.some(s=>!s||typeof s.name!=='string'||s.name.length>60||typeof s.instructions!=='string'||s.instructions.length>12000||typeof s.enabled!=='boolean'||(s.enabled&&!s.instructions.trim())))throw Error('Use five skill slots with names up to 60 characters and instructions up to 12,000 characters. Enabled skills require instructions.');
  if(c.skills.some(s=>s.level!==undefined&&!['light','medium','heavy'].includes(s.level)))throw Error('Skill depth must be light, medium or heavy.');
  return c;
}
export function atomic(file,data) {
  fs.mkdirSync(path.dirname(file),{recursive:true, mode:0o700});
  fs.writeFileSync(file+'.tmp',data,{mode:0o600});fs.renameSync(file+'.tmp',file);
}
export function load() {
  fs.mkdirSync(home,{recursive:true,mode:0o700});
  fs.mkdirSync(path.join(home,'workspace'),{recursive:true});
  const p=path.join(home,'unsaddled.json');
  if(!fs.existsSync(p)) atomic(p,JSON.stringify(defaults(),null,2)+'\n');
  const previous=fs.readFileSync(p,'utf8');const c=JSON.parse(previous);
  if(c.skills===undefined){c.skills=defaults().skills;atomic(p,JSON.stringify(c,null,2)+'\n');}
  if(c.skillLayoutVersion!==2){
    atomic(path.join(home,'unsaddled.pre-skill-layout.json'),previous);
    const builtins=defaults().skills;for(let i=0;i<2;i++)if(!c.skills[i].name.trim()&&!c.skills[i].instructions.trim())c.skills[i]=builtins[i];
    if(c.modules?.grillMe){const target=c.skills.find(s=>s.name==='Grill Me');if(target)target.enabled=true;}
    if(c.modules)delete c.modules.grillMe;c.skillLayoutVersion=2;atomic(p,JSON.stringify(c,null,2)+'\n');
  }
  if(c.skills.some(s=>s.level===undefined)){for(const skill of c.skills)skill.level??='medium';atomic(p,JSON.stringify(c,null,2)+'\n');}
  if(c.modules && typeof c.modules==='object'){const merged={...defaults().modules,...c.modules};if(JSON.stringify(merged)!==JSON.stringify(c.modules)){c.modules=merged;atomic(p,JSON.stringify(c,null,2)+'\n');}}
  return validate(c);
}
export function save(c) {validate(c);atomic(path.join(home,'unsaddled.json'),JSON.stringify(c,null,2)+'\n');}
export function buildPatch(c, standardText) {
  const persona=c.persona;
  const start=standardText.indexOf('      config:\n');
  if(start<0) throw Error('This DSH runtime has an unsupported standard preset.');
  let preset='- id: preset-standard\n'+standardText.slice(start).split('\n').map(l=>l.startsWith('    ')?l.slice(4):l).join('\n');
  preset=preset.replace(/prefix: You are a coding agent[^\n]*/, 'prefix: '+JSON.stringify(persona));
  if(!c.modules.planning) preset=preset.replace(/      - id: planning\n[\s\S]*?(?=      - id: compaction\n)/,'');
  if(!c.modules.instructions) preset=preset.replace('      - id: agent-instructions\n','      - id: agent-instructions\n        disabled: true\n');
  const mode=c.modules.permissions?'workspace-write':'danger-full-access';
  const approval=c.modules.permissions?'ask':'never';
  const rows=[
    {id:'system-prompt',config:{personaPrefix:persona}},
    {id:'locale',config:{preference:'en'}},
    {id:'ui-settings-account',config:{version:1,step:'done',completion:'skipped',purpose:null,process:'standard',usage:'compact',developerTools:false,contactFormUrl:'https://github.com/nickedfrc/unsaddled-dsh/issues/new?template=feedback.yml',contactSource:''}},
    {id:'sandbox-policy',config:{mode,workspaceRoot:c.workspace}},
    {id:'approval',config:{policy:approval}},
    {id:'repeat-tool-reminder',disabled:!c.modules.repeatReminder},
    {id:'harness-dev-context',disabled:!c.modules.harnessContext},
    {id:'session-telemetry-otel',disabled:!c.modules.telemetry},
    {id:'desktop-product-telemetry',disabled:true},
    {id:'product-analytics',disabled:true},
    ...(bundled?[{id:'office-to-pdf',disabled:true}]:[]),
    {id:'ui-brand-official',disabled:true},
    {id:'ui-deepseek-model-label-1017',disabled:true},
    ...['ui-message-feedback','message-feedback','command-feedback'].map(id=>({id,disabled:true})),
    {id:'ui-plan',disabled:!c.modules.planning},
    ...['ptc','minimal','cordis'].map(id=>({id:'preset-'+id,disabled:true})),
    {insert:[{id:'unsaddled-brand',name:'unsaddled-brand'},{id:'unsaddled-feedback',name:'unsaddled-feedback'},{id:'unsaddled-skill-controls',name:'unsaddled-skill-controls'},{id:'unsaddled-task-status',name:'unsaddled-task-status'},{id:'unsaddled-minimal-guidance',name:'unsaddled-minimal-guidance',disabled:c.modules.dshGuidance},{id:'unsaddled-custom-skills',name:'unsaddled-custom-skills',config:{skills:c.skills.filter(s=>s.enabled).map(({name,instructions,level})=>({name,instructions,level:level||'medium'}))}}]}
  ];
  return '# Generated by Unsaddled. Edit unsaddled.json or use the control panel.\n'+
    rows.map(row=>'- '+JSON.stringify(row)).join('\n')+'\n'+preset;
}
export function prepare(c) {
  const manifest=JSON.parse(fs.readFileSync(path.join(runtime,'node_modules/@deepseek-ai/dsh/package.json'),'utf8'));
  if(manifest.version!=='0.2.1-rc.5') throw Error('Unsaddled v0.1 requires DSH 0.2.1-rc.5. Found '+manifest.version+'.');
  const profile=path.join(home,'profiles/unsaddled');
  fs.mkdirSync(profile,{recursive:true,mode:0o700});
  atomic(path.join(profile,'package.json'),JSON.stringify({name:'unsaddled-profile',private:true,dsh:{profile:{bundles:['@deepseek-ai/dsh-base','@deepseek-ai/dsh-web-app']}}},null,2));
  atomic(path.join(profile,'cordis.yml'),'[]\n');
  const modules=path.join(profile,'node_modules');fs.mkdirSync(modules,{recursive:true});
  const brand=path.join(modules,'unsaddled-brand');
  const desired=path.join(root,'plugins/brand');
  try { const stat=fs.lstatSync(brand); if(stat.isSymbolicLink() && path.resolve(path.dirname(brand),fs.readlinkSync(brand))!==desired)fs.unlinkSync(brand); } catch(e) { if(e.code!=='ENOENT')throw e; }
  try { fs.lstatSync(brand); } catch(e) { if(e.code!=='ENOENT')throw e;fs.symlinkSync(desired,brand,process.platform==='win32'?'junction':'dir'); }
  const guidance=path.join(modules,'unsaddled-minimal-guidance');const guidanceSource=path.join(root,'plugins/minimal-guidance');
  try{if(fs.lstatSync(guidance).isSymbolicLink()&&path.resolve(path.dirname(guidance),fs.readlinkSync(guidance))!==guidanceSource)fs.unlinkSync(guidance);}catch(e){if(e.code!=='ENOENT')throw e;}
  try{fs.lstatSync(guidance);}catch(e){if(e.code!=='ENOENT')throw e;fs.symlinkSync(guidanceSource,guidance,process.platform==='win32'?'junction':'dir');}
  const skills=path.join(modules,'unsaddled-custom-skills');const skillsSource=path.join(root,'plugins/custom-skills');
  try{if(fs.lstatSync(skills).isSymbolicLink()&&path.resolve(path.dirname(skills),fs.readlinkSync(skills))!==skillsSource)fs.unlinkSync(skills);}catch(e){if(e.code!=='ENOENT')throw e;}
  try{fs.lstatSync(skills);}catch(e){if(e.code!=='ENOENT')throw e;fs.symlinkSync(skillsSource,skills,process.platform==='win32'?'junction':'dir');}
  const controls=path.join(modules,'unsaddled-skill-controls');const controlsSource=path.join(root,'plugins/skill-controls');
  try{if(fs.lstatSync(controls).isSymbolicLink()&&path.resolve(path.dirname(controls),fs.readlinkSync(controls))!==controlsSource)fs.unlinkSync(controls);}catch(e){if(e.code!=='ENOENT')throw e;}
  try{fs.lstatSync(controls);}catch(e){if(e.code!=='ENOENT')throw e;fs.symlinkSync(controlsSource,controls,process.platform==='win32'?'junction':'dir');}
  const feedbackPlugin=path.join(modules,'unsaddled-feedback'),feedbackSource=path.join(root,'plugins/feedback');
  try{if(fs.lstatSync(feedbackPlugin).isSymbolicLink()&&path.resolve(path.dirname(feedbackPlugin),fs.readlinkSync(feedbackPlugin))!==feedbackSource)fs.unlinkSync(feedbackPlugin);}catch(e){if(e.code!=='ENOENT')throw e;}
  try{fs.lstatSync(feedbackPlugin);}catch(e){if(e.code!=='ENOENT')throw e;fs.symlinkSync(feedbackSource,feedbackPlugin,process.platform==='win32'?'junction':'dir');}
  const text=fs.readFileSync(path.join(runtime,'node_modules/@deepseek-ai/dsh-web-app/presets/standard.patch.yml'),'utf8');
  const statusPlugin=path.join(modules,'unsaddled-task-status'),statusSource=path.join(root,'plugins/task-status');
  try{if(fs.lstatSync(statusPlugin).isSymbolicLink()&&path.resolve(path.dirname(statusPlugin),fs.readlinkSync(statusPlugin))!==statusSource)fs.unlinkSync(statusPlugin);}catch(e){if(e.code!=='ENOENT')throw e;}
  try{fs.lstatSync(statusPlugin);}catch(e){if(e.code!=='ENOENT')throw e;fs.symlinkSync(statusSource,statusPlugin,process.platform==='win32'?'junction':'dir');}
  const patch=path.join(profile,'cordis.patch.yml');
  const previous=fs.existsSync(patch)?fs.readFileSync(patch,'utf8'):'';
  const merged=preserveProfileSettings(buildPatch(c,text),previous,runtime);
  const backup=path.join(profile,'cordis.before-settings-preservation.yml');
  if(merged.preserved&&!fs.existsSync(backup))atomic(backup,previous);
  atomic(patch,merged.text);
  return profile;
}
export function childEnv(c) {
  const env={...process.env,DSH_HOME:home,UNSADDLED_WORKSPACE_ROOT:c.workspace,DSH_PERMISSION_MODE:c.modules.permissions?'workspace-write':'danger-full-access',ELECTRON_RUN_AS_NODE:'1'};
  if(bundled) env.PYTHONDONTWRITEBYTECODE='1';
  if(bundled) env.PATH=[path.join(root,'vendor/node/bin'),path.join(root,'vendor/node'),path.join(root,'vendor/python/bin'),path.join(root,'vendor/python'),path.join(root,'vendor/support/bin'),env.PATH||''].join(path.delimiter);
  if(c.modules.telemetry) {delete env.DSH_TELEMETRY_DISABLED; env.DSH_TELEMETRY_MODE='FEEDBACK_ONLY';}
  else env.DSH_TELEMETRY_DISABLED='1';
  return env;
}
