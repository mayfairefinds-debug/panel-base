import {gridCells} from './geometry.js';

// Portable RGBA documents; no DOM, storage, game vocabulary or playback clock.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const finite=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const pixel=v=>integer(v,0,0xffffffff);
export function validateSprite(input){
 const d=structuredClone(input);
 if(!d||d.format!=='panelbase-sprite'||d.version!==1||typeof d.name!=='string'||!d.name.trim()||d.name.length>200||!integer(d.width,1,256)||!integer(d.height,1,256)||!Array.isArray(d.frames)||!integer(d.frames.length,1,64)||d.width*d.height*d.frames.length>262144)throw Error('Invalid or oversized sprite document');
 const ids=new Set();
 for(const f of d.frames){
  if(!f||!id(f.id)||ids.has(f.id)||!integer(f.duration,1,60000)||!Array.isArray(f.pixels)||f.pixels.length!==d.width*d.height||Object.keys(f.pixels).length!==f.pixels.length||Array.from(f.pixels).some(v=>!pixel(v)))throw Error('Invalid sprite frame');ids.add(f.id);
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
export function editSprite(input,op){
 const d=validateSprite(input),frame=d.frames.find(f=>f.id===op.frameId);
 if(op.type==='resize'){
  const width=op.width,height=op.height;
  if(!integer(width,1,256)||!integer(height,1,256)||width*height*d.frames.length>262144)throw Error('Canvas dimensions must be 1–256 within the document pixel bound');
  for(const f of d.frames){
   const out=Array(width*height).fill(0);
   for(let y=0;y<d.height;y++)for(let x=0;x<d.width;x++){
    const value=f.pixels[y*d.width+x];
    if(x<width&&y<height)out[y*width+x]=value;
    else if(value!==0)throw Error('Smaller canvas would remove painted pixels. Erase or move them first.');
   }
   f.pixels=out;
  }
  d.width=width;d.height=height;
 }else if(op.type==='paint'){
  if(!frame||!pixel(op.color))throw Error('Choose a frame and RGBA color');
  for(const i of gridCells(d.width,d.height,{tool:op.tool??'line',start:op.start,end:op.end,cells:frame.pixels,maxCells:65536}))frame.pixels[i]=op.color;
 }else if(op.type==='stroke'){
  if(!frame||!pixel(op.color)||!Array.isArray(op.points)||!op.points.length||op.points.length>4096)throw Error('Invalid pixel stroke');
  for(let n=0;n<op.points.length;n++)for(const i of gridCells(d.width,d.height,{tool:'line',start:op.points[Math.max(0,n-1)],end:op.points[n],maxCells:65536}))frame.pixels[i]=op.color;
 }else if(op.type==='add-frame'){
  if(!id(op.id)||d.frames.some(f=>f.id===op.id))throw Error('Frame identity must be unique');
  if(op.copyFrom&&!d.frames.some(f=>f.id===op.copyFrom))throw Error('Unknown copy frame');
  d.frames.push({id:op.id,duration:op.duration??100,pixels:op.copyFrom?[...d.frames.find(f=>f.id===op.copyFrom).pixels]:Array(d.width*d.height).fill(0)});
 }else if(op.type==='frame-duration'){
  if(!frame)throw Error('Unknown frame');frame.duration=op.duration;
 }else if(op.type==='move-frame'){
  const i=d.frames.findIndex(f=>f.id===op.frameId);if(i<0||!integer(op.index,0,d.frames.length-1))throw Error('Invalid frame order');d.frames.splice(op.index,0,...d.frames.splice(i,1));
 }else if(op.type==='delete-frame'){
  if(!frame||d.frames.length===1||d.animation?.baseFrameId===op.frameId)throw Error('Cannot remove the last or animation source frame');d.frames=d.frames.filter(f=>f.id!==op.frameId);
 }else if(op.type==='transform'){
  if(!['rotate','flip-h','flip-v'].includes(op.transform))throw Error('Unknown sprite transform');
  const w=d.width,h=d.height,rotate=op.transform==='rotate';
  for(const f of d.frames){const out=Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const nx=rotate?h-1-y:op.transform==='flip-h'?w-1-x:x,ny=rotate?x:op.transform==='flip-v'?h-1-y:y;out[ny*(rotate?h:w)+nx]=f.pixels[y*w+x];
  }f.pixels=out;}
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
