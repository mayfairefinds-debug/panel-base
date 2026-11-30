// Game-domain source; independent of panel layout and Merchant data.
export function newGameProject(name, id=crypto.randomUUID()) {
  return validateGameProject({version:1,id,name,tiles:[],scenes:[]});
}
export function validateGameProject(input) {
  const p=structuredClone(input);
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
  const kinds=['region','structure','layer','asset','note','entity','creature','item','skill','specialization','action','effect','recipe','rule','scenario','permission'];
  if(p.records===undefined)p.records=[];
  if(!Array.isArray(p.records)||p.records.length>4000)throw Error('Invalid definition bank');
  const records=new Set();
  for(const r of p.records){
    if(!r||!id(r.id)||records.has(r.id)||!kinds.includes(r.kind)||!label(r.name)||typeof r.description!=='string'||r.description.length>20000||!Array.isArray(r.references)||!r.properties||typeof r.properties!=='object'||Array.isArray(r.properties))throw Error('Invalid definition');
    records.add(r.id);
    if(JSON.stringify(r.properties).length>20000)throw Error('Definition properties too large');
  }
  for(const r of p.records)if(r.references.some(ref=>!records.has(ref)))throw Error('Missing definition reference');
  for(const s of p.scenes){
    if(s.parentId!==undefined&&s.parentId!==null&&!p.records.some(r=>r.id===s.parentId&&['region','structure'].includes(r.kind)))throw Error('Unknown spatial parent');
    if(s.overrides===undefined)s.overrides={};
    if(!s.overrides||typeof s.overrides!=='object'||Array.isArray(s.overrides))throw Error('Invalid cell overrides');
    for(const [key,v] of Object.entries(s.overrides)){
      if(!/^\d+$/.test(key)||Number(key)>=s.cells.length||!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!['walkable','height','terrain','climate','protected'].includes(k))||('walkable' in v&&typeof v.walkable!=='boolean')||('protected' in v&&typeof v.protected!=='boolean')||('height' in v&&!Number.isFinite(v.height))||['terrain','climate'].some(k=>k in v&&typeof v[k]!=='string'))throw Error('Invalid cell properties');
    }
  }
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
    if(!s||!Number.isInteger(operation.index)||operation.index<0||operation.index>=s.cells.length)throw Error('Unknown scene cell');
    s.cells[operation.index]=operation.tileId;
  } else if(operation.type==='cell-properties'){
    const s=p.scenes.find(s=>s.id===operation.sceneId);
    if(!s||!Number.isInteger(operation.index)||operation.index<0||operation.index>=s.cells.length)throw Error('Unknown scene cell');
    s.overrides[operation.index]=structuredClone(operation.properties);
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
  load(){const state=read();observed=state;return state.projects.find(p=>p.id===state.activeId)||null;},
  list(){return current().projects.map(({id,name})=>({id,name}));},
  open(id){const state=current(),p=state.projects.find(p=>p.id===id);if(!p)throw Error('Unknown project');write(state,state.projects,id);return p;},
  save(project){
   const p=validateGameProject(project),state=current(),index=state.projects.findIndex(x=>x.id===p.id);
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
