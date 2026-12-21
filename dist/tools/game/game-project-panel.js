import {download} from '../../platform/export.js';
import {stageRecoveredMap,stageRecoveredSeed,gameProjectBackup} from './game-project.js';
import {element} from '../../atoms/ui.js';
import {button,input,field} from '../../atoms/inputs.js';
export function mountGameProjectPanel(panel,source,{assetRepository}={}){
 const name=input({maxlength:120,'aria-label':'Project name'});
 const list=element('select',{'aria-label':'Saved projects'});
 const backup=input({type:'textarea','aria-label':'Project backup',rows:4});
 const status=element('output',{role:'status','aria-live':'polite',id:'game-status'});
 const summary=element('p');
 const create=button('Create project',{id:'game-create',onClick:()=>{if(source.create(name.value.trim()))name.value='';}});
 const open=button('Open project',{onClick:()=>source.open(list.value)});
 const restore=button('Import as separate project',{onClick:()=>source.importBackup(backup.value)});
 const exportButton=button('Export backup',{onClick:()=>{try{backup.value=source.exportBackup();status.textContent='Project JSON ready to copy and save. Artwork IDs are references; export referenced artwork too when moving this project.';}catch(e){status.textContent=e.message;}}});
 let staged=null,stagingTarget=null,generation=0,disposed=false;
 const legacy=input({type:'textarea',rows:5,'aria-label':'Legacy recovery JSON'}),report=element('output',{role:'status','aria-live':'polite'});
 const format=element('select',{'aria-label':'Recovery format'},[element('option',{value:'map'},'Slap map JSON'),element('option',{value:'seed'},'Extracted seed reference JSON')]);
 const promote=button('Promote reviewed recovery as separate project',{disabled:true,onClick:()=>{
  if(staged&&source.promoteRecovery(stagingTarget,staged.project)){staged=null;promote.disabled=true;report.textContent='Recovery promoted. Source references retained in project notes.';}
  else report.textContent=source.snapshot.message;
 }});
 const exportStage=button('Export staged backup',{disabled:true,onClick:()=>{backup.value=gameProjectBackup(staged.project);report.textContent='Staged backup ready. No project saved.';}});
 function invalidate(){generation++;staged=null;promote.disabled=exportStage.disabled=true;report.textContent='Stage and review the current input before promotion.';}
 legacy.addEventListener('input',invalidate);format.addEventListener('change',invalidate);
 const stage=button('Stage legacy recovery',{onClick:async()=>{
  invalidate();const ticket=generation,text=legacy.value,target=source.snapshot,kind=format.value;
  try{
   if(text.length>2000000)throw Error('Legacy input too large');
   const data=JSON.parse(text),bytes=new TextEncoder().encode(text);
   const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
   if(disposed||ticket!==generation)return;
   const current=source.snapshot;
   if(current.bindingIdentity!==target.bindingIdentity||current.revision!==target.revision||current.contextTarget!==target.contextTarget)throw Error('Source changed while staging; stage again');
   staged=kind==='map'?stageRecoveredMap(data,{id:source.newId(),sourceHash:hash}):stageRecoveredSeed(data,{id:source.newId()});stagingTarget=target;
   report.textContent=staged.project.tiles.length+' tiles / '+staged.project.scenes.length+' scenes / '+staged.project.records.length+' reference notes. '+staged.diagnostics.join(' ')+' Source SHA-256: '+staged.sourceHash;
   promote.disabled=exportStage.disabled=false;
  }catch(error){if(!disposed&&ticket===generation)report.textContent='Stage rejected: '+error.message;}
 }});
 const recovery=element('details',{},[element('summary',{},'Recover legacy map / seed references'),element('p',{},'Paste a Slap map JSON or extracted seed reference JSON. Review diagnostics, export a backup, then explicitly promote into a separate project. Ground tiles start blocked for designer review. Zones, collisions, object action names and seed mechanics stay reference notes.'),field('Format',format),field('Legacy JSON',legacy),stage,report,exportStage,promote]);
 const exportArtwork=button('Export referenced artwork backup',{disabled:!assetRepository,onClick:async()=>{
  const target=source.snapshot;if(disposed||!target.project||!assetRepository)return;
  const references=target.project.records.filter(r=>r.kind==='asset'&&r.properties.assetRef).map(r=>r.properties.assetRef),ids=[...new Set(references.map(r=>r.assetId))];
  try{
   for(const reference of references){const {asset}=await assetRepository.load(reference.assetId);if(reference.versionId!==null&&!asset.versions.some(v=>v.id===reference.versionId))throw Error('Pinned artwork version is unavailable');}
   const text=await assetRepository.backup(ids);if(disposed)return;download(new Blob([text],{type:'application/json'}),target.project.name+'.assets.json');status.textContent='Artwork backup for '+target.project.name+' ready. Transfer it with the project JSON; import artwork first.';
  }catch(error){if(!disposed)status.textContent='Artwork backup failed: '+error.message;}
 }});
 const root=element('section',{className:'section-content'},[field('Project name',name),create,field('Saved projects',list),open,summary,exportButton,exportArtwork,field('Project backup JSON',backup),restore,button('Export recovery snapshot',{onClick:()=>{try{backup.value=source.exportRecovery();status.textContent='Raw library copied to this field, including unreadable records. Save it before external repair; no storage changed.';}catch(e){status.textContent=e.message;}}}),button('Reload saved projects',{onClick:()=>source.reload()}),status]);
 root.append(recovery);panel.append(root);
 const stop=source.subscribe(s=>{
  stage.disabled=s.blocked;
  if(staged&&(s.revision!==stagingTarget.revision||s.projectId!==stagingTarget.projectId||s.contextTarget!==stagingTarget.contextTarget))invalidate();
  name.disabled=create.disabled=list.disabled=open.disabled=restore.disabled=s.blocked;
  exportButton.disabled=!s.project;exportArtwork.disabled=!assetRepository||!s.project;
  summary.textContent=s.project?s.project.name+' · '+s.project.tiles.length+' tiles · '+s.project.scenes.length+' scenes':'No project yet';
  status.textContent=s.message;
  if(!s.blocked){try{const selected=list.value;list.replaceChildren(...source.list().map(p=>element('option',{value:p.id},p.name)));list.value=s.projectId||selected;}catch(e){status.textContent=e.message;}}
 });
 return ()=>{disposed=true;generation++;stop();root.remove();};
}
