import {gridCells} from './geometry.js';
import {shiftPixels} from './pixel-tools.js';

// Portable RGBA documents; no DOM, storage, game vocabulary or playback clock.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const finite=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const pixel=v=>integer(v,0,0xffffffff);
export function validateSprite(input){
 const d=structuredClone(input);
 if(!d||d.format!=='panelbase-sprite'||d.version!==1||typeof d.name!=='string'||!d.name.trim()||d.name.length>200||!integer(d.width,1,256)||!integer(d.height,1,256)||!Array.isArray(d.frames)||!integer(d.frames.length,1,64)||d.width*d.height*d.frames.length>262144)throw Error('Invalid or oversized sprite document');
 const ids=new Set(),plane=v=>Array.isArray(v)&&v.length===d.width*d.height&&Object.keys(v).length===v.length&&!Array.from(v).some(p=>!pixel(p));
 if(d.layers!==undefined){
  // Optional layers: each frame keeps one plane per layer; frame.pixels is always the derived visible composite.
  if(!Array.isArray(d.layers)||!integer(d.layers.length,1,8)||d.width*d.height*d.frames.length*d.layers.length>1048576)throw Error('Invalid or oversized sprite layers');
  const layerIds=new Set();
  for(const l of d.layers){if(!l||!id(l.id)||layerIds.has(l.id)||typeof l.name!=='string'||!l.name.trim()||l.name.length>120||typeof l.visible!=='boolean')throw Error('Invalid sprite layer');layerIds.add(l.id);}
  for(const f of d.frames){if(!f||!Array.isArray(f.layers)||f.layers.length!==d.layers.length||!f.layers.every(plane))throw Error('Invalid sprite frame layers');f.pixels=composite(d.layers,f.layers,d.width*d.height);}
 }
 for(const f of d.frames){
  if(!f||!id(f.id)||ids.has(f.id)||!integer(f.duration,1,60000)||!plane(f.pixels)||d.layers===undefined&&f.layers!==undefined)throw Error('Invalid sprite frame');ids.add(f.id);
 }
 if(d.animation!==null){
  const a=d.animation;
  if(!a||!ids.has(a.baseFrameId)||!integer(a.length,1,128)||a.length*d.width*d.height>262144||!integer(a.stepMs,1,60000)||!Array.isArray(a.parts)||a.parts.length>16)throw Error('Invalid part animation');
  const parts=new Set();
  for(const p of a.parts){
   const r=p?.rect;
   if(!p||!id(p.id)||parts.has(p.id)||typeof p.name!=='string'||p.name.length>200||!r||!integer(r.x,0,d.width-1)||!integer(r.y,0,d.height-1)||!integer(r.width,1,d.width-r.x)||!integer(r.height,1,d.height-r.y)||!finite(p.pivotX,0,r.width-1)||!finite(p.pivotY,0,r.height-1)||!Array.isArray(p.keys)||p.keys.length>128)throw Error('Invalid animation part');
   parts.add(p.id);let last=-1;
   for(const k of p.keys){if(!integer(k.frame,0,a.length-1)||k.frame<=last||!finite(k.x,-4096,4096)||!finite(k.y,-4096,4096)||!finite(k.rotation,-36000,36000))throw Error('Invalid or duplicate keyframe');last=k.frame;}
  }
 }
 return d;
}
export function newSprite(name,width=16,height=16){if(!integer(width,1,256)||!integer(height,1,256))throw Error('Sprite dimensions must be 1–256');return validateSprite({format:'panelbase-sprite',version:1,name,width,height,frames:[{id:'frame-1',duration:100,pixels:Array(width*height).fill(0)}],animation:null});}
// Pixel planes edited by an operation: every layer plane when layered, otherwise the frame pixels.
const planes=(d,f)=>d.layers?f.layers:[f.pixels];
function setPlanes(d,f,next){if(d.layers)f.layers=next;else f.pixels=next[0];}
function targetPlane(d,frame,layerId){
 if(!d.layers)return frame.pixels;
 const i=layerId==null?0:d.layers.findIndex(l=>l.id===layerId);if(i<0)throw Error('Unknown layer');return frame.layers[i];
}
function ensureLayers(d){if(d.layers)return;d.layers=[{id:'layer-1',name:'Layer 1',visible:true}];for(const f of d.frames)f.layers=[[...f.pixels]];}
function layerIndex(d,layerId){ensureLayers(d);const i=d.layers.findIndex(l=>l.id===layerId);if(i<0)throw Error('Unknown layer');return i;}
export function editSprite(input,op){
 const d=validateSprite(input),frame=d.frames.find(f=>f.id===op.frameId);
 if(op.type==='resize'){
  const width=op.width,height=op.height;
  if(!integer(width,1,256)||!integer(height,1,256)||width*height*d.frames.length*(d.layers?.length??1)>(d.layers?1048576:262144)||width*height*d.frames.length>262144)throw Error('Canvas dimensions must be 1–256 within the document pixel bound');
  for(const f of d.frames){
   setPlanes(d,f,planes(d,f).map(source=>{
    const out=Array(width*height).fill(0);
    for(let y=0;y<d.height;y++)for(let x=0;x<d.width;x++){
     const value=source[y*d.width+x];
     if(x<width&&y<height)out[y*width+x]=value;
     else if(value!==0)throw Error('Smaller canvas would remove painted pixels. Erase or move them first.');
    }
    return out;
   }));
   if(d.layers)f.pixels=Array(width*height).fill(0);
  }
  d.width=width;d.height=height;
 }else if(op.type==='paint'){
  if(!frame||!pixel(op.color))throw Error('Choose a frame and RGBA color');
  const target=targetPlane(d,frame,op.layerId);
  for(const i of gridCells(d.width,d.height,{tool:op.tool??'line',start:op.start,end:op.end,cells:target,maxCells:65536}))target[i]=op.color;
 }else if(op.type==='stroke'){
  if(!frame||!pixel(op.color)||!Array.isArray(op.points)||!op.points.length||op.points.length>4096)throw Error('Invalid pixel stroke');
  const target=targetPlane(d,frame,op.layerId);
  for(let n=0;n<op.points.length;n++)for(const i of gridCells(d.width,d.height,{tool:'line',start:op.points[Math.max(0,n-1)],end:op.points[n],maxCells:65536}))target[i]=op.color;
 }else if(op.type==='set-pixels'){
  // Generic write used by brush stamps, shapes, text, pattern, wand fills and paste: [[index, rgba], ...].
  if(!frame||!Array.isArray(op.cells)||op.cells.length>65536)throw Error('Invalid pixel cells');
  const target=targetPlane(d,frame,op.layerId),size=d.width*d.height;
  for(const cell of op.cells){if(!Array.isArray(cell)||!integer(cell[0],0,size-1)||!pixel(cell[1]))throw Error('Invalid pixel cell');}
  for(const [i,v] of op.cells)target[i]=v;
 }else if(op.type==='shift'){
  if(!frame||!integer(op.dx,-256,256)||!integer(op.dy,-256,256))throw Error('Invalid pixel shift');
  const target=targetPlane(d,frame,op.layerId),moved=shiftPixels(target,d.width,d.height,op.dx,op.dy);target.splice(0,target.length,...moved);
 }else if(op.type==='add-frame'){
  if(!id(op.id)||d.frames.some(f=>f.id===op.id))throw Error('Frame identity must be unique');
  if(op.copyFrom&&!d.frames.some(f=>f.id===op.copyFrom))throw Error('Unknown copy frame');
  const source=op.copyFrom?d.frames.find(f=>f.id===op.copyFrom):null,blank=()=>Array(d.width*d.height).fill(0);
  const added={id:op.id,duration:op.duration??100,pixels:source?[...source.pixels]:blank()};
  if(d.layers)added.layers=source?source.layers.map(p=>[...p]):d.layers.map(blank);
  const at=Number.isInteger(op.index)?Math.max(0,Math.min(d.frames.length,op.index)):d.frames.length;
  d.frames.splice(at,0,added);
 }else if(op.type==='all-frame-durations'){
  if(!integer(op.duration,1,60000))throw Error('Frame duration must be 1–60000 ms');for(const f of d.frames)f.duration=op.duration;
 }else if(op.type==='add-layer'){
  ensureLayers(d);if(!id(op.id)||d.layers.some(l=>l.id===op.id))throw Error('Layer identity must be unique');if(d.layers.length>=8)throw Error('Use at most 8 layers');
  const at=Number.isInteger(op.index)?Math.max(0,Math.min(d.layers.length,op.index)):d.layers.length;
  d.layers.splice(at,0,{id:op.id,name:String(op.name||'Layer '+(d.layers.length+1)).slice(0,120),visible:true});
  for(const f of d.frames)f.layers.splice(at,0,Array(d.width*d.height).fill(0));
 }else if(op.type==='delete-layer'){
  const i=layerIndex(d,op.layerId);if(d.layers.length===1)throw Error('Keep at least one layer');
  d.layers.splice(i,1);for(const f of d.frames)f.layers.splice(i,1);
 }else if(op.type==='rename-layer'){
  const i=layerIndex(d,op.layerId);d.layers[i].name=String(op.name??'').slice(0,120);
 }else if(op.type==='layer-visibility'){
  const i=layerIndex(d,op.layerId);if(typeof op.visible!=='boolean')throw Error('Layer visibility must be true or false');d.layers[i].visible=op.visible;
 }else if(op.type==='move-layer'){
  const i=layerIndex(d,op.layerId);if(!integer(op.index,0,d.layers.length-1))throw Error('Invalid layer order');
  d.layers.splice(op.index,0,...d.layers.splice(i,1));for(const f of d.frames)f.layers.splice(op.index,0,...f.layers.splice(i,1));
 }else if(op.type==='merge-layer-down'){
  const i=layerIndex(d,op.layerId);if(i===0)throw Error('No layer below to merge into');
  for(const f of d.frames){const top=f.layers[i],below=f.layers[i-1];for(let p=0;p<below.length;p++)below[p]=over(top[p],below[p]);f.layers.splice(i,1);}
  d.layers.splice(i,1);
 }else if(op.type==='frame-duration'){
  if(!frame)throw Error('Unknown frame');frame.duration=op.duration;
 }else if(op.type==='move-frame'){
  const i=d.frames.findIndex(f=>f.id===op.frameId);if(i<0||!integer(op.index,0,d.frames.length-1))throw Error('Invalid frame order');d.frames.splice(op.index,0,...d.frames.splice(i,1));
 }else if(op.type==='delete-frame'){
  if(!frame||d.frames.length===1||d.animation?.baseFrameId===op.frameId)throw Error('Cannot remove the last or animation source frame');d.frames=d.frames.filter(f=>f.id!==op.frameId);
 }else if(op.type==='transform'){
  if(!['rotate','flip-h','flip-v'].includes(op.transform))throw Error('Unknown sprite transform');
  const w=d.width,h=d.height,rotate=op.transform==='rotate';
  for(const f of d.frames){setPlanes(d,f,planes(d,f).map(source=>{const out=Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const nx=rotate?h-1-y:op.transform==='flip-h'?w-1-x:x,ny=rotate?x:op.transform==='flip-v'?h-1-y:y;out[ny*(rotate?h:w)+nx]=source[y*w+x];
  }return out;}));if(d.layers)f.pixels=Array(w*h).fill(0);}
  if(d.animation)for(const p of d.animation.parts){const r={...p.rect},px=p.pivotX,py=p.pivotY;
   if(rotate){p.rect={x:h-r.y-r.height,y:r.x,width:r.height,height:r.width};p.pivotX=r.height-1-py;p.pivotY=px;}
   else if(op.transform==='flip-h'){p.rect.x=w-r.x-r.width;p.pivotX=r.width-1-px;}
   else{p.rect.y=h-r.y-r.height;p.pivotY=r.height-1-py;}
   p.keys=p.keys.map(k=>({...k,x:rotate?-k.y:op.transform==='flip-h'?-k.x:k.x,y:rotate?k.x:op.transform==='flip-v'?-k.y:k.y,rotation:rotate?k.rotation:-k.rotation}));
  }
  if(rotate){d.width=h;d.height=w;}
 }else if(op.type==='animation'){
  if(!frame)throw Error('Choose an animation source frame');
  if(d.animation&&(d.animation.baseFrameId!==frame.id||op.length<Math.max(0,...d.animation.parts.flatMap(p=>p.keys.map(k=>k.frame)))+1))throw Error('Keep the source and all authored keyframes');
  d.animation={baseFrameId:frame.id,length:op.length,stepMs:op.stepMs,parts:d.animation?.parts??[]};
 }else if(op.type==='part'){
  if(!d.animation)throw Error('Configure part animation first');const p=structuredClone(op.part),i=d.animation.parts.findIndex(v=>v.id===p.id);
  if(i<0)d.animation.parts.push(p);else d.animation.parts[i]=p;
 }else if(op.type==='keyframe'){
  const p=d.animation?.parts.find(p=>p.id===op.partId);if(!p)throw Error('Choose a part');
  p.keys=[...p.keys.filter(k=>k.frame!==op.key.frame),structuredClone(op.key)].sort((a,b)=>a.frame-b.frame);
 }else if(op.type==='delete-part'){
  if(!d.animation?.parts.some(p=>p.id===op.partId))throw Error('Unknown part');d.animation.parts=d.animation.parts.filter(p=>p.id!==op.partId);
 }else throw Error('Unknown sprite edit');
 return validateSprite(d);
}
export function partState(keys,frame){
 if(!Number.isFinite(frame))throw Error('Invalid animation time');
 if(!keys.length)return {x:0,y:0,rotation:0};
 if(frame<=keys[0].frame)return {...keys[0]};if(frame>=keys.at(-1).frame)return {...keys.at(-1)};
 const end=keys.findIndex(k=>k.frame>=frame),a=keys[end-1],b=keys[end],t=(frame-a.frame)/(b.frame-a.frame);
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,rotation:a.rotation+(b.rotation-a.rotation)*t};
}
function composite(layers,planes,size){
 const out=Array(size).fill(0);
 for(let l=0;l<layers.length;l++){if(!layers[l].visible)continue;const p=planes[l];for(let i=0;i<size;i++)if(p[i])out[i]=over(p[i],out[i]);}
 return out;
}
function over(source,dest){
 const a=(source&255)/255,b=(dest&255)/255;if(!a)return dest;if(a===1)return source;
 const out=a+b*(1-a),c=shift=>Math.round((((source>>>shift)&255)*a+((dest>>>shift)&255)*b*(1-a))/out);
 return ((c(24)<<24)|(c(16)<<16)|(c(8)<<8)|Math.round(out*255))>>>0;
}
export function renderSprite(input,{frameId,timeFrame}={}){
 const d=validateSprite(input);
 if(timeFrame===undefined){const f=d.frames.find(f=>f.id===frameId)??(!frameId?d.frames[0]:null);if(!f)throw Error('Unknown render frame');return {width:d.width,height:d.height,pixels:[...f.pixels]};}
 const a=d.animation;if(!a||!integer(timeFrame,0,a.length-1))throw Error('Animation frame outside bounds');
 const base=d.frames.find(f=>f.id===a.baseFrameId).pixels,out=[...base];
 for(const p of a.parts)for(let y=p.rect.y;y<p.rect.y+p.rect.height;y++)for(let x=p.rect.x;x<p.rect.x+p.rect.width;x++)out[y*d.width+x]=0;
 // Inverse nearest-neighbor sampling avoids holes when rotating small pixel parts.
 for(const p of a.parts){const s=partState(p.keys,timeFrame),r=p.rect,angle=s.rotation*Math.PI/180,c=Math.cos(angle),sin=Math.sin(angle),px=r.x+p.pivotX,py=r.y+p.pivotY;
  for(let y=0;y<d.height;y++)for(let x=0;x<d.width;x++){
   const dx=x-px-s.x,dy=y-py-s.y,sx=Math.round(px+dx*c+dy*sin),sy=Math.round(py-dx*sin+dy*c);
   if(sx<r.x||sy<r.y||sx>=r.x+r.width||sy>=r.y+r.height)continue;
   const i=y*d.width+x;out[i]=over(base[sy*d.width+sx],out[i]);
  }
 }
 return {width:d.width,height:d.height,pixels:out};
}
export function spriteSheet(input,{mode='frames',columns}={}){
 const d=validateSprite(input),count=mode==='parts'?d.animation?.length:mode==='frames'?d.frames.length:0;
 if(!count)throw Error('Choose frame or configured part animation export');columns??=count;
 if(!integer(columns,1,count))throw Error('Invalid sheet columns');
 const width=d.width*columns,height=d.height*Math.ceil(count/columns);if(width*height>524288)throw Error('Animation sheet exceeds bounds');
 const pixels=Array(width*height).fill(0),frames=[];
 for(let i=0;i<count;i++){
  const rendered=renderSprite(d,mode==='parts'?{timeFrame:i}:{frameId:d.frames[i].id}),x=(i%columns)*d.width,y=Math.floor(i/columns)*d.height;
  for(let row=0;row<d.height;row++)for(let col=0;col<d.width;col++)pixels[(y+row)*width+x+col]=rendered.pixels[row*d.width+col];
  frames.push({id:mode==='parts'?'time-'+i:d.frames[i].id,x,y,width:d.width,height:d.height,duration:mode==='parts'?d.animation.stepMs:d.frames[i].duration});
 }
 return {format:'panelbase-sprite-sheet',version:1,width,height,pixels,frames};
}
