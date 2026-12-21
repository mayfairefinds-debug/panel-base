import {element} from '../../atoms/ui.js';
import {button} from '../../atoms/inputs.js';
import {tree} from '../../display/collections.js';
// Bounded projection: cell branches materialize only for the selected scene/level.
export function gameHierarchy(snapshot){
 const p=snapshot.project;if(!p)return [];
 const sceneNode=s=>({key:'scene:'+s.id,label:s.name,sceneId:s.id,children:[
  ...(s.id===snapshot.sceneId?[{key:'cells:'+s.id,label:'Cells · '+snapshot.frameId,children:(snapshot.frameId==='base'?s:s.frames.find(f=>f.id===snapshot.frameId)||s).cells.map((_,index)=>({key:'cell:'+s.id+':'+snapshot.frameId+':'+index,label:'Cell '+(index%(snapshot.frameId==='base'?s:s.frames.find(f=>f.id===snapshot.frameId)||s).width+1)+', '+(Math.floor(index/(snapshot.frameId==='base'?s:s.frames.find(f=>f.id===snapshot.frameId)||s).width)+1),sceneId:s.id,index}))}]:[]),
  {key:'placements:'+s.id,label:'Structure placements',children:p.placements.filter(v=>v.sceneId===s.id).map(v=>({key:'placement:'+v.id,label:p.records.find(r=>r.id===v.structureId)?.name+' @ '+v.x+', '+v.y,placementId:v.id}))}
 ]});
 const spatial=p.records.filter(r=>['region','structure'].includes(r.kind));
 return [{key:'project:'+p.id,label:p.name,project:true,children:[
  {key:'spatial',label:'Spatial regions / structures',children:spatial.map(r=>({key:'record:'+r.id,label:r.name,recordId:r.id,children:p.scenes.filter(s=>s.parentId===r.id).map(sceneNode)}))},
  {key:'scenes',label:'Unassigned scenes / segments',children:p.scenes.filter(s=>!s.parentId).map(sceneNode)},
  {key:'tiles',label:'Tile definitions',children:p.tiles.map(t=>({key:'tile:'+t.id,label:t.name,tileId:t.id}))},
  {key:'definitions',label:'Definition banks',children:[...new Set(p.records.map(r=>r.kind))].map(kind=>({key:'kind:'+kind,label:kind,children:p.records.filter(r=>r.kind===kind).map(r=>({key:'definition:'+r.id,label:r.name,recordId:r.id}))}))}
 ]}];
}
export function mountGameHierarchyPanel(panel,source){
 const host=element('div',{'aria-label':'Project hierarchy'}),root=element('section',{className:'section-content'},host);panel.append(root);
 let currentProject=null,expanded=new Map();
 const stop=source.subscribe(s=>{
  const sameProject=currentProject===s.projectId;
  const active=sameProject&&host.contains(document.activeElement)?document.activeElement?.dataset?.hierarchyKey:null;
  if(sameProject){for(const d of host.querySelectorAll('details[data-hierarchy-key]'))expanded.set(d.dataset.hierarchyKey,d.open);}
  else{expanded.clear();currentProject=s.projectId;}
  if(!s.project){host.replaceChildren(element('p',{},'Open a project first.'));return;}
  const controls=new Map(),branches=[];
  function nodes(items){return items.map(n=>{
   const selectable=n.project||n.recordId||n.placementId||n.sceneId||n.tileId;
   const selected=n.tileId?s.selection?.kind==='tile'&&s.brushId===n.tileId:n.recordId?s.selection?.id===n.recordId:n.placementId?s.selection?.id===n.placementId:n.sceneId?s.sceneId===n.sceneId&&(n.index===undefined?s.cellIndex===null:s.cellIndex===n.index):s.selection?.kind==='project'&&n.project;
   const label=selectable?button(n.label,{'data-hierarchy-key':n.key,'aria-pressed':String(!!selected),disabled:s.blocked,onClick:event=>{
    event.preventDefault();event.stopPropagation();
    if(n.project)source.selectProject(s);else if(n.recordId)source.selectRecord(s,n.recordId);else if(n.placementId)source.selectPlacement(s,n.placementId);else if(n.tileId)source.selectBrush(s,n.tileId);else if(n.index!==undefined)source.selectCell(s,n.sceneId,n.index);else source.selectScene(s,n.sceneId);
   }}):n.label;
   if(selectable)controls.set(n.key,label);
   if(n.children){branches.push(n.key);return {label,open:expanded.get(n.key)??(n.sceneId===s.sceneId||['scenes','spatial'].includes(n.key)||n.key.startsWith('cells:')||n.project),children:nodes(n.children)};}
   return {label};
  });}
  const view=tree(nodes(gameHierarchy(s)));[...view.querySelectorAll('details')].forEach((d,i)=>d.dataset.hierarchyKey=branches[i]);host.replaceChildren(view);if(active)controls.get(active)?.focus();
 });
 return ()=>{stop();root.remove();};
}
