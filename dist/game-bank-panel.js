import {element} from './atoms/ui.js';
import {button,input,field} from './atoms/inputs.js';
export function mountGameBankPanel(panel,source){
 const name=input({maxlength:120,'aria-label':'Tile name'});
 const walkable=input({type:'checkbox',checked:true,'aria-label':'Tile walkable'});
 const tiles=element('div',{className:'toolbar','aria-label':'Tile bank'});
 const selection=element('p');
 let target;
 const add=button('Add tile',{id:'game-add-tile',onClick:()=>{if(source.edit(target,{type:'tile',id:source.newId(),name:name.value.trim(),walkable:walkable.checked}))name.value='';}});
 const permission=button('Toggle selected tile permission',{onClick:()=>{const t=target.project?.tiles.find(t=>t.id===target.brushId);if(t)source.edit(target,{type:'permission',id:t.id,walkable:!t.walkable});}});
 const root=element('section',{className:'section-content'},[field('Tile name',name),field('Walkable',walkable),add,selection,tiles,permission]);
 panel.append(root);
 const stop=source.subscribe(s=>{
  target=s;add.disabled=!s.project||s.blocked;permission.disabled=!s.brushId||s.blocked;
  const brush=s.project?.tiles.find(t=>t.id===s.brushId);
  selection.textContent=brush?'Brush: '+brush.name:'Brush: erase';
  tiles.replaceChildren(button('Erase',{'aria-pressed':String(!brush),disabled:!s.project||s.blocked,onClick:()=>source.selectBrush(s,null)}),...(s.project?.tiles||[]).map(t=>button(t.name+' · '+(t.walkable?'walkable':'blocked'),{'aria-pressed':String(s.brushId===t.id),disabled:s.blocked,onClick:()=>source.selectBrush(s,t.id)})));
 });
 return ()=>{stop();root.remove();};
}
