import {element} from '../atoms/ui.js';
import {input,select,field} from '../atoms/inputs.js';
import {episodeOverlay} from './investigation-episode.js';
import {CANVAS,TYPES,SCENES,SCENE_NAMES,defaultLayout,sanitizeLayout,addElement,elementLabel} from './studio-layout.js';

const OBS_URL='http://127.0.0.1:4173/merchant/studio-overlay.html';
const scenes=SCENES.map(value=>({value,label:SCENE_NAMES[value]}));
const brands=[{value:'finds',label:'MayFaire Finds'},{value:'fire',label:'MayFaire Fire'},{value:'plain',label:'No branding'}];

/** Studio composition is edited on the canvas or via the existing expandable layer list. */
export function createStudioControl({source,client,onOpenInvestigations=()=>{},onOpenHost=()=>{}}){
 const root=element('section',{className:'merchant-studio-editor','aria-label':'Visual Studio overlay editor'});
 const notice=element('output',{'aria-live':'polite',className:'studio-status'});
 let scope=null,layout=defaultLayout(),brand='finds',selected=null,expanded=null,saveTimer=null,broadcastTimer=null,generation=0,seq=0;
 let menu=null;
 const storageKey=()=>scope?'studio-overlay-layout-v1:'+scope.userId+':'+scope.workspaceId:null;
 const brandKey=()=>scope?'studio-overlay-brand-v1:'+scope.userId+':'+scope.workspaceId:null;
 root.addEventListener('pointerdown',event=>{if(menu&&!menu.contains(event.target))closeMenu();});
 root.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu){event.preventDefault();closeMenu();}});
 const widgets=()=>layout.scenes[layout.activeScene];
 const live=()=>source.state.selected?{...episodeOverlay(source.state.selected.episode),display:{brand}}:{title:'STUDIO',subtitle:'No investigation selected',stageLabel:'Production standby',display:{brand}};
 function closeMenu(){menu?.remove();menu=null;}
 function persist(){
  if(!scope)return;
  try{localStorage.setItem(storageKey(),JSON.stringify(layout));localStorage.setItem(brandKey(),brand);}
  catch{notice.textContent='Unable to cache layout in this browser.';}
  clearTimeout(broadcastTimer);broadcastTimer=setTimeout(()=>void broadcast(),100);
  clearTimeout(saveTimer);saveTimer=setTimeout(()=>void saveRemote(),750);
 }
 async function broadcast(){
  const own=++seq;
  try{
   const overlay={...live(),scene:layout.activeScene,layout,display:{brand}};
   const response=await fetch('/merchant/studio-live',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({overlay})});
   if(!response.ok)throw Error('OBS bridge unavailable');
   if(own===seq)notice.textContent='Live overlay synced';
  }catch{if(own===seq)notice.textContent='OBS bridge unavailable; layout remains saved locally.';}
 }
 async function saveRemote(){
  if(!scope||!client)return;
  const target={...scope},config={layout:structuredClone(layout),brand};
  try{
   await client.call('/studio/layout',{...target,method:'PUT',body:{config}});
   if(scope?.workspaceId===target.workspaceId)notice.textContent='Saved to workspace';
  }catch(error){if(scope?.workspaceId===target.workspaceId)notice.textContent='Local copy kept; cloud save failed: '+error.message;}
 }
 function changeLayout(fn,{renderNow=true}={}){
  layout=sanitizeLayout(fn(layout));persist();if(renderNow)render();
 }
 function patch(id,attributes,{renderNow=true}={}){
  changeLayout(old=>({...old,scenes:{...old.scenes,[old.activeScene]:old.scenes[old.activeScene].map(w=>w.id===id?{...w,...attributes}:w)}}),{renderNow});
 }
 function remove(id){
  changeLayout(old=>({...old,scenes:{...old.scenes,[old.activeScene]:old.scenes[old.activeScene].filter(w=>w.id!==id)}}),{renderNow:false});
  if(selected===id)selected=null;
  if(expanded===id)expanded=null;
  render();
 }
 function add(type,point=null){
  changeLayout(old=>addElement(old,old.activeScene,type),{renderNow:false});
  const item=widgets().at(-1);
  if(item&&point)patch(item.id,{x:point.x-item.w/2,y:point.y-item.h/2},{renderNow:false});
  if(item)selected=expanded=item.id;
  render();
 }
 function duplicate(id){
  const original=widgets().find(w=>w.id===id);if(!original)return;
  changeLayout(old=>addElement(old,old.activeScene,original.type),{renderNow:false});
  const copy=widgets().at(-1);
  patch(copy.id,{...original,id:copy.id,x:original.x+24,y:original.y+24,z:copy.z},{renderNow:false});
  selected=expanded=copy.id;render();
 }
 function menuAt(event,id,canvas){
  event.preventDefault();event.stopPropagation();closeMenu();
  if(id)selected=expanded=id;
  const rect=canvas.getBoundingClientRect();
  const point={x:(event.clientX-rect.left)/rect.width*CANVAS.width,y:(event.clientY-rect.top)/rect.height*CANVAS.height};
  menu=element('div',{className:'studio-context-menu',role:'menu','aria-label':'Overlay actions'});
  const option=(label,run)=>{
   menu.append(element('button',{type:'button',role:'menuitem',onClick:()=>{closeMenu();run();}},label));
  };
  const widget=id?widgets().find(w=>w.id===id):null;
  if(widget){
   option('Edit settings',()=>{expanded=selected=id;render();});
   option('Duplicate',()=>duplicate(id));
   option(widget.visible?'Hide':'Show',()=>patch(id,{visible:!widget.visible}));
   option('Bring forward',()=>patch(id,{z:Math.max(0,...widgets().map(w=>w.z))+1}));
   option('Send backward',()=>patch(id,{z:Math.max(0,widget.z-1)}));
   option('Delete',()=>remove(id));
   menu.append(element('hr'));
  }
  menu.append(element('small',{},'Add layer'));
  for(const [type,label] of Object.entries(TYPES))option(label,()=>add(type,point));
  if(!widget){
   menu.append(element('hr'));
   option('Copy OBS source URL',()=>{void navigator.clipboard?.writeText(OBS_URL).then(()=>notice.textContent='OBS URL copied');});
   option('Open investigations',onOpenInvestigations);
   option('Open host notes',onOpenHost);
   option('Reset scene',()=>{
    if(!confirm('Reset this scene layout?'))return;
    const defaults=defaultLayout().scenes[layout.activeScene];
    changeLayout(old=>({...old,scenes:{...old.scenes,[old.activeScene]:defaults}}));
   });
  }
  root.append(menu);
  const bounds=root.getBoundingClientRect();
  menu.style.left=Math.max(5,Math.min(event.clientX-bounds.left,Math.max(5,bounds.width-menu.offsetWidth-5)))+'px';
  menu.style.top=Math.max(5,Math.min(event.clientY-bounds.top,Math.max(5,bounds.height-menu.offsetHeight-5)))+'px';
  menu.querySelector('[role=menuitem]')?.focus();
 }
 function layerList(){
  const aside=element('aside',{className:'studio-layers','aria-label':'Layers'});
  aside.append(element('strong',{},'Layers'));
  const addSelect=select([{value:'',label:'+ Add layer…'},...Object.entries(TYPES).map(([value,label])=>({value,label}))],{label:'Add layer',value:''});
  addSelect.addEventListener('change',()=>{if(addSelect.value)add(addSelect.value);});
  aside.append(addSelect);
  const list=element('div',{className:'studio-layers-list'});
  for(const w of [...widgets()].sort((a,b)=>b.z-a.z)){
   const item=element('details',{className:'studio-layer-row',open:expanded===w.id,'data-selected':selected===w.id?'true':'false'});
   const summary=element('summary',{title:'Expand layer settings'},(TYPES[w.type]||w.type)+(w.visible?'':' · hidden'));
   item.append(summary);
   summary.addEventListener('click',()=>{selected=w.id;expanded=expanded===w.id?null:w.id;});
   item.addEventListener('toggle',()=>{if(item.open)selected=expanded=w.id;else if(expanded===w.id)expanded=null;});
   const fields=element('div',{className:'studio-layer-fields'});
   const shown=input({type:'checkbox',checked:w.visible,'aria-label':'Show '+TYPES[w.type]});
   shown.addEventListener('change',()=>{patch(w.id,{visible:shown.checked},{renderNow:false});});
   fields.append(element('label',{className:'studio-setting'},[shown,'Visible']));
   if(w.type==='brand'){
    const chooseBrand=select(brands,{label:'Brand',value:brand});
    chooseBrand.addEventListener('change',()=>{brand=chooseBrand.value;persist();render();});
    fields.append(field('Brand',chooseBrand));
   }
   if(['text','box'].includes(w.type)){
    const words=input({value:w.text,maxLength:240,'aria-label':'Text for '+TYPES[w.type]});
    words.addEventListener('change',()=>patch(w.id,{text:words.value},{renderNow:false}));
    fields.append(field('Text',words));
   }
   const dimensions=element('div',{className:'studio-inline-geometry'});
   for(const [label,prop,max] of [['X','x',1920],['Y','y',1080],['W','w',1920],['H','h',1080]]){
    const control=input({type:'number',min:0,max,step:1,value:String(w[prop]),'aria-label':label+' of '+TYPES[w.type]});
    control.addEventListener('change',()=>patch(w.id,{[prop]:Number(control.value)}));
    dimensions.append(field(label,control));
   }
   fields.append(dimensions);
   item.append(fields);list.append(item);
  }
  if(!widgets().length)list.append(element('small',{},'No layers. Use + Add layer or right-click the canvas.'));
  aside.append(list);return aside;
 }
 function render(){
  closeMenu();root.replaceChildren();
  const head=element('header',{className:'studio-editor-toolbar'},[
   element('strong',{},'STUDIO'),
   select(scenes,{label:'Scene',value:layout.activeScene,onChange:event=>{
    const scene=event.currentTarget.value;
    layout={...layout,activeScene:scene};selected=expanded=null;persist();render();
   }})
  ]);
  const shell=element('div',{className:'studio-editor-shell'});
  const layers=layerList();
  const stage=element('div',{className:'studio-canvas-stage'});
  const canvas=element('div',{className:'studio-edit-canvas',role:'region',tabIndex:0,'aria-label':'Overlay canvas. Right-click for menu; Shift F10 for keyboard menu.'});
  canvas.style.aspectRatio='16 / 9';
  canvas.addEventListener('contextmenu',event=>{
   menuAt(event,event.target.closest('.studio-edit-widget')?.dataset.id||null,canvas);
  });
  canvas.addEventListener('keydown',event=>{
   if(event.key==='F10'&&event.shiftKey){
    const rect=canvas.getBoundingClientRect();event.preventDefault();
    menuAt({preventDefault(){},stopPropagation(){},clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2},selected,canvas);
   }
  });
  const state=live();
  for(const w of [...widgets()].sort((a,b)=>a.z-b.z)){
   const widget=element('div',{className:'studio-edit-widget','data-id':w.id,'data-selected':selected===w.id?'true':'false',role:'button',tabIndex:0,'aria-label':TYPES[w.type]});
   widget.hidden=!w.visible;
   widget.style.left=w.x/CANVAS.width*100+'%';
   widget.style.top=w.y/CANVAS.height*100+'%';
   widget.style.width=w.w/CANVAS.width*100+'%';
   widget.style.height=w.h/CANVAS.height*100+'%';
   widget.style.zIndex=String(w.z+1);
   widget.append(element('span',{className:'studio-widget-content'},elementLabel(w,state)));
   const corner=element('span',{className:'studio-widget-resize',title:'Drag to resize'},'◢');
   widget.append(corner);
   widget.addEventListener('click',()=>{if(selected!==w.id){selected=expanded=w.id;render();}});
   widget.addEventListener('keydown',event=>{
    if(event.key==='Enter'){selected=expanded=w.id;render();}
    if(event.key==='Delete'){event.preventDefault();remove(w.id);}
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
     event.preventDefault();const n=event.shiftKey?20:5;
     patch(w.id,{x:w.x+(event.key==='ArrowLeft'?-n:event.key==='ArrowRight'?n:0),
      y:w.y+(event.key==='ArrowUp'?-n:event.key==='ArrowDown'?n:0)});
    }
   });
   const start=(event,resizing=false)=>{
    if(event.button!==0)return;
    event.preventDefault();event.stopPropagation();selected=expanded=w.id;
    const bounds=canvas.getBoundingClientRect(),sx=event.clientX,sy=event.clientY;
    const first={...w},capture=event.currentTarget;
    capture.setPointerCapture(event.pointerId);
    const move=e=>{
     const dx=(e.clientX-sx)/bounds.width*CANVAS.width,dy=(e.clientY-sy)/bounds.height*CANVAS.height;
     const attrs=resizing?{w:first.w+dx,h:first.h+dy}:{x:first.x+dx,y:first.y+dy};
     layout=sanitizeLayout({...layout,scenes:{...layout.scenes,[layout.activeScene]:widgets().map(item=>item.id===w.id?{...first,...attrs}:item)}});
     const value=widgets().find(item=>item.id===w.id);
     if(!value)return;
     widget.style.left=value.x/CANVAS.width*100+'%';widget.style.top=value.y/CANVAS.height*100+'%';
     widget.style.width=value.w/CANVAS.width*100+'%';widget.style.height=value.h/CANVAS.height*100+'%';
     widget.dataset.selected='true';
    };
    const end=()=>{capture.removeEventListener('pointermove',move);capture.removeEventListener('pointerup',end);capture.removeEventListener('pointercancel',end);persist();render();};
    capture.addEventListener('pointermove',move);
    capture.addEventListener('pointerup',end,{once:true});
    capture.addEventListener('pointercancel',end,{once:true});
   };
   widget.addEventListener('pointerdown',event=>{if(event.target!==corner)start(event,false);});
   corner.addEventListener('pointerdown',event=>start(event,true));
   canvas.append(widget);
  }
  stage.append(canvas);
  shell.append(layers,stage);
  root.append(head,shell,notice);
 }
 return Object.freeze({
  node:root,
  connect(value){
   clearTimeout(saveTimer);const token=++generation;
   scope={userId:value.userId,workspaceId:value.workspaceId,accessToken:value.accessToken};selected=expanded=null;
   try{layout=sanitizeLayout(JSON.parse(localStorage.getItem(storageKey())));brand=localStorage.getItem(brandKey())||'finds';}
   catch{layout=defaultLayout();}
   render();void broadcast();
   void client?.call('/studio/layout',{...scope}).then(result=>{
    if(token!==generation||!scope)return;
    if(result.config?.layout){
     layout=sanitizeLayout(result.config.layout);brand=result.config.brand||'finds';render();void broadcast();
    }
   }).catch(error=>{if(token===generation)notice.textContent='Using local layout: '+error.message;});
  },
  update(){render();void broadcast();},
  disconnect(){generation++;clearTimeout(broadcastTimer);clearTimeout(saveTimer);closeMenu();scope=null;selected=expanded=null;layout=defaultLayout();root.replaceChildren();},
  dispose(){generation++;clearTimeout(broadcastTimer);clearTimeout(saveTimer);closeMenu();scope=null;root.replaceChildren();}
 });
}
