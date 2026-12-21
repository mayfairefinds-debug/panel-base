import {stack} from '../../atoms/layout.js';
import {element} from '../../atoms/ui.js';
import {button,input,field} from '../../atoms/inputs.js';
import {renderSprite,spriteSheet,editSprite} from '../../core/sprites.js';
import {rasterCanvas,rasterPNG} from '../../platform/sprite-images.js';
import {download} from '../../platform/export.js';

/** Portable content: mount in any existing panel; supplied session owns draft/save. */
export function createSpriteEditor({session}){
 const root=element('section',{'aria-label':'Sprite editor',className:'section-content',style:{minWidth:'0',overflowWrap:'anywhere'}}),status=element('output',{role:'status','aria-live':'polite'}),title=element('p');
 const frame=element('select',{'aria-label':'Sprite frame'}),tool=element('select',{'aria-label':'Pixel tool'},['pencil','erase','line','rectangle','fill'].map(v=>element('option',{value:v},v)));
 const color=input({type:'color',value:'#ff3366','aria-label':'Pixel color'}),zoom=input({type:'range',min:1,max:32,value:12,'aria-label':'Pixel zoom'});
 const x=input({type:'number',min:0,value:0,'aria-label':'Pixel X'}),y=input({type:'number',min:0,value:0,'aria-label':'Pixel Y'});
 const canvas=element('canvas',{'aria-label':'Pixel artwork',tabIndex:0,style:{imageRendering:'pixelated',touchAction:'none',maxWidth:'none',display:'block'}}),viewport=element('div',{style:{overflow:'auto',maxHeight:'360px',maxWidth:'100%'}},canvas);
 let durationModel='',animationModel='',state=session.snapshot,active=state.document.frames[0].id,anchor=null,disposed=false,playTimer=null,time=0;
 const buttons=[];
 const run=fn=>{if(disposed)return;try{fn();}catch(e){status.textContent=e.message;}};
 function edit(op){return session.edit(state.target,op);}
 function paint(point){
  if(disposed||state.saving)return;run(()=>{
   const rgba=tool.value==='erase'?0:((parseInt(color.value.slice(1),16)*256)+255)>>>0;
   if(['line','rectangle'].includes(tool.value)&&!anchor){anchor={point,target:state.target};status.textContent='Start selected; choose end pixel.';return;}
   const start=anchor?.point??point,target=anchor?.target??state.target;anchor=null;
   session.edit(target,{type:'paint',frameId:active,color:rgba,start,end:point,tool:tool.value==='fill'?'fill':tool.value==='rectangle'?'rectangle':'line'});
  });
 }
 const action=(label,fn)=>{const b=button(label,{'data-atom':'button',onClick:()=>run(fn)});buttons.push(b);return b;};
 const duration=input({type:'number',min:1,max:60000,value:100,'aria-label':'Frame duration milliseconds'});
 const undo=action('Undo sprite edit',()=>session.undo(state.target)),redo=action('Redo sprite edit',()=>session.redo(state.target));
 const save=button('Save asset version',{onClick:()=>{if(!disposed)session.save(state.target).catch(e=>{if(!disposed)status.textContent=e.message;});}});buttons.push(save);
 const exportPNG=async mode=>{try{const name=state.document.name,raster=mode==='sprite'?renderSprite(state.document,{frameId:active}):spriteSheet(state.document,{mode});const blob=await rasterPNG(raster);if(!disposed)download(blob,name+'-'+mode+'.png');if(mode!=='sprite'&&!disposed){const {pixels,...manifest}=raster;download(new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'}),name+'-'+mode+'.json');}}catch(e){if(!disposed)status.textContent=e.message;}};
 const backup=action('Download sprite document',()=>download(new Blob([JSON.stringify(state.document)],{type:'application/json'}),state.document.name+'.sprite.json'));
 const restore=input({type:'textarea',rows:3,'aria-label':'Sprite document JSON'});
 const importDoc=action('Apply sprite document draft',()=>session.replace(state.target,JSON.parse(restore.value)));
 const baseFrame=element('select',{'aria-label':'Part animation source frame'}),length=input({type:'number',min:1,max:128,value:8,'aria-label':'Part animation frames'}),step=input({type:'number',min:1,max:60000,value:100,'aria-label':'Animation frame milliseconds'});
 const part=element('select',{'aria-label':'Animation part'}),partName=input({value:'Part','aria-label':'Part name'});
 const rx=input({type:'number',min:0,value:0,'aria-label':'Part rectangle X'}),ry=input({type:'number',min:0,value:0,'aria-label':'Part rectangle Y'}),rw=input({type:'number',min:1,value:1,'aria-label':'Part rectangle width'}),rh=input({type:'number',min:1,value:1,'aria-label':'Part rectangle height'});
 const pivotX=input({type:'number',step:'any',value:0,'aria-label':'Part pivot X'}),pivotY=input({type:'number',step:'any',value:0,'aria-label':'Part pivot Y'});
 const keyTime=input({type:'number',min:0,value:0,'aria-label':'Keyframe index'}),dx=input({type:'number',step:'any',value:0,'aria-label':'Keyframe offset X'}),dy=input({type:'number',step:'any',value:0,'aria-label':'Keyframe offset Y'}),angle=input({type:'number',step:'any',value:0,'aria-label':'Keyframe rotation degrees'});
 const playback=element('select',{'aria-label':'Animation playback mode'},[element('option',{value:'frames'},'Authored frames'),element('option',{value:'parts'},'Part animation')]);
 const timeline=input({type:'range',min:0,max:0,value:0,'aria-label':'Animation preview frame'}),preview=element('canvas',{'aria-label':'Animation preview',style:{imageRendering:'pixelated',maxWidth:'100%'}});
 function drawPreview(){if(playback.value==='parts'&&!state.document.animation){preview.width=preview.height=0;return;}const picture=rasterCanvas(renderSprite(state.document,playback.value==='parts'?{timeFrame:time}:{frameId:state.document.frames[time]?.id??active}));preview.width=picture.width;preview.height=picture.height;preview.getContext('2d').drawImage(picture,0,0);preview.style.width=(picture.width*Number(zoom.value))+'px';}
 function stop(){clearTimeout(playTimer);playTimer=null;}
 function tick(){if(disposed)return;const d=state.document,a=d.animation;if(playback.value==='parts'&&!a)return;const count=playback.value==='parts'?a.length:d.frames.length;time=((time%count)+count)%count;timeline.value=time;drawPreview();playTimer=setTimeout(()=>{time=(time+1)%count;timeline.value=time;tick();},playback.value==='parts'?a.stepMs:d.frames[time].duration);}
 playback.addEventListener('change',()=>{stop();time=0;render(state);});
 timeline.addEventListener('input',()=>{stop();time=Number(timeline.value);drawPreview();});
 let stroke=null;
 const coordinate=e=>{const rect=canvas.getBoundingClientRect();return {x:Math.min(state.document.width-1,Math.max(0,Math.floor((e.clientX-rect.left)/rect.width*state.document.width))),y:Math.min(state.document.height-1,Math.max(0,Math.floor((e.clientY-rect.top)/rect.height*state.document.height)))};};
 function cancelStroke(){if(stroke&&canvas.hasPointerCapture(stroke.pointerId))canvas.releasePointerCapture(stroke.pointerId);stroke=null;}
 canvas.addEventListener('pointerdown',e=>{if(stroke||disposed||e.button!==0||state.saving)return;e.preventDefault();canvas.focus();if(['pencil','erase'].includes(tool.value)){stroke={pointerId:e.pointerId,target:state.target,frameId:active,points:[coordinate(e)],color:tool.value==='erase'?0:((parseInt(color.value.slice(1),16)*256)+255)>>>0};canvas.setPointerCapture(e.pointerId);}else paint(coordinate(e));});
 canvas.addEventListener('pointermove',e=>{if(!stroke||stroke.pointerId!==e.pointerId)return;const point=coordinate(e),last=stroke.points.at(-1);if(last.x===point.x&&last.y===point.y)return;if(stroke.points.length>=4096){cancelStroke();status.textContent='Stroke exceeds the point bound; no draft change.';render(state);return;}stroke.points.push(point);const picture=rasterCanvas(renderSprite(editSprite(state.document,{type:'stroke',...stroke}),{frameId:active}));canvas.getContext('2d').drawImage(picture,0,0);});
 canvas.addEventListener('pointerup',e=>{if(!stroke||stroke.pointerId!==e.pointerId)return;const saved=stroke;saved.points.push(coordinate(e));cancelStroke();run(()=>session.edit(saved.target,{type:'stroke',frameId:saved.frameId,points:saved.points,color:saved.color}));});
 canvas.addEventListener('pointercancel',()=>{cancelStroke();render(state);});
 canvas.addEventListener('keydown',e=>{if(disposed)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();run(()=>e.shiftKey?session.redo(state.target):session.undo(state.target));return;}if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();x.value=Math.max(0,Math.min(state.document.width-1,Number(x.value)+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)));y.value=Math.max(0,Math.min(state.document.height-1,Number(y.value)+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)));status.textContent='Pixel '+x.value+', '+y.value;}else if(e.key==='Enter'||e.key===' '){e.preventDefault();paint({x:Number(x.value),y:Number(y.value)});}else if(e.key==='Escape'&&(anchor||stroke)){e.preventDefault();e.stopPropagation();anchor=null;cancelStroke();render(state);status.textContent='Shape cancelled.';}});
 frame.addEventListener('change',()=>{active=frame.value;anchor=null;render(state);});tool.addEventListener('change',()=>{anchor=null;});zoom.addEventListener('input',()=>render(state));
 const parts=element('details',{},[element('summary',{},'Part animation'),element('p',{},'Parts sample source rectangles. Pivot coordinates are local to each rectangle. Offsets and signed rotation interpolate linearly; later parts composite over earlier parts. Export clips to the document.'),field('Source frame',baseFrame),field('Timeline frames',length),field('Frame time (ms)',step),action('Configure part animation',()=>{edit({type:'animation',frameId:baseFrame.value,length:Number(length.value),stepMs:Number(step.value)});stop();playback.value='parts';time=0;render(state);}),field('Part',part),field('Name',partName),field('Rectangle X',rx),field('Rectangle Y',ry),field('Rectangle width',rw),field('Rectangle height',rh),field('Pivot X',pivotX),field('Pivot Y',pivotY),action('Add animation part',()=>edit({type:'part',part:{id:crypto.randomUUID(),name:partName.value,rect:{x:Number(rx.value),y:Number(ry.value),width:Number(rw.value),height:Number(rh.value)},pivotX:Number(pivotX.value),pivotY:Number(pivotY.value),keys:[]}})),action('Remove animation part',()=>edit({type:'delete-part',partId:part.value})),field('Keyframe',keyTime),field('X offset',dx),field('Y offset',dy),field('Rotation (degrees)',angle),action('Set part keyframe',()=>edit({type:'keyframe',partId:part.value,key:{frame:Number(keyTime.value),x:Number(dx.value),y:Number(dy.value),rotation:Number(angle.value)}})),action('Export part animation sheet',()=>exportPNG('parts'))]);
 root.append(title,field('Frame',frame),field('Tool',tool),field('Color',color),field('Zoom',zoom),field('Pixel X',x),field('Pixel Y',y),action('Apply pixel tool',()=>paint({x:Number(x.value),y:Number(y.value)})),viewport,element('div',{className:'toolbar'},[undo,redo,save]),field('Duration (ms)',duration),action('Set frame duration',()=>edit({type:'frame-duration',frameId:active,duration:Number(duration.value)})),action('Duplicate frame',()=>{const id=crypto.randomUUID();edit({type:'add-frame',id,copyFrom:active,duration:Number(duration.value)});active=id;render(state);}),action('Remove frame',()=>edit({type:'delete-frame',frameId:active})),action('Move frame earlier',()=>edit({type:'move-frame',frameId:active,index:Math.max(0,state.document.frames.findIndex(f=>f.id===active)-1)})),action('Move frame later',()=>edit({type:'move-frame',frameId:active,index:Math.min(state.document.frames.length-1,state.document.frames.findIndex(f=>f.id===active)+1)})),...['rotate','flip-h','flip-v'].map(transform=>action('Transform document '+transform,()=>edit({type:'transform',transform}))),action('Export sprite PNG',()=>exportPNG('sprite')),action('Export frame sheet',()=>exportPNG('frames')),backup,field('Playback mode',playback),field('Preview frame',timeline),preview,action('Play animation',()=>{stop();tick();}),action('Stop animation',stop),element('details',{},[element('summary',{},'Import sprite document draft'),field('Document JSON',restore),importDoc]),parts,status);
 function render(s){
  if(disposed)return;state=s;if(anchor&&anchor.target!==s.target)anchor=null;if(stroke&&stroke.target!==s.target)cancelStroke();
  const d=s.document;if(!d.frames.some(f=>f.id===active))active=d.frames[0].id;
  title.textContent=d.name+' · '+d.width+' × '+d.height+' · '+(s.dirty?'Unsaved draft':'Saved version');status.textContent=s.message;
  const durationKey=active+':'+d.frames.find(f=>f.id===active).duration;if(durationModel!==durationKey){durationModel=durationKey;duration.value=d.frames.find(f=>f.id===active).duration;}
  const animationKey=JSON.stringify(d.animation&&[d.animation.baseFrameId,d.animation.length,d.animation.stepMs]);if(d.animation&&animationKey!==animationModel){animationModel=animationKey;length.value=d.animation.length;step.value=d.animation.stepMs;}x.max=d.width-1;y.max=d.height-1;
  frame.replaceChildren(...d.frames.map((f,i)=>element('option',{value:f.id},(i+1)+' · '+f.duration+' ms')));frame.value=active;
  const old=baseFrame.value;baseFrame.replaceChildren(...d.frames.map((f,i)=>element('option',{value:f.id},'Frame '+(i+1))));baseFrame.value=d.animation?.baseFrameId??(d.frames.some(f=>f.id===old)?old:active);
  const picture=rasterCanvas(renderSprite(d,{frameId:active}));canvas.width=d.width;canvas.height=d.height;canvas.getContext('2d').drawImage(picture,0,0);canvas.style.width=(d.width*Number(zoom.value))+'px';canvas.style.height=(d.height*Number(zoom.value))+'px';canvas.style.background='repeating-conic-gradient(#8884 0% 25%, transparent 0% 50%) 0 / 16px 16px';
  const selected=part.value;part.replaceChildren(...(d.animation?.parts??[]).map(p=>element('option',{value:p.id},p.name)));part.value=d.animation?.parts.some(p=>p.id===selected)?selected:d.animation?.parts[0]?.id||'';
  timeline.max=Math.max(0,(playback.value==='parts'?d.animation?.length??1:d.frames.length)-1);time=Math.min(time,Number(timeline.max));timeline.value=time;keyTime.max=timeline.max;
  for(const b of buttons)b.disabled=s.saving;undo.disabled=s.saving||!s.canUndo;redo.disabled=s.saving||!s.canRedo;
  save.disabled=s.saving||!s.saveAvailable;for(const n of root.querySelectorAll('input,select,textarea'))n.disabled=s.saving;
  drawPreview();
 }
 root.replaceChildren(stack([...root.childNodes],{gap:'8px',style:{minWidth:'0'}}));
 for(const n of root.querySelectorAll('button,input,select,textarea'))n.dataset.atom=n.localName==='button'?'button':n.localName==='select'?'select':n.localName==='textarea'?'textarea':'input';
 for(const n of root.querySelectorAll('[data-ui=field]'))Object.assign(n.style,{display:'grid',gap:'4px',minWidth:'0'});
 const detach=session.subscribe(render);
 root.closeSurfaces=()=>{stop();anchor=null;cancelStroke();if(!disposed)render(state);};root.dispose=()=>{if(disposed)return;disposed=true;stop();cancelStroke();detach();};return root;
}
