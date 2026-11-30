import {element} from './atoms/ui.js';
import {button,input,field} from './atoms/inputs.js';
export function mountGameProjectPanel(panel,source){
 const name=input({maxlength:120,'aria-label':'Project name'});
 const list=element('select',{'aria-label':'Saved projects'});
 const backup=input({type:'textarea','aria-label':'Project backup',rows:4});
 const status=element('output',{role:'status','aria-live':'polite',id:'game-status'});
 const summary=element('p');
 const create=button('Create project',{id:'game-create',onClick:()=>{if(source.create(name.value.trim()))name.value='';}});
 const open=button('Open project',{onClick:()=>source.open(list.value)});
 const restore=button('Import as separate project',{onClick:()=>source.importBackup(backup.value)});
 const exportButton=button('Export backup',{onClick:()=>{try{backup.value=source.exportBackup();status.textContent='Backup JSON ready to copy and save.';}catch(e){status.textContent=e.message;}}});
 const root=element('section',{className:'section-content'},[field('Project name',name),create,field('Saved projects',list),open,summary,exportButton,field('Project backup JSON',backup),restore,button('Export recovery snapshot',{onClick:()=>{try{backup.value=source.exportRecovery();status.textContent='Raw library copied to this field, including unreadable records. Save it before external repair; no storage changed.';}catch(e){status.textContent=e.message;}}}),button('Reload saved projects',{onClick:()=>source.reload()}),status]);
 panel.append(root);
 const stop=source.subscribe(s=>{
  name.disabled=create.disabled=list.disabled=open.disabled=restore.disabled=s.blocked;
  exportButton.disabled=!s.project;
  summary.textContent=s.project?s.project.name+' · '+s.project.tiles.length+' tiles · '+s.project.scenes.length+' scenes':'No project yet';
  status.textContent=s.message;
  if(!s.blocked){try{const selected=list.value;list.replaceChildren(...source.list().map(p=>element('option',{value:p.id},p.name)));list.value=s.projectId||selected;}catch(e){status.textContent=e.message;}}
 });
 return ()=>{stop();root.remove();};
}
