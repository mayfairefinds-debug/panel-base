import {element} from './atoms/ui.js';
import {button,input,field} from './atoms/inputs.js';
import {newGameProject,editGameProject,gameProjectRepository,gameProjectBackup} from './game-project.js';

// Host composition: one shared game record, ordinary Base panels, no new registry.
export function mountGameWorkspace({projectPanel,bankPanel,scenePanel,repository=gameProjectRepository()}){
 let project=null,sceneId='',brush='',blocked=false;
 const status=element('output',{role:'status','aria-live':'polite',id:'game-status'});
 const projectName=input({maxlength:120,'aria-label':'Project name'});
 const projectList=element('select',{'aria-label':'Saved projects'});
 const backup=input({type:'textarea','aria-label':'Project backup',rows:4});
 const tileName=input({maxlength:120,'aria-label':'Tile name'});
 const walkable=input({type:'checkbox',checked:true,'aria-label':'Tile walkable'});
 const sceneName=input({maxlength:120,'aria-label':'Scene name'});
 const width=input({type:'number',min:1,max:64,value:12,'aria-label':'Scene width'});
 const height=input({type:'number',min:1,max:64,value:12,'aria-label':'Scene height'});
 const tiles=element('div',{className:'toolbar','aria-label':'Tile bank'});
 const scenes=element('select',{'aria-label':'Select scene'});
 const grid=element('div',{'aria-label':'Scene cells',style:{display:'grid',overflow:'auto',gap:'2px'}});
 const selection=element('p');
 const summary=element('p');
 const say=s=>{status.textContent=s;};
 const id=()=>crypto.randomUUID();
 function commit(next){
  if(blocked){say('Storage could not be read. Recover the saved project before editing.');return false;}
  try{project=repository.save(next);render();say('Project saved locally.');return true;}
  catch(error){say('Not saved: '+error.message);return false;}
 }
 function edit(op){
  if(!project){say('Create a project first.');return false;}
  try{return commit(editGameProject(project,op));}
  catch(error){say('Not saved: '+error.message);return false;}
 }
 const create=button('Create project',{id:'game-create',onClick:()=>{
  if(blocked)return;
  try{if(commit(newGameProject(projectName.value.trim(),id())))projectName.value='';}catch(error){say(error.message);}
 }});
 const addTile=button('Add tile',{id:'game-add-tile',onClick:()=>{
  const tileId=id();
  if(edit({type:'tile',id:tileId,name:tileName.value.trim(),walkable:walkable.checked})){brush=tileId;tileName.value='';render();}
 }});
 const addScene=button('Add scene',{id:'game-add-scene',onClick:()=>{
  const next=id();
  if(edit({type:'scene',id:next,name:sceneName.value.trim(),width:Number(width.value),height:Number(height.value)})){sceneId=next;sceneName.value='';render();}
 }});
 const permission=button('Toggle selected tile permission',{onClick:()=>{
  const tile=project?.tiles.find(t=>t.id===brush);
  if(tile)edit({type:'permission',id:tile.id,walkable:!tile.walkable});
 }});
 function render(){
  create.disabled=blocked;
  addTile.disabled=addScene.disabled=!project||blocked;
  projectName.disabled=blocked;
  projectList.disabled=blocked;
  if(!blocked){try{projectList.replaceChildren(...repository.list().map(p=>element('option',{value:p.id},p.name)));projectList.value=project?.id||'';}catch(error){say(error.message);}}
  
  summary.textContent=project?project.tiles.length+' tiles · '+project.scenes.length+' scenes':'No project yet';
  if(!project)return;
  if(brush&&!project.tiles.some(t=>t.id===brush))brush='';
  if(!project.scenes.some(s=>s.id===sceneId))sceneId=project.scenes[0]?.id||'';
  selection.textContent=brush?'Brush: '+project.tiles.find(t=>t.id===brush).name:'Brush: erase';
  permission.disabled=!brush||blocked;
  tiles.replaceChildren(button('Erase',{'aria-pressed':String(!brush),onClick:()=>{brush='';render();}}),...project.tiles.map(t=>button(t.name+' · '+(t.walkable?'walkable':'blocked'),{'aria-pressed':String(brush===t.id),onClick:()=>{brush=t.id;render();}})));
  scenes.replaceChildren(...project.scenes.map(s=>element('option',{value:s.id},s.name)));
  scenes.value=sceneId;
  const scene=project.scenes.find(s=>s.id===sceneId);
  grid.replaceChildren();
  if(!scene)return;
  const byId=new Map(project.tiles.map(t=>[t.id,t]));
  grid.style.gridTemplateColumns='repeat('+scene.width+', minmax(38px, 1fr))';
  grid.style.minWidth=(scene.width*40)+'px';
  for(let i=0;i<scene.cells.length;i++){
   const tile=byId.get(scene.cells[i]),label='Cell '+(i%scene.width+1)+', '+(Math.floor(i/scene.width)+1);
   grid.append(button(tile?(tile.walkable?'':'×')+tile.name.slice(0,3):'·',{
    'aria-label':label+': '+(tile?tile.name:'empty'),title:tile?tile.name:'Empty',
    'data-cell':String(i),disabled:blocked,
    style:{minHeight:'32px',padding:'2px',overflow:'hidden',opacity:tile?1:0.65},
    onClick:()=>{if(edit({type:'paint',sceneId:scene.id,index:i,tileId:brush||null}))grid.querySelector('[data-cell="'+i+'"]')?.focus();}
   }));
  }
 }
 scenes.addEventListener('change',()=>{sceneId=scenes.value;render();});
 const openProject=button('Open project',{onClick:()=>{
  if(blocked)return;
  try{project=repository.open(projectList.value);sceneId=brush='';render();say('Project opened.');}catch(error){say(error.message);}
 }});
 const exportProject=button('Export backup',{onClick:()=>{
  try{if(!project)throw Error('Open a project first');backup.value=gameProjectBackup(project);say('Backup JSON ready to copy and save.');}catch(error){say(error.message);}
 }});
 const importProject=button('Import as separate project',{onClick:()=>{
  if(blocked)return;
  try{project=repository.importBackup(backup.value);sceneId=brush='';render();say('Backup imported; existing projects preserved.');}catch(error){say(error.message);}
 }});
 projectPanel.append(element('section',{className:'section-content'},[field('Project name',projectName),create,field('Saved projects',projectList),openProject,summary,exportProject,field('Project backup JSON',backup),importProject,status]));
 bankPanel.append(element('section',{className:'section-content'},[field('Tile name',tileName),field('Walkable',walkable),addTile,selection,tiles,permission]));
 scenePanel.append(element('section',{className:'section-content'},[field('Scene name',sceneName),element('div',{className:'toolbar'},[field('Width',width),field('Height',height),addScene]),field('Scene',scenes),element('div',{style:{overflow:'auto',maxWidth:'100%'}},grid)]));
 try{project=repository.load();}catch(error){blocked=true;say('Saved project could not be read: '+error.message);}
 render();
}
