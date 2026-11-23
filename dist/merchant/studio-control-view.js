import {element} from '../atoms/ui.js';
import {button,input,select,field} from '../atoms/inputs.js';
import {episodeOverlay} from './investigation-episode.js';
import {CANVAS,TYPES,SCENES,SCENE_NAMES,defaultLayout,sanitizeLayout,addElement,elementLabel} from './studio-layout.js';

const OBS_URL='http://127.0.0.1:4173/merchant/studio-overlay.html';
const numberField=(name,value,min,max)=>field(name,input({type:'number',min,max,step:1,value:String(value),'aria-label':name}));
export function createStudioControl({source,client,onOpenInvestigations=()=>{},onOpenHost=()=>{}}){
 const root=element('section',{className:'merchant-studio-editor','aria-label':'Visual Studio overlay editor'});
 let scope=null,layout=defaultLayout(),selected=null,mode='edit',brand='finds',saveTimer=null,loadingGeneration=0;
 const notice=element('output',{'aria-live':'polite',className:'studio-status'});
 const key=()=>scope?'studio-overlay-layout-v1:'+scope.userId+':'+scope.workspaceId:null;
 const brandKey=()=>scope?'studio-overlay-brand-v1:'+scope.userId+':'+scope.workspaceId:null;
 const active=()=>layout.scenes[layout.activeScene];
 const getSelected=()=>active().find(w=>w.id===selected);
 const currentLive=()=>source.state.selected?{...episodeOverlay(source.state.selected.episode),display:{brand}}:{title:'STUDIO',subtitle:'No investigation selected',stageLabel:'Production standby',display:{brand}};
 let pending=null,seq=0;
 async function broadcast(){
  const own=++seq,live=currentLive();
  const presentation={...live,scene:layout.activeScene,display:{...live.display,brand},layout};
  try{
   const response=await fetch('/merchant/studio-live',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({overlay:presentation})});
   if(!response.ok)throw Error('local OBS server unavailable');
   if(own===seq)notice.textContent='Live overlay synced';
  }catch{if(own===seq)notice.textContent='Saved locally. OBS bridge unavailable on this host.';}
 }
 function publish(){
  if(scope)try{localStorage.setItem(key(),JSON.stringify(layout));localStorage.setItem(brandKey(),brand);}catch{notice.textContent='Unable to cache layout in this browser.';}
  clearTimeout(pending);pending=setTimeout(()=>void broadcast(),100);
  clearTimeout(saveTimer);saveTimer=setTimeout(()=>void saveRemote(),650);
 }
 async function saveRemote(){
  if(!scope||!client)return;
  const snapshot={layout:structuredClone(layout),brand},target={...scope};
  try{await client.call('/studio/layout',{...target,method:'PUT',body:{config:snapshot}});
   if(scope?.workspaceId===target.workspaceId)notice.textContent='Layout saved to Supabase.';
  }catch(error){if(scope?.workspaceId===target.workspaceId)notice.textContent='Layout cached locally. Supabase save failed: '+error.message;}
 }
 function alterElement(id,patch,{renderAll=true}={}){
  layout=sanitizeLayout({...layout,scenes:{...layout.scenes,[layout.activeScene]:active().map(w=>w.id===id?{...w,...patch}:w)}});
  publish();if(renderAll)render();
 }
 function setScene(scene){if(!SCENES.includes(scene))return;layout={...layout,activeScene:scene};selected=null;publish();render();}
 function render(){
  root.replaceChildren();
  const toolbar=element('header',{className:'studio-editor-toolbar'},[
   element('strong',{},'STUDIO · Overlay canvas'),
   element('div',{className:'studio-editor-actions'},[
    button(mode==='edit'?'Editing · switch to Preview':'Preview · switch to Edit',{onClick:()=>{mode=mode==='edit'?'preview':'edit';render();}}),
    button('Investigations',{onClick:onOpenInvestigations}),
    button('Host notes',{onClick:onOpenHost}),
    button('Copy OBS URL',{onClick:()=>navigator.clipboard?.writeText(OBS_URL).then(()=>notice.textContent='OBS URL copied').catch(()=>notice.textContent='Copy failed')})
   ])
  ]);
  const tabs=element('nav',{className:'studio-scene-tabs','aria-label':'Graphic scenes'},SCENES.map(scene=>button(SCENE_NAMES[scene],{
   'aria-pressed':layout.activeScene===scene,
   variant:layout.activeScene===scene?'primary':'default',
   onClick:()=>setScene(scene)
  })));
  const shell=element('div',{className:'studio-editor-shell'});
  const palette=element('aside',{className:'studio-palette'},[
   element('strong',{},'ELEMENTS'),
   element('small',{},'Click to add. Drag elements on the canvas to position them.'),
   ...Object.entries(TYPES).map(([type,label])=>button('+ '+label,{
    draggable:mode==='edit',
    onDragStart:event=>{if(mode==='edit')event.dataTransfer.setData('application/x-studio-widget',type);},
    onClick:()=>{
     layout=addElement(layout,layout.activeScene,type);selected=active().at(-1).id;publish();render();
    },disabled:mode!=='edit'
   }))
  ]);
  const stage=element('div',{className:'studio-canvas-stage'});
  const canvas=element('div',{className:'studio-edit-canvas',role:'region','aria-label':'Drag and resize OBS overlay elements'});
  canvas.style.aspectRatio='16 / 9';
  canvas.style.position='relative';
  canvas.style.width='100%';
  canvas.style.overflow='hidden';
  canvas.style.background='linear-gradient(145deg,#09191b,#1a3234)';
  canvas.style.border='1px solid #627371';
  canvas.addEventListener('dragover',event=>{if(mode==='edit'&&event.dataTransfer.types.includes('application/x-studio-widget'))event.preventDefault();});
  canvas.addEventListener('drop',event=>{
   if(mode!=='edit')return;
   const type=event.dataTransfer.getData('application/x-studio-widget');
   if(!Object.hasOwn(TYPES,type))return;
   event.preventDefault();
   const rect=canvas.getBoundingClientRect();
   layout=addElement(layout,layout.activeScene,type);
   const latest=active().at(-1);
   const x=(event.clientX-rect.left)/rect.width*CANVAS.width-latest.w/2;
   const y=(event.clientY-rect.top)/rect.height*CANVAS.height-latest.h/2;
   layout=sanitizeLayout({...layout,scenes:{...layout.scenes,[layout.activeScene]:active().map(w=>w.id===latest.id?{...w,x,y}:w)}});
   selected=latest.id;publish();render();
  });
  const live=currentLive();
  for(const widget of [...active()].sort((a,b)=>a.z-b.z)){
   const wrapper=element('div',{className:'studio-edit-widget','data-selected':widget.id===selected?'true':'false',role:'button',tabIndex:0,'aria-label':TYPES[widget.type]});
   wrapper.style.left=(widget.x/CANVAS.width*100)+'%';wrapper.style.top=(widget.y/CANVAS.height*100)+'%';
   wrapper.style.width=(widget.w/CANVAS.width*100)+'%';wrapper.style.height=(widget.h/CANVAS.height*100)+'%';
   wrapper.style.zIndex=String(widget.z+1);
   wrapper.hidden=!widget.visible;
   wrapper.append(element('span',{className:'studio-widget-content'},elementLabel(widget,live)));
   if(mode==='edit'){
    wrapper.addEventListener('click',()=>{if(selected!==widget.id){selected=widget.id;render();}});
    wrapper.addEventListener('keydown',event=>{
     if(event.key==='Enter'){selected=widget.id;render();}
     if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault();const delta=event.shiftKey?20:5;
      alterElement(widget.id,{x:widget.x+(event.key==='ArrowLeft'?-delta:event.key==='ArrowRight'?delta:0),y:widget.y+(event.key==='ArrowUp'?-delta:event.key==='ArrowDown'?delta:0)});
     }
    });
    const handle=element('span',{className:'studio-widget-resize',title:'Drag to resize','aria-hidden':'true'},'◢');
    wrapper.append(handle);
    const pointer=(event,resize=false)=>{
     if(event.button!==0)return;
     event.preventDefault();event.stopPropagation();
     selected=widget.id;
     const bounds=canvas.getBoundingClientRect(),sx=event.clientX,sy=event.clientY;
     const original={...widget};
     const capture=event.currentTarget;capture.setPointerCapture(event.pointerId);
     const move=e=>{
      const dx=(e.clientX-sx)/bounds.width*CANVAS.width,dy=(e.clientY-sy)/bounds.height*CANVAS.height;
      const patch=resize?{w:original.w+dx,h:original.h+dy}:{x:original.x+dx,y:original.y+dy};
      const next={...original,...patch};
      const safe=sanitizeLayout({...layout,scenes:{...layout.scenes,[layout.activeScene]:active().map(w=>w.id===widget.id?next:w)}});
      const updated=safe.scenes[layout.activeScene].find(w=>w.id===widget.id);
      if(!updated)return;
      wrapper.style.left=updated.x/CANVAS.width*100+'%';wrapper.style.top=updated.y/CANVAS.height*100+'%';
      wrapper.style.width=updated.w/CANVAS.width*100+'%';wrapper.style.height=updated.h/CANVAS.height*100+'%';
      wrapper.dataset.selected='true';layout=safe;
     };
     const up=()=>{capture.removeEventListener('pointermove',move);capture.removeEventListener('pointerup',up);capture.removeEventListener('pointercancel',up);publish();render();};
     capture.addEventListener('pointermove',move);capture.addEventListener('pointerup',up,{once:true});capture.addEventListener('pointercancel',up,{once:true});
    };
    wrapper.addEventListener('pointerdown',event=>{if(event.target!==handle)pointer(event,false);});
    handle.addEventListener('pointerdown',event=>pointer(event,true));
   }
   canvas.append(wrapper);
  }
  stage.append(canvas,element('small',{},'Canvas 1920 × 1080 · drag to move · corner to resize · arrows for fine adjustments'));
  const inspector=element('aside',{className:'studio-inspector'},element('strong',{},'PROPERTIES'));
  const picked=getSelected();
  if(mode==='preview')inspector.append(element('p',{},'Preview mode. Choose Edit to reposition elements.'));
  else if(!picked)inspector.append(element('p',{},'Select an element on the canvas to edit it.'));
  else{
   const text=input({value:picked.text,'aria-label':'Text override',maxLength:240});
   const visible=element('input',{type:'checkbox',checked:picked.visible,'aria-label':'Visible'});
   const brandSelect=select([{value:'finds',label:'MayFaire Finds'},{value:'fire',label:'MayFaire Fire'},{value:'plain',label:'No branding'}],{label:'Studio brand',value:brand,onChange:()=>{brand=brandSelect.value;publish();render();}});
   const inputs=Object.fromEntries(['X','Y','Width','Height'].map((name,i)=>{
    const value=[picked.x,picked.y,picked.w,picked.h][i],fieldNode=numberField(name,value,0,1920),control=fieldNode.querySelector('input');return [name,{fieldNode,control}];
   }));
   inspector.append(
    element('h3',{},TYPES[picked.type]),
    ...(picked.type==='brand'?[field('Brand identity',brandSelect)]:[]),
    field('Custom text (text/decoration only)',text),
    element('label',{className:'studio-setting'},[visible,'Show on stream']),
    element('div',{className:'studio-property-grid'},Object.values(inputs).map(x=>x.fieldNode)),
    button('Apply properties',{variant:'primary',onClick:()=>alterElement(picked.id,{
     text:text.value,visible:visible.checked,x:Number(inputs.X.control.value),y:Number(inputs.Y.control.value),
     w:Number(inputs.Width.control.value),h:Number(inputs.Height.control.value)
    })}),
    button('Bring forward',{onClick:()=>alterElement(picked.id,{z:Math.max(...active().map(w=>w.z))+1})}),
    button('Send backward',{onClick:()=>alterElement(picked.id,{z:Math.max(0,picked.z-1)})}),
    button('Duplicate',{onClick:()=>{
     layout=addElement(layout,layout.activeScene,picked.type);const copy=active().at(-1);alterElement(copy.id,{...picked,id:copy.id,x:picked.x+24,y:picked.y+24,z:copy.z});
     selected=copy.id;render();
    }}),
    button('Delete element',{onClick:()=>{
     layout={...layout,scenes:{...layout.scenes,[layout.activeScene]:active().filter(w=>w.id!==picked.id)}};selected=null;publish();render();
    }})
   );
  }
  shell.append(palette,stage,inspector);
  const footer=element('footer',{className:'studio-editor-footer'},[
   button('Reset this scene',{onClick:()=>{if(!confirm('Reset this scene layout?'))return;const fresh=defaultLayout();layout={...layout,scenes:{...layout.scenes,[layout.activeScene]:fresh.scenes[layout.activeScene]}};selected=null;publish();render();}}),
   button('Push live',{variant:'primary',onClick:()=>void broadcast()}),
   notice
  ]);
  root.append(toolbar,tabs,shell,footer);
 }
 return Object.freeze({
  node:root,connect(value){
   clearTimeout(saveTimer);const token=++loadingGeneration;
   scope={userId:value.userId,workspaceId:value.workspaceId,accessToken:value.accessToken};selected=null;
   try{layout=sanitizeLayout(JSON.parse(localStorage.getItem(key())));brand=localStorage.getItem(brandKey())||'finds';}catch{layout=defaultLayout();}
   render();void broadcast();
   void client?.call('/studio/layout',{...scope}).then(result=>{
    if(token!==loadingGeneration||!scope)return;
    if(result.config?.layout){layout=sanitizeLayout(result.config.layout);brand=result.config.brand||'finds';selected=null;render();void broadcast();}
   }).catch(error=>{if(token===loadingGeneration)notice.textContent='Using locally cached layout: '+error.message;});
  },
  update(){render();void broadcast();},
  disconnect(){loadingGeneration++;clearTimeout(pending);clearTimeout(saveTimer);scope=null;selected=null;layout=defaultLayout();root.replaceChildren();},
  dispose(){loadingGeneration++;clearTimeout(pending);clearTimeout(saveTimer);scope=null;root.replaceChildren();}
 });
}
