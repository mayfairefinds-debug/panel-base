/** Pure overlay canvas model; geometry is in a 1920×1080 logical space. */
export const CANVAS={width:1920,height:1080};
export const SCENE_NAMES={mystery:'Mystery',bench:'Testing bench',evidence:'Evidence board',verdict:'Verdict'};
export const TYPES={
 brand:'Brand',series:'Series title',stage:'Stage title',case:'Mystery number',item:'Item name',
 test:'Active test',evidence:'Evidence summary',poll:'Audience prediction',
 compare:'Before / after',text:'Text label',box:'Decoration panel',frame:'Antique border',emblem:'Treasure emblem',tagline:'Show motto'
};
export const SCENES=['mystery','bench','evidence','verdict'];
const base=(id,type,x,y,w,h,extra={})=>({id,type,x,y,w,h,z:1,visible:true,text:'',...extra});
export function defaultLayout(){
 return {version:1,activeScene:'mystery',scenes:{
  mystery:[
   base('frame','frame',0,0,1920,1080,{z:0}),
   base('brand','brand',55,46,650,80),
   base('series','series',650,55,650,85),
   base('stage','stage',55,142,820,80),
   base('case','case',1495,65,360,98),
   base('poll','poll',430,830,1060,155),
   base('tagline','tagline',590,1010,740,46)
  ],
  bench:[
   base('frame','frame',0,0,1920,1080,{z:0}),
   base('brand','brand',55,46,650,80),
   base('stage','stage',55,142,820,80),
   base('test','test',65,822,890,190)
  ],
  evidence:[
   base('frame','frame',0,0,1920,1080,{z:0}),
   base('brand','brand',55,46,650,80),
   base('stage','stage',55,142,820,80),
   base('evidence','evidence',65,813,820,200),
   base('compare','compare',1010,804,830,225)
  ],
  verdict:[
   base('frame','frame',0,0,1920,1080,{z:0}),
   base('brand','brand',55,46,650,80),
   base('case','case',1495,65,360,98),
   base('series','series',650,55,650,85),
   base('stage','stage',420,300,1080,130),
   base('poll','poll',420,790,1080,160),
   base('tagline','tagline',460,1000,1000,50)
  ]
 }};
}
const validType=type=>Object.hasOwn(TYPES,type);
const limit=(n,lo,hi,backup)=>Number.isFinite(Number(n))?Math.max(lo,Math.min(hi,Math.round(Number(n)))):backup;
export function sanitizeElement(entry){
 if(!entry||typeof entry!=='object'||!validType(entry.type))return null;
 const id=typeof entry.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(entry.id)?entry.id:'widget';
 const w=limit(entry.w,80,CANVAS.width,320),h=limit(entry.h,40,CANVAS.height,120);
 return {id,type:entry.type,x:limit(entry.x,0,CANVAS.width-w,0),y:limit(entry.y,0,CANVAS.height-h,0),
  w,h,z:limit(entry.z,0,1000,1),visible:entry.visible!==false,
  text:String(entry.text??'').slice(0,240)};
}
export function sanitizeLayout(layout){
 const fallback=defaultLayout();
 if(!layout||layout.version!==1||!layout.scenes)return fallback;
 const scenes={};
 for(const id of SCENES){
  const entries=Array.isArray(layout.scenes[id])?layout.scenes[id]:fallback.scenes[id];
  const seen=new Set();
  scenes[id]=[];
  for(const source of entries.slice(0,40)){
   const e=sanitizeElement(source);if(!e||seen.has(e.id))continue;
   seen.add(e.id);scenes[id].push(e);
  }
 }
 return {version:1,activeScene:SCENES.includes(layout.activeScene)?layout.activeScene:'mystery',scenes};
}
export function addElement(layout,scene,type){
 if(!SCENES.includes(scene)||!validType(type))throw Error('Unknown scene element');
 const current=layout.scenes[scene],id=crypto.randomUUID().replaceAll('-','').slice(0,18);
 const e=base(id,type,600,350,480,140,{z:Math.max(0,...current.map(t=>t.z))+1,text:type==='text'?'New text':type==='box'?'':''});
 return sanitizeLayout({...layout,scenes:{...layout.scenes,[scene]:[...current,e]}});
}
export function elementLabel(e,live){
 switch(e.type){
  case 'frame':return '';
  case 'emblem':return '';
  case 'tagline':return 'We’re not here to be right. We’re here to find out.';
  case 'brand':return live?.display?.brand==='fire'?'MAYFAIRE FIRE':live?.display?.brand==='plain'?'STUDIO':'MAYFAIRE FINDS';
  case 'series':return 'REAL, FAKE, OR WHO KNOWS?';
  case 'stage':return live?.stageLabel||'Show stage';
  case 'case':return live?.title||'MYSTERY #001';
  case 'item':return live?.subtitle||'Mystery item';
  case 'test':return [live?.test?.label||'Current test',live?.test?.reading||'Awaiting test'].join(' · ');
  case 'evidence':return live?.evidence?`${live.evidence.tested} tested · ${live.evidence.inconclusive} inconclusive`:'Evidence board';
  case 'poll':return live?.poll?.choices?.join(' · ')||'Real · Fake · Who Knows?';
  case 'compare':return live?.comparison?`${live.comparison.before} → ${live.comparison.after}`:'Before / After';
  default:return e.text||TYPES[e.type];
 }
}
