export const name='unsaddled-custom-skills';
export const inject=['systemPrompt'];
export function apply(ctx,config){
 const text=(config.skills||[]).map((skill,index)=>'Custom skill: '+(skill.name.trim()||'Skill '+(index+1))+'\n'+skill.instructions).join('\n\n');
 if(text)ctx.effect(()=>ctx.systemPrompt.section({name:'unsaddled:custom-skills',order:1,text,interpolate:false}),'unsaddled.customSkills');
}
