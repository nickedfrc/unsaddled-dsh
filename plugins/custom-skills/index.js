export const name='unsaddled-custom-skills';
export const inject=['systemPrompt'];
const depth={light:'Use a brief, focused pass. Work from available information, ask only the most consequential missing question, and deliver the essential result without broad exploration.',medium:'Use a balanced, complete pass. Inspect the context needed for the task, resolve important ambiguity, cover the main cases and include a practical check of the result.',heavy:'Use a thorough, evidence-driven pass. Inspect relevant context deeply, challenge assumptions, examine edge cases and trade-offs, and validate the result where authorized. Give a well-supported result while respecting the user’s requested scope.'};
export function apply(ctx,config){
 const text=(config.skills||[]).map((skill,index)=>'Custom skill: '+(skill.name.trim()||'Skill '+(index+1))+'\n'+skill.instructions+'\n\nExecution depth: '+(skill.level||'medium')+'\n'+depth[skill.level||'medium']).join('\n\n');
 if(text)ctx.effect(()=>ctx.systemPrompt.section({name:'unsaddled:custom-skills',order:1,text,interpolate:false}),'unsaddled.customSkills');
}
