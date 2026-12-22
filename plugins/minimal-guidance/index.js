// Keep owner-authored instructions and explicitly enabled plan-mode guidance.
// Tool schemas, runtime facts and execution services retain their own contracts.
export const name='unsaddled-minimal-guidance';
export const inject=['systemPrompt'];
export function apply(ctx){
 ctx.on('system-prompt/assemble',async(_assembly,_context,next)=>{
  const assembled=await next();
  return {...assembled,sections:assembled.sections.filter(section=>['deployment:persona-prefix','deployment:persona-suffix','unsaddled:custom-skills','plan:policy','tool:goal'].includes(section.name))};
 });
}
