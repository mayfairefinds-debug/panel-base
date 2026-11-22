import {element} from '../atoms/ui.js';
import {button} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';

/** Reserved program-function area. Hosts supply explicit actions; no builder or evaluator. */
export function userFunctionArea(){
 const empty=element('p',{},'This program has not added custom functions yet.'),actions=stack([]),status=element('output',{'aria-live':'polite'}),root=stack([empty,actions,status],{'data-user-functions':''});
 const buttons=new Map(),running=new Set();let supplied=new Map(),epoch=0,disposed=false;
 const sync=()=>{empty.hidden=!!supplied.size;for(const [id,node]of buttons){const action=supplied.get(id);node.disabled=!action||action.disabled===true||running.has(id);}};
 root.setActions=value=>{
  if(!Array.isArray(value)||value.some(action=>!action||typeof action.id!=='string'||!action.id||typeof action.label!=='string'||typeof action.run!=='function')||new Set(value.map(action=>action.id)).size!==value.length)throw TypeError('Supply unique named program actions');
  supplied=new Map(value.map(action=>[action.id,{...action}]));for(const [id,node]of buttons)if(!supplied.has(id)){node.remove();buttons.delete(id);}
  for(const action of supplied.values()){
   let node=buttons.get(action.id);if(!node){node=button(action.label,{onClick:async()=>{const current=supplied.get(action.id);if(disposed||!current||current.disabled||running.has(action.id))return;const own=epoch;running.add(action.id);status.textContent='';sync();try{await current.run();}catch(error){if(own===epoch&&!disposed)status.textContent=error.message;}finally{if(own===epoch&&!disposed){running.delete(action.id);sync();}}}});buttons.set(action.id,node);actions.append(node);}node.textContent=action.label;
  }sync();
 };
 root.clear=()=>{epoch++;running.clear();supplied.clear();buttons.clear();actions.replaceChildren();status.textContent='';empty.hidden=false;};root.dispose=()=>{root.clear();disposed=true;};return root;
}
