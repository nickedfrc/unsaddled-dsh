const byId=id=>document.getElementById(id);let busy=false;
const switches=[];
for(let i=0;i<5;i++){
 const label=document.createElement('label');const input=document.createElement('input');const text=document.createElement('span');input.type='checkbox';input.setAttribute('role','switch');input.disabled=true;input.onchange=()=>toggle('skill',i,input.checked);label.append(input,text);byId('skills').append(label);switches.push({label,input,text});
}
function render(state){byId('grill').checked=state.grillMe;byId('grill').disabled=busy||state.state!=='running';for(let i=0;i<5;i++){const s=state.skills[i];const ui=switches[i];ui.text.textContent=s.name||'Skill '+(i+1);ui.input.checked=s.enabled;ui.input.disabled=busy||!s.configured||state.state!=='running';ui.label.title=s.configured?'Restart chat with this skill. Applies to new chats.':'Add instructions in Manage skills to enable this slot.';}}
async function refresh(){if(busy)return;try{const state=await window.unsaddled.state();if(state){render(state);byId('message').textContent='Switches restart chat · new chats only';}}catch{}}
async function toggle(kind,index,enabled){busy=true;for(const input of document.querySelectorAll('input'))input.disabled=true;byId('message').textContent='Restarting chat…';try{render(await window.unsaddled.toggle(kind,index,enabled));byId('message').textContent='Updated · start a new chat';}catch(error){byId('message').textContent=error.message;}finally{busy=false;try{const state=await window.unsaddled.state();if(state)render(state);}catch{}}}
byId('grill').onchange=()=>toggle('grill',0,byId('grill').checked);
byId('manage').onclick=()=>window.unsaddled.manage();byId('chat').onclick=()=>window.unsaddled.chat();
refresh();setInterval(refresh,2500);
