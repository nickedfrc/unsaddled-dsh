window.__ModuleLoader__.load({id:'unsaddled-feedback',factory:require=>{
 const {jsx}=require('react/jsx-runtime');
 const openFeedback=()=>{window.open('https://github.com/nickedfrc/unsaddled-dsh/issues/new?template=feedback.yml','_blank','noopener,noreferrer');};
 function Feedback(){return jsx('button',{type:'button',title:'Review and submit feedback on GitHub','aria-label':'Feedback on GitHub',onClick:openFeedback,style:{font:'inherit',fontSize:12,color:'inherit',background:'transparent',border:0,cursor:'pointer',padding:'4px 6px',borderRadius:6},children:'Feedback'});}
 const plugin={inject:['slots'],apply(ctx){
  ctx.slots.inject('conversation.chat.assistant-actions',()=>ctx.slots.register({name:'conversation.chat.assistant-actions',id:'unsaddled-feedback',order:10},Feedback));
  ctx.inject(['commandUi'],scope=>{scope.effect(()=>scope.commandUi.decorate({name:'feedback',available:()=>true,ui:{kind:'action',run:openFeedback}}),'Unsaddled GitHub feedback command');});
 }};
 Object.defineProperty(plugin,Symbol.toStringTag,{value:'Module'});return plugin;
}});
