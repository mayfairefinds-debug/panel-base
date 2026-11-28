import { imageInspection } from '../core/image-inspection.js';
import { element, image } from '../atoms/ui.js';
import { button, select, slider, field } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';

/** Read-only image selection/zoom. Native scroll areas own pan, never the document. */
export function createImageInspector(source) {
  const initial = imageInspection(source), life = new AbortController();
  const root = element('section', { 'data-image-inspector': '', 'aria-label': 'Image inspection', style: {minWidth:'0',maxWidth:'100%'} });
  let disposed = false, view = initial.view;
  const on = (target, type, handler) => target.addEventListener(type, handler, {signal:life.signal});
  const mode = select([{value:'single',label:'Single image'},{value:'compare',label:'Side by side'}], {value:view,label:'Inspection view'});
  const panesHost = element('div', {style:{display:'grid',gap:'8px',minWidth:'0'}});
  const panes = [0,1].map(index => {
    const name = `Image ${index+1}`, section = element('section', {style:{minWidth:'0'},'aria-label':name});
    const picker = select(initial.images.map(item => ({value:item.id,label:item.label})), {value:initial.selectedIds[index] ?? '',label:`${name} selection`,disabled:!initial.images.length});
    const zoom = slider({min:100,max:400,step:25,value:100,label:`${name} zoom percent`,disabled:true});
    for(const control of [picker,zoom])Object.assign(control.style,{minWidth:'0',maxWidth:'100%',width:'100%'});
    const feedback = element('p', {role:'status'}), caption = element('p');
    const viewport = element('div', {'data-image-viewport':'',role:'region',tabIndex:0,'aria-label':`${name}; scroll to pan enlarged image`,style:{height:'var(--image-inspection-height,220px)',width:'100%',overflow:'auto',scrollbarGutter:'stable',overscrollBehavior:'contain',touchAction:'pan-x pan-y pinch-zoom',border:'1px solid var(--line,#888)',background:'var(--canvas,#eee)'}});
    let active, picture, loadLife, loaded = false, selectedId = initial.selectedIds[index];
    function fit() {zoom.value='100';size();viewport.scrollTo(0,0);}
    const fitButton = button('Fit', {'aria-label':`Fit ${name}`,disabled:true,onClick:fit});
    function size() {
      if (!loaded || !picture || !viewport.clientWidth || !viewport.clientHeight) return;
      const ratio = picture.naturalWidth / picture.naturalHeight;
      const width = Math.min(viewport.clientWidth, viewport.clientHeight * ratio) * Number(zoom.value) / 100;
      Object.assign(active.style,{display:'block',width:`${width}px`,height:`${width/ratio}px`,maxWidth:'none',margin:'0 auto'});
      Object.assign(picture.style,{display:'block',width:'100%',height:'100%',maxWidth:'none',objectFit:'contain'});
    }
    function release() {
      loadLife?.abort();if(picture)picture.removeAttribute('src');picture=null;active=null;loaded=false;
      viewport.replaceChildren();zoom.disabled=fitButton.disabled=true;
    }
    function load() {
      release();zoom.value='100';viewport.scrollTo(0,0);
      const item = initial.images.find(image => image.id===selectedId);
      caption.textContent=item ? `${item.label} · Source ID: ${item.id}` : 'No image selected';
      if(!item?.url){feedback.textContent=item?'Image unavailable':'No images supplied';viewport.append(element('p',{},feedback.textContent));return;}
      feedback.textContent='Loading image…';loadLife=new AbortController();
      active=image(item.url,{alt:item.alt,loading:'eager',decoding:'async',referrerPolicy:'no-referrer',crossOrigin:'anonymous'});
      picture=active.querySelector('img');const current=picture;
      current.addEventListener('load',()=>{if(disposed||picture!==current)return;if(!current.naturalWidth||!current.naturalHeight){feedback.textContent='Image dimensions unavailable';return;}loaded=true;zoom.disabled=fitButton.disabled=false;feedback.textContent='';size();},{signal:loadLife.signal});
      current.addEventListener('error',()=>{if(disposed||picture!==current)return;loaded=false;zoom.disabled=fitButton.disabled=true;feedback.textContent='Image unavailable';},{signal:loadLife.signal});
      viewport.append(active);
      if(current.complete&&current.naturalWidth){loaded=true;zoom.disabled=fitButton.disabled=false;feedback.textContent='';size();}
    }
    on(picker,'change',()=>{selectedId=picker.value;load();});on(zoom,'input',size);
    on(viewport,'keydown',event=>{const delta={ArrowLeft:[-40,0],ArrowRight:[40,0],ArrowUp:[0,-40],ArrowDown:[0,40]}[event.key];if(!delta||event.target!==viewport)return;if(delta[0]&&viewport.scrollWidth<=viewport.clientWidth||delta[1]&&viewport.scrollHeight<=viewport.clientHeight)return;event.preventDefault();viewport.scrollBy({left:delta[0],top:delta[1],behavior:'instant'});});
    section.append(field(name,picker),stack([fitButton,field('Zoom',zoom)],{direction:'row',style:{flexWrap:'wrap'}}),caption,viewport,feedback);panesHost.append(section);
    return {section,viewport,load,release,size,get selectedId(){return selectedId;},get zoom(){return Number(zoom.value);},reset(show=true){selectedId=initial.selectedIds[index];picker.value=selectedId??'';zoom.value='100';if(show)load();else release();}};
  });
  const observer = new ResizeObserver(()=>panes.forEach(pane=>pane.size()));
  panes.forEach(pane=>observer.observe(pane.viewport));
  function layout() {
    panesHost.style.gridTemplateColumns=view==='compare'?'repeat(2,minmax(0,1fr))':'minmax(0,1fr)';
    panes[1].section.hidden=view!=='compare';
    if(view==='compare'&&!panes[1].viewport.childNodes.length)panes[1].load();
    panes.forEach(pane=>pane.size());
  }
  on(mode,'change',()=>{view=mode.value;layout();});
  const reset=button('Reset inspection',{onClick:()=>{view=initial.view;mode.value=view;panes[0].reset();panes[1].reset(view==='compare');layout();}});
  root.append(stack([field('View',mode),reset],{direction:'row',style:{flexWrap:'wrap'}}),panesHost);
  panes[0].load();if(view==='compare')panes[1].load();layout();
  root.snapshot=()=>{if(disposed)throw new Error('Image inspector is disposed');return {view,selectedIds:panes.map(pane=>pane.selectedId),zoom:panes.map(pane=>pane.zoom)};};
  root.dispose=()=>{if(disposed)return;disposed=true;life.abort();observer.disconnect();panes.forEach(pane=>pane.release());root.replaceChildren();};
  return root;
}
