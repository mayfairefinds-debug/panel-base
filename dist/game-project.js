import {validateGraph} from './core/descriptive-graph.js';
import {GAME_KINDS,validateDefinitionFields} from './game-definitions.js';
// Game-domain source; independent of panel layout and Merchant data.
export function newGameProject(name, id=crypto.randomUUID()) {
  return validateGameProject({version:1,id,name,tiles:[],scenes:[]});
}
export function validateGameProject(input) {
  const p=structuredClone(input);
  let nodes=0;
  function data(value,depth=0){
    if(++nodes>1000000||depth>32)throw Error('Project data exceeds structural bounds');
    if(value===null||typeof value==='string'||typeof value==='boolean')return;
    if(typeof value==='number'){if(!Number.isFinite(value))throw Error('Nonfinite project value');return;}
    if(typeof value!=='object'||!([Object.prototype,null,Array.prototype].includes(Object.getPrototypeOf(value))))throw Error('Project requires JSON-compatible records');
    if(Array.isArray(value)&&(Object.keys(value).length!==value.length||Object.keys(value).some((key,index)=>key!==String(index))))throw Error('Sparse project arrays are invalid');
    for(const entry of Object.values(value))data(entry,depth+1);
  }
  data(p);
  const label=v=>typeof v==='string'&&v.trim().length>0&&v.length<=120;
  const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
  if(!p||p.version!==1||!id(p.id)||!label(p.name)||!Array.isArray(p.tiles)||!Array.isArray(p.scenes)||p.tiles.length>1000||p.scenes.length>1000)throw Error('Invalid game project');
  const tiles=new Set(),scenes=new Set();
  for(const t of p.tiles){
    if(!t||!id(t.id)||tiles.has(t.id)||!label(t.name)||typeof t.walkable!=='boolean')throw Error('Invalid tile definition');
    tiles.add(t.id);
  }
  for(const s of p.scenes){
    if(!s||!id(s.id)||scenes.has(s.id)||!label(s.name)||!Number.isInteger(s.width)||!Number.isInteger(s.height)||s.width<1||s.height<1||s.width>64||s.height>64||!Array.isArray(s.cells)||s.cells.length!==s.width*s.height||Array.from(s.cells).some(t=>t!==null&&!tiles.has(t)))throw Error('Invalid scene or missing tile reference');
    scenes.add(s.id);
  }
  // Additive domain records; older saved projects remain readable.
  const kinds=GAME_KINDS;
  if(p.records===undefined)p.records=[];
  if(!Array.isArray(p.records)||p.records.length>4000)throw Error('Invalid definition bank');
  const records=new Set();
  for(const r of p.records){
    if(!r||!id(r.id)||records.has(r.id)||!kinds.includes(r.kind)||!label(r.name)||typeof r.description!=='string'||r.description.length>20000||!Array.isArray(r.references)||!r.properties||typeof r.properties!=='object'||Array.isArray(r.properties))throw Error('Invalid definition');
    records.add(r.id);
    if(JSON.stringify(r.properties).length>20000)throw Error('Definition properties too large');
  }
  for(const r of p.records){if(r.references.some(ref=>!records.has(ref)))throw Error('Missing definition reference');validateDefinitionFields(r,records);}
  const cellFields={walkable:'boolean',height:'number',terrain:'string',climate:'string',protected:'boolean',wind:'string',sky:'string',moisture:'number',temperature:'number',road:'string',permissionId:'reference',origin:'origin'};
  function validateFrame(s){
    if(!Number.isInteger(s.width)||!Number.isInteger(s.height)||s.width<1||s.height<1||s.width>64||s.height>64||!Array.isArray(s.cells)||s.cells.length!==s.width*s.height||Array.from(s.cells).some(t=>t!==null&&!tiles.has(t)))throw Error('Invalid grid / tile reference');
    if(s.loaded!==undefined&&typeof s.loaded!=='boolean')throw Error('Invalid loaded state');
    if(s.overrides===undefined)s.overrides={};
    if(!s.overrides||typeof s.overrides!=='object'||Array.isArray(s.overrides))throw Error('Invalid cell overrides');
    for(const [key,v] of Object.entries(s.overrides)){
      if(!/^(0|[1-9][0-9]*)$/.test(key)||Number(key)>=s.cells.length||!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid cell properties');
      for(const [k,value] of Object.entries(v)){
        const type=cellFields[k];
        if(!type||type==='number'&&!Number.isFinite(value)||['boolean','string'].includes(type)&&typeof value!==type||type==='reference'&&!p.records.some(r=>r.id===value&&r.kind==='permission')||type==='origin'&&!['manual','generated'].includes(value))throw Error('Invalid cell '+k);
      }
    }
  }
  for(const s of p.scenes){
    if(s.parentId!==undefined&&s.parentId!==null&&!p.records.some(r=>r.id===s.parentId&&['region','structure'].includes(r.kind)))throw Error('Unknown spatial parent');
    if(s.cellSize!==undefined&&(!Number.isFinite(s.cellSize)||s.cellSize<=0))throw Error('Invalid base cell size');
    for(const k of ['x','y','elevation'])if(s[k]!==undefined&&!Number.isFinite(s[k]))throw Error('Invalid scene coordinate');
    validateFrame(s);
    if(s.frames===undefined)s.frames=[];
    if(!Array.isArray(s.frames)||s.frames.length>16)throw Error('Invalid authoring levels');
    const ids=new Set(['base']);
    for(const frame of s.frames){if(!id(frame.id)||ids.has(frame.id)||!label(frame.name)||!Number.isFinite(frame.cellSize)||frame.cellSize<=0)throw Error('Invalid authoring level');ids.add(frame.id);validateFrame(frame);}
  }
  if(p.placements===undefined)p.placements=[];
  if(!Array.isArray(p.placements)||p.placements.length>4000)throw Error('Invalid placements');
  const placements=new Set();
  for(const v of p.placements){
    if(!v||!id(v.id)||placements.has(v.id)||!p.records.some(r=>r.id===v.structureId&&r.kind==='structure')||!scenes.has(v.sceneId)||!Number.isFinite(v.x)||!Number.isFinite(v.y))throw Error('Invalid structure placement');
    placements.add(v.id);
  }
  if(p.graphs===undefined)p.graphs=[];
  if(!Array.isArray(p.graphs)||p.graphs.length>100)throw Error('Invalid graph documents');
  const graphIds=new Set();
  for(const g of p.graphs){validateGraph(g);if(graphIds.has(g.id))throw Error('Duplicate graph document');graphIds.add(g.id);}
  return p;
}
export function editGameProject(project, operation) {
  const p=validateGameProject(project);
  if(operation.type==='tile')p.tiles.push({id:operation.id,name:operation.name,walkable:operation.walkable});
  else if(operation.type==='scene'){
    const {id,name,width,height}=operation;
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>64||height>64)throw Error('Scene dimensions must be 1–64');
    p.scenes.push({id,name,width,height,cells:Array(width*height).fill(null)});
  } else if(operation.type==='paint'){
    const s=p.scenes.find(s=>s.id===operation.sceneId);
    if(!s||!Number.isInteger(operation.index)||operation.index<0||operation.index>=gameFrame(s,operation.frameId).cells.length)throw Error('Unknown scene cell');
    const frame=gameFrame(s,operation.frameId);if(frame.loaded===false)throw Error('Grid is unloaded');
    if(operation.index>=frame.cells.length)throw Error('Unknown frame cell');
    if(frame.overrides[operation.index]?.protected)throw Error('Cell is protected');
    frame.cells[operation.index]=operation.tileId;frame.overrides[operation.index]={...frame.overrides[operation.index],origin:'manual'};
  } else if(operation.type==='cell-properties'){
    const s=p.scenes.find(s=>s.id===operation.sceneId);
    if(!s||!Number.isInteger(operation.index)||operation.index<0||operation.index>=gameFrame(s,operation.frameId).cells.length)throw Error('Unknown scene cell');
    const frame=gameFrame(s,operation.frameId);if(frame.loaded===false||operation.index>=frame.cells.length)throw Error('Unavailable cell');
    frame.overrides[operation.index]=structuredClone(operation.properties);
  } else if(operation.type==='tile-properties'){
    const t=p.tiles.find(t=>t.id===operation.id);if(!t)throw Error('Unknown tile');if(Object.keys(operation.properties).some(k=>!['name','walkable'].includes(k)))throw Error('Tile identity is immutable');Object.assign(t,operation.properties);
  } else if(operation.type==='placement-properties'){
    const v=p.placements.find(v=>v.id===operation.id);if(!v)throw Error('Unknown placement');if(Object.keys(operation.properties).some(k=>!['x','y'].includes(k)))throw Error('Placement identity is immutable');Object.assign(v,operation.properties);
  } else if(operation.type==='frame'){
    const s=p.scenes.find(s=>s.id===operation.sceneId);if(!s)throw Error('Unknown scene');
    const {id,name,width,height,cellSize}=operation;
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>64||height>64)throw Error('Invalid grid size');
    s.frames.push({id,name,width,height,cellSize,loaded:true,cells:Array(width*height).fill(null),overrides:{}});
  } else if(operation.type==='scene-properties'){
    const s=p.scenes.find(s=>s.id===operation.id);if(!s)throw Error('Unknown scene');
    for(const k of ['name','x','y','elevation','cellSize','parentId'])if(k in operation.properties){if(operation.properties[k]===undefined)delete s[k];else s[k]=operation.properties[k];}
  } else if(operation.type==='structure-placement'){
    p.placements.push(structuredClone(operation.placement));
  } else if(operation.type==='generate'){
    if(!p.tiles.some(t=>t.id===operation.tileId))throw Error('Unknown generation tile');
    const s=p.scenes.find(s=>s.id===operation.sceneId);if(!s)throw Error('Unknown scene');
    const frame=gameFrame(s,operation.frameId);if(frame.loaded===false)throw Error('Grid is unloaded');
    if(!Array.isArray(operation.indices)||operation.indices.length>4096)throw Error('Invalid generation extent');
    for(const i of operation.indices){if(!Number.isInteger(i)||i<0||i>=frame.cells.length)throw Error('Invalid generation cell');
      const v=frame.overrides[i];if(frame.cells[i]!==null||v&&Object.keys(v).length)continue;
      frame.cells[i]=operation.tileId;frame.overrides[i]={origin:'generated'};
    }
  } else if(operation.type==='rename'){
    const target=operation.kind==='project'?p:operation.kind==='scene'?p.scenes.find(s=>s.id===operation.id):operation.kind==='tile'?p.tiles.find(t=>t.id===operation.id):null;
    if(!target)throw Error('Unknown record');target.name=operation.name;
  } else if(operation.type==='record'){
    const record=structuredClone(operation.record);
    const i=p.records.findIndex(r=>r.id===record.id);
    if(i<0)p.records.push(record);else p.records[i]=record;
  } else if(operation.type==='placement'){
    const s=p.scenes.find(s=>s.id===operation.sceneId);
    if(!s)throw Error('Unknown scene');s.parentId=operation.parentId;
  } else if(operation.type==='graph'){
    const graph=validateGraph(operation.graph),i=p.graphs.findIndex(g=>g.id===graph.id);
    if(i<0)p.graphs.push(graph);else p.graphs[i]=graph;
  } else if(operation.type==='permission'){
    const t=p.tiles.find(t=>t.id===operation.id);
    if(!t)throw Error('Unknown tile');
    t.walkable=operation.walkable;
  } else throw Error('Unknown operation');
  return validateGameProject(p);
}
// Bounded domain backup, separate from workspace layout and notebook assets.
const MAX_BACKUP=4_000_000;
export function gameProjectBackup(project){
 const text=JSON.stringify({format:'panelbase-game-project',version:1,project:validateGameProject(project)});
 if(text.length>MAX_BACKUP)throw Error('Project exceeds bounded backup size');
 return text;
}
export function readGameProjectBackup(text){
 if(typeof text!=='string'||text.length>MAX_BACKUP)throw Error('Invalid or oversized project backup');
 const data=JSON.parse(text);
 if(!data||data.format!=='panelbase-game-project'||data.version!==1)throw Error('Unsupported project backup');
 return validateGameProject(data.project);
}
// Keep the legacy key readable. New named projects live in one atomic local snapshot.
export function gameProjectRepository(storage=globalThis.localStorage){
 const key='panelbase-game-project-v2',legacy='panelbase-game-project-v1';
 let observed;
 function read(){
  const raw=storage.getItem(key),old=raw===null?storage.getItem(legacy):null;
  const snapshot=raw===null?{version:2,activeId:null,projects:[]}:JSON.parse(raw);
  if(!snapshot||snapshot.version!==2||!Array.isArray(snapshot.projects)||snapshot.projects.length>100)throw Error('Invalid project library');
  const projects=snapshot.projects.map(validateGameProject);
  if(raw===null&&old!==null){const p=validateGameProject(JSON.parse(old));projects.push(p);snapshot.activeId=p.id;}
  if(new Set(projects.map(p=>p.id)).size!==projects.length||(projects.length?!projects.some(p=>p.id===snapshot.activeId):snapshot.activeId!==null))throw Error('Invalid project library references');
  return {raw,old,activeId:snapshot.activeId,projects};
 }
 function current(){
  const state=read();
  if(observed&&(state.raw!==observed.raw||state.old!==observed.old))throw Error('Project library changed; reload before saving');
  return state;
 }
 function write(state,projects,activeId){
  const raw=JSON.stringify({version:2,activeId,projects});
  storage.setItem(key,raw);
  observed={raw,old:null};
 }
 return {
  recoveryBackup(){return JSON.stringify({format:'panelbase-game-library-recovery',version:1,current:storage.getItem(key),legacy:storage.getItem(legacy)});},
  load(){const state=read();observed=state;return state.projects.find(p=>p.id===state.activeId)||null;},
  list(){return current().projects.map(({id,name})=>({id,name}));},
  open(id){const state=current(),p=state.projects.find(p=>p.id===id);if(!p)throw Error('Unknown project');write(state,state.projects,id);return p;},
  create(project){const p=validateGameProject(project),state=current();gameProjectBackup(p);if(state.projects.some(v=>v.id===p.id))throw Error('Project ID already exists; no project replaced');if(state.projects.length>=100)throw Error('Project library is full');write(state,[...state.projects,p],p.id);return p;},
  save(project){
   const p=validateGameProject(project);gameProjectBackup(p);const state=current(),index=state.projects.findIndex(x=>x.id===p.id);
   if(index<0&&state.projects.length>=100)throw Error('Project library is full');
   const projects=state.projects.slice();if(index<0)projects.push(p);else projects[index]=p;
   write(state,projects,p.id);return p;
  },
  importBackup(text){
   const p=readGameProjectBackup(text),state=current();
   if(state.projects.some(x=>x.id===p.id))throw Error('Project ID already exists; existing project was not replaced');
   if(state.projects.length>=100)throw Error('Project library is full');
   write(state,[...state.projects,p],p.id);return p;
  }
 };
}

export function gameFrame(scene,id='base'){const frame=!id||id==='base'?scene:scene?.frames?.find(f=>f.id===id);if(!frame)throw Error('Unknown authoring level');return frame;}
