import {element} from '../atoms/ui.js';
import {button,select} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';
import {collectionSearch} from '../atoms/collection-search.js';
import {collectionRows} from '../core/collection-query.js';
import './preview.js';
/** Identity-bearing collection. Hosts own values, previews, edits and allowed actions. */
export function itemCollection({fields=[],rows=[],label='Items',renderCard,onActivate=()=>{},onDragStart,onDragEnd=()=>{},renderActions,renderCell,renderPreview,onInspect,onInspectEnd,allowCards=true,paginate=false,pageSize=15,initialSort=null,sortControl=false,footerCount=false,onLoadMore}={}){
 let hasMore=false,loadingMore=false,loadError=false,moreObserver,epoch=0;
 let state={terms:[],mode:'table',sort:initialSort?.key||null,direction:initialSort?.direction==='desc'?'desc':'asc',page:1},disposed=false,previewContent,previewId,hoverTimer,cardObserver,lastScroll=0;
 const host=element('div',{'data-collection-results':''}),pages=element('div'),count=element('output',{'aria-live':'polite'}),preview=element('base-preview');
 const search=collectionSearch({fields,rows,label:`Search ${label}`,onChange:terms=>{state={...state,terms,page:1};render();}});
 const mode=button('Images',{'aria-label':`${label} image view`,'aria-pressed':false,hidden:!allowCards,onClick:()=>{state.mode=state.mode==='table'?'cards':'table';render();}});
 const actionPreview=element('base-preview',{interactive:true,label:'Item actions'});let actionMount,actionContent;
 const left=button('‹',{'aria-label':'Scroll columns left',onClick:()=>scrollColumns(-1)}),right=button('›',{'aria-label':'Scroll columns right',onClick:()=>scrollColumns(1)});
 const columnNav=stack([left,right],{direction:'row',className:'collection-column-nav',hidden:true,'aria-label':'More table columns'});
 const sortSelect=select([],{label:`Sort ${label}`,hidden:!sortControl,onChange:()=>{const [key,direction]=sortSelect.value.split(':');state={...state,sort:key||null,direction:direction||'asc',page:1};render();}});
 const retry=button('Retry loading items',{hidden:true,onClick:()=>requestMore()});
 const footer=stack([count,retry],{direction:'row','data-collection-footer':''});
 const toolbar=stack([mode,...(footerCount?[]:[count]),...(sortControl?[sortSelect]:[]),columnNav],{direction:'row','data-collection-toolbar':''});
 const root=stack([search,toolbar,host,pages,...(footerCount?[footer]:onLoadMore?[retry]:[]),preview,actionPreview],{'data-ui':'item-collection'});
 root.setAttribute('data-ui','item-collection');
 root.setAttribute('data-collection-compact',renderCard&&allowCards?'cards':'rows');
 const resources=[];
 function closePreview(){clearTimeout(hoverTimer);hoverTimer=null;preview.hide();previewContent?.dispose?.();previewContent=null;previewId=null;preview.replaceChildren();}
 preview.shadowRoot.querySelector('[popover]').addEventListener('toggle',event=>{if(event.newState==='closed'&&!preview.open)closePreview();});
 function clear(){moreObserver?.disconnect();cardObserver?.disconnect();closeActions();closePreview();for(const dispose of resources.splice(0))dispose();host.replaceChildren();}
 function resource(node){if(node?.dispose)resources.push(()=>node.dispose());return node;}
 function showPreview(node,row,reason='hover'){if(actionPreview.open)return;if((!renderPreview&&!onInspect)||disposed||!node.isConnected||!node.getClientRects().length||getComputedStyle(node).visibility!=='visible')return;onInspect?.(row.id,{reason});if(!renderPreview)return;if(previewId!==row.id){closePreview();previewContent=renderPreview(row.id);if(!previewContent)return;previewId=row.id;preview.append(previewContent);}preview.show(node);}
 function closeActions(){actionPreview.hide();if(actionContent&&actionMount?.isConnected)actionMount.append(actionContent);actionContent=actionMount=null;actionPreview.replaceChildren();}
 actionPreview.shadowRoot.querySelector('[popover]').addEventListener('toggle',event=>{if(event.newState==='closed'&&!actionPreview.open)closeActions();});
 function openActions(anchor,mount,title){closeActions();closePreview();actionMount=mount;actionContent=mount.firstChild;if(!actionContent)return;actionPreview.append(element('strong',{},title),actionContent);actionPreview.show(anchor);}
 function updateColumns(){const area=host.querySelector('[data-collection-scroll]');columnNav.hidden=!area||area.scrollWidth<=area.clientWidth+1;if(area){left.disabled=area.scrollLeft<1;right.disabled=area.scrollLeft+area.clientWidth>=area.scrollWidth-1;}}
 function scrollColumns(direction){const area=host.querySelector('[data-collection-scroll]');if(area){area.scrollLeft+=direction*Math.max(100,area.clientWidth*.65);updateColumns();}}
 const sizes=new ResizeObserver(updateColumns);sizes.observe(root);
 root.addEventListener('scroll',updateColumns,{capture:true,passive:true});
 function bind(node,row){
  if(onDragStart){node.draggable=true;node.addEventListener('dragstart',event=>{closePreview();onDragStart(event,row.id);});node.addEventListener('dragend',onDragEnd);}
  if(renderPreview||onInspect){
   node.addEventListener('pointerenter',event=>{if(event.pointerType==='touch'||Date.now()-lastScroll<200)return;clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>{hoverTimer=null;showPreview(node,row);},300);});
   node.addEventListener('pointerleave',()=>{clearTimeout(hoverTimer);hoverTimer=null;preview.scheduleHide();onInspectEnd?.(row.id,{reason:'hover'});});
   node.addEventListener('focusin',event=>{clearTimeout(hoverTimer);if(event.target.matches('input,textarea,select')||!event.target.matches(':focus-visible'))return;showPreview(node,row,'focus');});
   node.addEventListener('focusout',event=>{if(!node.contains(event.relatedTarget)){preview.scheduleHide();onInspectEnd?.(row.id,{reason:'focus'});}});
  }
 }
 root.addEventListener('wheel',()=>{lastScroll=Date.now();closeActions();closePreview();onInspectEnd?.(null,{reason:'scroll'});},{passive:true});
 root.addEventListener('scroll',()=>{lastScroll=Date.now();closeActions();closePreview();onInspectEnd?.(null,{reason:'scroll'});},{capture:true,passive:true});
 async function requestMore(){if(disposed||loadingMore||!hasMore||!onLoadMore)return;const scope=epoch;loadingMore=true;loadError=false;retry.hidden=true;root.setAttribute('aria-busy','true');let loaded=false;try{loaded=await onLoadMore();}catch{if(scope===epoch&&!disposed){loadError=true;retry.hidden=false;}}finally{if(scope===epoch&&!disposed){loadingMore=false;root.removeAttribute('aria-busy');if(loaded!==false&&!loadError){const marker=host.querySelector('[data-collection-more]');if(marker){moreObserver?.unobserve(marker);moreObserver?.observe(marker);}}}}}
 function sort(key){state.direction=state.sort===key&&state.direction==='asc'?'desc':'asc';state.sort=key;state.page=1;render();}
 function render(){if(disposed)return;sortSelect.replaceChildren(element('option',{value:':'},'Original order'),...fields.flatMap(f=>['asc','desc'].map(direction=>element('option',{value:`${f.key}:${direction}`},`${f.label}: ${f.type==='text'?(direction==='asc'?'A–Z':'Z–A'):(direction==='asc'?'low to high':'high to low')}`))));sortSelect.value=state.sort?`${state.sort}:${state.direction}`:':';const previousScroll=host.querySelector('[data-collection-scroll]'),scrollTop=previousScroll?.scrollTop||0,scrollLeft=previousScroll?.scrollLeft||0;clear();const filtered=collectionRows(rows,fields,state),totalPages=paginate?Math.max(1,Math.ceil(filtered.length/pageSize)):1;state.page=Math.min(state.page,totalPages);const shown=paginate?filtered.slice((state.page-1)*pageSize,state.page*pageSize):filtered;count.textContent=`${filtered.length} of ${rows.length} loaded items`;mode.setAttribute('aria-pressed',String(state.mode==='cards'));mode.textContent=state.mode==='cards'?'List':'Images';
  if(state.mode==='table'){
   const head=element('thead',{},element('tr',{},[...fields.map(f=>element('th',{scope:'col','aria-sort':state.sort===f.key?(state.direction==='asc'?'ascending':'descending'):'none'},button(f.label,{onClick:()=>sort(f.key)}))),element('th',{scope:'col'},'Actions')]));
   const body=element('tbody',{role:'rowgroup'},shown.map(row=>{const node=element('tr',{'data-item-id':row.id,role:'row'},[...fields.map((f,index)=>{const custom=resource(renderCell?.(row.id,f.key));return element('td',{role:'cell','data-column':f.key,'data-label':f.label},custom??(index===0?button(String(row[f.key]??'—'),{className:'collection-title',title:String(row[f.key]??''),onClick:()=>onActivate(row.id)}):(f.format?f.format(row[f.key],row):String(row[f.key]??'—'))));}),element('td',{'data-column':'actions'},(()=>{const inline=element('div',{'data-row-actions':''},resource(renderActions?.(row.id))||button('Open',{'aria-label':`Open ${row[fields[0]?.key]}`,onClick:()=>onActivate(row.id)}));const trigger=button('⋯',{'data-row-actions-trigger':'','aria-label':`Actions for ${row[fields[0]?.key]}`,'aria-haspopup':'dialog',onClick:event=>openActions(event.currentTarget,inline,String(row[fields[0]?.key]??'Item'))});return [inline,trigger];})())]);if(renderCard){const content=element('div',{className:'collection-card-content','data-card-id':row.id});node.firstElementChild?.prepend(content);}bind(node,row);return node;}));
   host.append(element('div',{'data-collection-scroll':'',tabIndex:0,'aria-label':`${label} scroll area`},element('table',{'data-ui':'table',role:'table'},[element('caption',{},label),head,body])));
  }else{
   const cards=element('div',{'data-collection-cards':''});for(const row of shown){const content=resource(renderCard?.(row.id))||element('strong',{},String(row[fields[0]?.key]??row.id));const card=element('article',{'data-item-id':row.id},[content,button('Open',{'aria-label':`Open ${row[fields[0]?.key]}`,onClick:()=>onActivate(row.id)}),resource(renderActions?.(row.id))]);bind(card,row);cards.append(card);}host.append(cards);
  }
  if(renderCard&&typeof IntersectionObserver==='function'){
   cardObserver=new IntersectionObserver(entries=>{for(const entry of entries){const cell=entry.target;if(!disposed&&entry.isIntersecting&&cell.isConnected&&!cell.childNodes.length){const content=resource(renderCard(cell.dataset.cardId));if(content)cell.append(content);cardObserver.unobserve(cell);}}});
   for(const cell of host.querySelectorAll('[data-card-id]'))cardObserver.observe(cell);
  }
  const scroll=host.querySelector('[data-collection-scroll]');if(scroll){scroll.scrollTop=scrollTop;scroll.scrollLeft=scrollLeft;}
  if(!shown.length)host.append(element('p',{role:'status'},'No matching loaded items'));
  updateColumns();toolbar.hidden=!sortControl&&!allowCards&&footerCount&&columnNav.hidden;
  if(onLoadMore&&hasMore){const marker=element('div',{'data-collection-more':'','aria-label':'More items available',style:{height:'1px'}});(host.querySelector('[data-collection-scroll]')||host).append(marker);moreObserver=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)&&!loadError)requestMore();},{rootMargin:'100px'});moreObserver.observe(marker);}
  pages.hidden=!paginate||totalPages<=1;pages.replaceChildren(...(paginate?[button('Previous',{disabled:state.page===1,onClick:()=>{state.page--;render();}}),element('span',{},` Page ${state.page} of ${totalPages} `),button('Next',{disabled:state.page===totalPages,onClick:()=>{state.page++;render();}})]:[]));
 }
 root.update=({rows:nextRows=rows,fields:nextFields=fields,reset=false,hasMore:nextMore=hasMore}={})=>{if(!Array.isArray(nextRows)||!Array.isArray(nextFields)||nextRows.some(row=>!row||typeof row.id!=='string'||!row.id)||new Set(nextRows.map(row=>row.id)).size!==nextRows.length||nextFields.some(f=>!f||typeof f.key!=='string'||typeof f.label!=='string')||new Set(nextFields.map(f=>f.key)).size!==nextFields.length)throw new TypeError('Unique item IDs and explicit fields required');hasMore=nextMore===true;if(reset){epoch++;loadingMore=false;root.removeAttribute('aria-busy');loadError=false;retry.hidden=true;}rows=nextRows.map(row=>({...row}));fields=nextFields.map(f=>({...f}));if(reset)state={terms:[],mode:'table',sort:initialSort?.key||null,direction:initialSort?.direction==='desc'?'desc':'asc',page:1};search.update({rows,fields,reset});render();};
 root.restoreTerms=terms=>{search.update({terms});state.terms=search.terms();state.page=1;render();};
 root.previewOpen=()=>preview.open||actionPreview.open;root.closePreview=()=>{closeActions();closePreview();onInspectEnd?.(null,{reason:'close'});};root.snapshot=()=>structuredClone(state);root.refresh=render;root.dispose=()=>{disposed=true;onInspectEnd?.(null,{reason:'dispose'});sizes.disconnect();clear();search.dispose();rows=[];};root.update();return root;
}
