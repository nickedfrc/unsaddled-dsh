export const name='unsaddled-feedback';
export const inject=['commands'];
export const feedbackURL='https://github.com/nickedfrc/unsaddled-dsh/issues/new?template=feedback.yml';
export function apply(ctx){
 ctx.commands.register({definitionId:'unsaddled-feedback',name:'feedback',description:'Open Unsaddled DSH feedback on GitHub',recordInput:false,handler:()=>({kind:'success',text:'Review and submit your feedback on GitHub: '+feedbackURL})});
}
