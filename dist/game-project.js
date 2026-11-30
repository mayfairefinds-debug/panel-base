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
    if(!id(t.id)||tiles.has(t.id)||!label(t.name)||typeof t.walkable!=='boolean')throw Error('Invalid tile definition');
    tiles.add(t.id);
  }
  for(const s of p.scenes){
    if(!id(s.id)||scenes.has(s.id)||!label(s.name)||!Number.isInteger(s.width)||!Number.isInteger(s.height)||s.width<1||s.height<1||s.width>64||s.height>64||!Array.isArray(s.cells)||s.cells.length!==s.width*s.height||s.cells.some(t=>t!==null&&!tiles.has(t)))throw Error('Invalid scene or missing tile reference');
    scenes.add(s.id);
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
  } else if(operation.type==='permission'){
    const t=p.tiles.find(t=>t.id===operation.id);
    if(!t)throw Error('Unknown tile');
    t.walkable=operation.walkable;
  } else throw Error('Unknown operation');
  return validateGameProject(p);
}
// Separate local key; failed writes retain the previous committed snapshot.
export function gameProjectRepository(storage=globalThis.localStorage){
  const key='panelbase-game-project-v1';
  return {
    load(){const raw=storage.getItem(key);return raw===null?null:validateGameProject(JSON.parse(raw));},
    save(project){const p=validateGameProject(project);storage.setItem(key,JSON.stringify(p));return p;}
  };
}
