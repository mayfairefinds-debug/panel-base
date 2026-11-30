import {element} from './atoms/ui.js';
import {button} from './atoms/inputs.js';
import {tree} from './display/collections.js';

// Domain projection only; tree disclosure and controls are existing kit primitives.
export function gameHierarchy(snapshot){
 const p=snapshot.project;
 if(!p)return [];
 return [{key:'project:'+p.id,label:p.name,children:[
  {key:'scenes',label:'Scenes',children:p.scenes.map(s=>({key:'scene:'+s.id,label:s.name,sceneId:s.id,children:s.cells.map((_,index)=>({key:'cell:'+s.id+':'+index,label:'Cell '+(index%s.width+1)+', '+(Math.floor(index/s.width)+1),sceneId:s.id,index}))}))},
  {key:'tiles',label:'Tile definitions',children:p.tiles.map(t=>({key:'tile:'+t.id,label:t.name,tileId:t.id}))}
 ]}];
}
export function mountGameHierarchyPanel(panel,source){
 const host=element('div',{'aria-label':'Project hierarchy'});
 const root=element('section',{className:'section-content'},host);
 panel.append(root);
 let currentProject=null,expanded=new Map();
 const stop=source.subscribe(s=>{
  const sameProject=currentProject===s.projectId;
  const active=sameProject&&host.contains(document.activeElement)?document.activeElement?.dataset?.hierarchyKey:null;
  if(sameProject){for(const detail of host.querySelectorAll('details[data-hierarchy-key]'))expanded.set(detail.dataset.hierarchyKey,detail.open);}
  else {expanded.clear();currentProject=s.projectId;}
  if(!s.project){host.replaceChildren(element('p',{},'Open a project first.'));return;}
  const controls=new Map(),branches=[];
  function projectNodes(nodes){return nodes.map(n=>{
   const selected=n.tileId!==undefined?s.brushId===n.tileId:n.sceneId!==undefined?s.sceneId===n.sceneId&&(n.index===undefined?s.cellIndex===null:s.cellIndex===n.index):false;
   const selectable=n.sceneId!==undefined||n.tileId!==undefined;
   const label=selectable?button(n.label,{'data-hierarchy-key':n.key,'aria-pressed':String(selected),disabled:s.blocked,onClick:event=>{
    event.preventDefault();event.stopPropagation();
    if(n.tileId!==undefined)source.selectBrush(s,n.tileId);
    else if(n.index!==undefined)source.selectCell(s,n.sceneId,n.index);
    else source.selectScene(s,n.sceneId);
   }}):n.label;
   if(selectable)controls.set(n.key,label);
   if(n.children){branches.push(n.key);return {label,open:n.sceneId===s.sceneId&&s.cellIndex!==null?true:expanded.get(n.key)??(n.sceneId===undefined||n.sceneId===s.sceneId),children:projectNodes(n.children)};}
   return {label};
  });}
  const view=tree(projectNodes(gameHierarchy(s)));
  [...view.querySelectorAll('details')].forEach((d,i)=>{d.dataset.hierarchyKey=branches[i];});
  host.replaceChildren(view);
  if(active)controls.get(active)?.focus();
 });
 return ()=>{stop();root.remove();};
}
