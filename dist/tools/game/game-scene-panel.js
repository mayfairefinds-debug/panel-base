import {element} from '../../atoms/ui.js';
import {gameWorldMap} from './game-world-map.js';
import {gameFrame} from './game-project.js';
import {button,input,field} from '../../atoms/inputs.js';
export function mountGameScenePanel(panel,source,{thumbnails=null}={}){
 const name=input({maxlength:120,'aria-label':'Scene name'});
 const width=input({type:'number',min:1,max:64,value:12,'aria-label':'Scene width'});
 const height=input({type:'number',min:1,max:64,value:12,'aria-label':'Scene height'});
 const map=element('div'),placements=element('div',{'aria-label':'Placed structures'});
 const scenes=element('select',{'aria-label':'Select scene'});
 const grid=element('div',{'aria-label':'Scene cells',style:{display:'grid',overflow:'auto',gap:'2px'}});
 let anchor=null;
 const mode=element('select',{'aria-label':'Scene tool'},[element('option',{value:'paint'},'Paint'),element('option',{value:'select'},'Select'),...['line','rectangle','fill'].map(value=>element('option',{value},value))]);
 mode.addEventListener('change',()=>{anchor=null;info.textContent='Line / rectangle: choose start and end cells. Fill: choose one cell. Protected cells reject the entire edit.';});
 const overlay=element('select',{'aria-label':'World display layer'},['tiles','terrain','height','climate','temperature','moisture','wind','sky','road','permissionId','protected','origin'].map(key=>element('option',{value:key},key)));overlay.addEventListener('change',()=>render(target));
 const level=element('select',{'aria-label':'Authoring level'}),zoom=input({type:'range',min:16,max:96,value:40,'aria-label':'World zoom'}),info=element('output',{role:'status'});
 const levelName=input({'aria-label':'New level name',maxlength:120}),cellSize=input({type:'number',min:0.000001,step:'any',value:1,'aria-label':'Cell size in project units'});
 const addLevel=button('Add authoring level',{onClick:()=>{if(source.edit(target,{type:'frame',sceneId:target.sceneId,id:source.newId(),name:levelName.value,width:Number(width.value),height:Number(height.value),cellSize:Number(cellSize.value)}))levelName.value='';}});
 const structure=element('select',{'aria-label':'Reusable structure'}),px=input({type:'number',value:0,'aria-label':'Placement X'}),py=input({type:'number',value:0,'aria-label':'Placement Y'});
 const place=button('Place structure',{onClick:()=>source.edit(target,{type:'structure-placement',placement:{id:source.newId(),sceneId:target.sceneId,structureId:structure.value,x:Number(px.value),y:Number(py.value)}})});
 const generation=element('output',{role:'status'});let proposal;
 const preview=button('Preview fill empty extent',{onClick:()=>{
  const scene=target.project?.scenes.find(s=>s.id===target.sceneId);if(!scene||!target.brushId)return;
  const frame=gameFrame(scene,target.frameId);if(frame.loaded===false){generation.textContent='This extent is unloaded';return;}
  const indices=frame.cells.flatMap((v,i)=>v===null&&!Object.keys(frame.overrides[i]||{}).length?[i]:[]);
  proposal={target,operation:{type:'generate',sceneId:scene.id,frameId:target.frameId,tileId:target.brushId,indices}};
  generation.textContent='Preview '+scene.name+' / '+target.frameId+': '+indices.length+' empty cells; authored / protected cells excluded.';applyGeneration.disabled=false;
 }});
 const applyGeneration=button('Apply generation preview',{disabled:true,onClick:()=>{if(proposal){source.edit(proposal.target,proposal.operation);proposal=null;applyGeneration.disabled=true;generation.textContent=source.snapshot.message;}}});
 level.addEventListener('change',()=>source.selectFrame(target,level.value));
 // Camera pixel size and authored cellSize are separate. Zoom selects among supplied resolutions.
 zoom.addEventListener('input',()=>{
  const scene=target.project?.scenes.find(s=>s.id===target.sceneId);if(!scene)return;
  const levels=[{id:'base',cellSize:scene.cellSize??1},...scene.frames].sort((a,b)=>b.cellSize-a.cellSize);
  const index=Math.min(levels.length-1,Math.floor((Number(zoom.value)-16)/81*levels.length));
  source.selectFrame(target,levels[index].id);render(target);
 });
 let target;
 const add=button('Add scene',{id:'game-add-scene',onClick:()=>{if(source.edit(target,{type:'scene',id:source.newId(),name:name.value.trim(),width:Number(width.value),height:Number(height.value)}))name.value='';}});
 scenes.addEventListener('change',()=>source.selectScene(target,scenes.value));
 const undo=button('Undo project edit',{onClick:()=>source.undo(target)}),redo=button('Redo project edit',{onClick:()=>source.redo(target)});
 const root=element('section',{className:'section-content'},[element('details',{},[element('summary',{},'World extents'),map]),field('Scene name',name),element('div',{className:'toolbar'},[field('Width',width),field('Height',height),add]),field('Scene',scenes),field('Tool',mode),element('div',{className:'toolbar'},[undo,redo]),field('Display layer',overlay),field('Zoom / active resolution',zoom),field('Authoring level',level),info,placements,element('details',{},[element('summary',{},'Authoring levels and reusable structures'),field('New level name',levelName),field('Cell size',cellSize),addLevel,field('Structure',structure),field('X',px),field('Y',py),place]),element('details',{},[element('summary',{},'Generation preview — uniform fill'),element('p',{},'Fills only known empty, unmodified cells in this extent. No terrain algorithm is assumed.'),preview,applyGeneration,generation]),element('div',{style:{overflow:'auto',maxWidth:'100%'}},grid)]);
 panel.append(root);
 function render(s){
  map.replaceChildren(gameWorldMap(s,source));
  placements.replaceChildren(...(s.project?.placements||[]).filter(v=>v.sceneId===s.sceneId).map(v=>button((s.project.records.find(r=>r.id===v.structureId)?.name||v.structureId)+' @ '+v.x+', '+v.y,{onClick:()=>source.selectPlacement(s,v.id)})));
  if(anchor&&(anchor.target.projectId!==s.projectId||anchor.target.revision!==s.revision||anchor.target.contextTarget!==s.contextTarget))anchor=null;
  undo.disabled=!s.canUndo||s.blocked;redo.disabled=!s.canRedo||s.blocked;
  target=s;add.disabled=!s.project||s.blocked;
  scenes.replaceChildren(...(s.project?.scenes||[]).map(scene=>element('option',{value:scene.id},scene.name)));
  scenes.value=s.sceneId||'';
  const sceneRecord=s.project?.scenes.find(scene=>scene.id===s.sceneId);
  level.replaceChildren(...(sceneRecord?[{id:'base',name:'Base',cellSize:sceneRecord.cellSize??1},...sceneRecord.frames]:[]).map(f=>element('option',{value:f.id},f.name+' · '+f.cellSize+' units')));level.value=s.frameId;
  const selectedStructure=structure.value;
  structure.replaceChildren(...(s.project?.records||[]).filter(r=>r.kind==='structure').map(r=>element('option',{value:r.id},r.name)));if([...structure.options].some(o=>o.value===selectedStructure))structure.value=selectedStructure;
  addLevel.disabled=place.disabled=preview.disabled=!sceneRecord||s.blocked;
  const scene=sceneRecord?gameFrame(sceneRecord,s.frameId):null;
  info.textContent=sceneRecord?'Extent '+sceneRecord.name+' · origin '+(sceneRecord.x??'unknown')+', '+(sceneRecord.y??'unknown')+' · '+(scene?.loaded===false?'unloaded':'loaded')+' · '+(scene?.width||0)+' × '+(scene?.height||0):'No world extent selected';
  grid.replaceChildren();if(!scene){grid.style.minWidth='';return;}
  const byId=new Map(s.project.tiles.map(t=>[t.id,t]));
  grid.style.gridTemplateColumns='repeat('+scene.width+', minmax(38px, 1fr))';
  grid.style.minWidth=(scene.width*Number(zoom.value))+'px';
  for(let i=0;i<scene.cells.length;i++){
   const tile=byId.get(scene.cells[i]),override=scene.overrides[i]||{},label='Cell '+(i%scene.width+1)+', '+(Math.floor(i/scene.width)+1);
   const content=scene.loaded===false?'?':overlay.value!=='tiles'?String(override[overlay.value]??'unknown'):tile?((override.walkable??tile.walkable)?'':'×')+tile.name.slice(0,3):'·';
   grid.append(button(content,{'aria-label':label+': '+(scene.loaded===false?'unloaded':overlay.value!=='tiles'?String(override[overlay.value]??'unknown'):tile?tile.name:'empty'),title:tile?tile.name:'Empty','aria-pressed':String(s.cellIndex===i),'data-cell':String(i),disabled:s.blocked||scene.loaded===false,
    style:{minHeight:'32px',padding:'2px',overflow:'hidden',opacity:tile?1:0.65,position:'relative'},
    onClick:()=>{
     const point={x:i%scene.width,y:Math.floor(i/scene.width)};let ok;
     if(mode.value==='select')ok=source.selectCell(s,sceneRecord.id,i);
     else if(mode.value==='paint')ok=source.edit(s,{type:'paint',sceneId:sceneRecord.id,index:i,tileId:s.brushId,frameId:s.frameId});
     else if(mode.value!=='fill'&&!anchor){anchor={target:s,point};info.textContent='Start selected; choose end cell.';return;}
     else {const start=anchor?.point||point;anchor=null;ok=source.edit(s,{type:'grid-paint',sceneId:sceneRecord.id,frameId:s.frameId,tileId:s.brushId,tool:mode.value,start,end:point});info.textContent=source.snapshot.message;}
     if(ok)grid.querySelector('[data-cell="'+i+'"]')?.focus();
    }
   }));
   // Drawn tile art: the cell shows the pinned artwork instead of the name abbreviation.
   if(thumbnails&&tile?.art&&overlay.value==='tiles'&&scene.loaded!==false){const cell=grid.lastElementChild,art=thumbnails.image(tile.art,{size:30,alt:''});Object.assign(art.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'fill'});cell.textContent='';cell.append(art);if(!(override.walkable??tile.walkable))cell.dataset.blocked='true';}
   if(overlay.value==='tiles')Object.assign(grid.lastElementChild.style,{aspectRatio:'1 / 1',minHeight:'0'});
  }
 }
 const stop=source.subscribe(render);
 return ()=>{stop();root.remove();};
}
