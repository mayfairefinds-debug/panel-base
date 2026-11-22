import {element} from '../atoms/ui.js';
import {button,field,input,select} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';

/** Group editor for any owned panels; no tool/content-specific behavior. */
export function panelGroupControls(workspace,owner){
 const picker=select([],{label:'Panel group'}),name=input({required:true,maxLength:100,'aria-label':'Group name'}),members=element('fieldset',{},element('legend',{},'Panels in this group')),status=element('output',{'aria-live':'polite'});
 const presentation=select([{value:'separate',label:'Separate panels'},{value:'tabs',label:'Tabbed together'}],{label:'Group presentation'});
 const root=stack([field('Panel group',picker),field('Group name',name),field('Group presentation',presentation),members]);let memberKey='';const abort=new AbortController();
 function attempt(run){try{run();status.textContent='Group updated.';}catch(error){status.textContent=error.message;}}
 function chosen(){return workspace.groups.find(group=>group.id===picker.value);}
 function fill(){const group=chosen();name.value=group?.label||'';presentation.value=group?.presentation||'separate';for(const node of members.querySelectorAll('input'))node.checked=group?.members.includes(node.value)||false;}
 function refresh(){const selected=picker.value;picker.replaceChildren(element('option',{value:''},'New group'),...workspace.groups.map(group=>element('option',{value:group.id},group.label)));picker.value=[...picker.options].some(option=>option.value===selected)?selected:'';
  const key=JSON.stringify(workspace.panels.map(panel=>[panel.id,panel.getAttribute('title')]));if(key!==memberKey){memberKey=key;const old=new Set([...members.querySelectorAll('input:checked')].map(node=>node.value));members.replaceChildren(element('legend',{},'Panels in this group'),...workspace.panels.filter(panel=>panel.id).map(panel=>{const control=input({type:'checkbox',value:panel.id,checked:old.has(panel.id),'aria-label':`Group member ${panel.getAttribute('title')||panel.id}`});return element('label',{},[control,document.createTextNode(panel.getAttribute('title')||panel.id)]);}));}
 }
 picker.addEventListener('change',fill);
 root.append(stack([button('Save group',{onClick:()=>attempt(()=>{if(!name.reportValidity())return;const group=chosen(),id=group?.id||'group-'+crypto.randomUUID();workspace.setGroups([...workspace.groups.filter(group=>group.id!==id),{...group,id,label:name.value,presentation:presentation.value,members:[...members.querySelectorAll('input:checked')].map(node=>node.value)}]);picker.value=id;})}),button('Ungroup',{onClick:()=>attempt(()=>{workspace.setGroups(workspace.groups.filter(group=>group.id!==picker.value));picker.value='';fill();})})],{direction:'row'}));
 root.append(stack([button('Attach horizontally',{onClick:()=>attempt(()=>workspace.attachGroup(picker.value,'row'))}),button('Attach vertically',{onClick:()=>attempt(()=>workspace.attachGroup(picker.value,'column'))}),button('Lock relative positions',{onClick:()=>attempt(()=>workspace.lockGroup(picker.value,true))}),button('Detach positions',{onClick:()=>attempt(()=>workspace.lockGroup(picker.value,false))})],{direction:'row'}));
 root.append(stack(['minimize','restore','close'].map(action=>button(`${action[0].toUpperCase()+action.slice(1)} group`,{onClick:()=>attempt(()=>workspace.groupAction(picker.value,action))})),{direction:'row'}),status);
 owner.addEventListener('workspace-settings-change',refresh,{signal:abort.signal});const observer=new MutationObserver(refresh);observer.observe(owner,{childList:true});refresh();root.dispose=()=>{abort.abort();observer.disconnect();};return root;
}
