import {element} from './atoms/ui.js';
import {button,input,field} from './atoms/inputs.js';
export function mountGameScenePanel(panel,source){
 const name=input({maxlength:120,'aria-label':'Scene name'});
 const width=input({type:'number',min:1,max:64,value:12,'aria-label':'Scene width'});
 const height=input({type:'number',min:1,max:64,value:12,'aria-label':'Scene height'});
 const scenes=element('select',{'aria-label':'Select scene'});
 const grid=element('div',{'aria-label':'Scene cells',style:{display:'grid',overflow:'auto',gap:'2px'}});
 const mode=element('select',{'aria-label':'Scene tool'},[element('option',{value:'paint'},'Paint'),element('option',{value:'select'},'Select')]);
 let target;
 const add=button('Add scene',{id:'game-add-scene',onClick:()=>{if(source.edit(target,{type:'scene',id:source.newId(),name:name.value.trim(),width:Number(width.value),height:Number(height.value)}))name.value='';}});
 scenes.addEventListener('change',()=>source.selectScene(target,scenes.value));
 const root=element('section',{className:'section-content'},[field('Scene name',name),element('div',{className:'toolbar'},[field('Width',width),field('Height',height),add]),field('Scene',scenes),field('Tool',mode),element('div',{style:{overflow:'auto',maxWidth:'100%'}},grid)]);
 panel.append(root);
 const stop=source.subscribe(s=>{
  target=s;add.disabled=!s.project||s.blocked;
  scenes.replaceChildren(...(s.project?.scenes||[]).map(scene=>element('option',{value:scene.id},scene.name)));
  scenes.value=s.sceneId||'';
  const scene=s.project?.scenes.find(scene=>scene.id===s.sceneId);
  grid.replaceChildren();if(!scene){grid.style.minWidth='';return;}
  const byId=new Map(s.project.tiles.map(t=>[t.id,t]));
  grid.style.gridTemplateColumns='repeat('+scene.width+', minmax(38px, 1fr))';
  grid.style.minWidth=(scene.width*40)+'px';
  for(let i=0;i<scene.cells.length;i++){
   const tile=byId.get(scene.cells[i]),label='Cell '+(i%scene.width+1)+', '+(Math.floor(i/scene.width)+1);
   grid.append(button(tile?(tile.walkable?'':'×')+tile.name.slice(0,3):'·',{'aria-label':label+': '+(tile?tile.name:'empty'),title:tile?tile.name:'Empty','aria-pressed':String(s.cellIndex===i),'data-cell':String(i),disabled:s.blocked,
    style:{minHeight:'32px',padding:'2px',overflow:'hidden',opacity:tile?1:0.65},
    onClick:()=>{const ok=mode.value==='select'?source.selectCell(s,scene.id,i):source.edit(s,{type:'paint',sceneId:scene.id,index:i,tileId:s.brushId});if(ok)grid.querySelector('[data-cell="'+i+'"]')?.focus();}
   }));
  }
 });
 return ()=>{stop();root.remove();};
}
