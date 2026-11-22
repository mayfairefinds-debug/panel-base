import {element} from '../atoms/ui.js';
import {button,select} from '../atoms/inputs.js';
import {collectionSearch} from '../atoms/collection-search.js';
import '../components/preview.js';
import {collectionRows} from '../core/collection-query.js';

/** Compact application queue. Keyed rows retain native edits/focus across unrelated item diffs. */
export function queueList({fields,onLoadMore,onActivate,onInspect,onInspectEnd,renderCell,renderActions}){
 let rows=[],hasMore=false,loading=false,failed=false,disposed=false,epoch=0,hoverTimer,lastScroll=0;
 let state={terms:[],sort:'confidence',direction:'desc'};const nodes=new Map(),lifetime=new AbortController();
 const root=element('div',{'data-ui':'item-collection','data-queue-list':'','data-collection-compact':'rows'});
 const search=collectionSearch({fields,label:'Search queued inventory',onChange:terms=>{state.terms=terms;render();}});
 const sort=select([{value:':',label:'Original order'},...fields.flatMap(f=>['asc','desc'].map(direction=>({value:`${f.key}:${direction}`,label:`${f.label}: ${direction==='asc'?'low to high':'high to low'}`})))],{label:'Sort queued inventory'});
 sort.value='confidence:desc';sort.addEventListener('change',()=>{const [key,direction]=sort.value.split(':');state.sort=key||null;state.direction=direction;render();});
 const toolbar=element('div',{'data-collection-toolbar':'','data-ui':'stack'},sort);
 const head=element('thead',{},element('tr',{},[...fields.map(f=>element('th',{'data-key':f.key},button(f.label,{onClick:()=>{state.direction=state.sort===f.key&&state.direction==='asc'?'desc':'asc';state.sort=f.key;sort.value=`${f.key}:${state.direction}`;render();}}))),element('th',{},'Actions')]));
 const body=element('tbody'),table=element('table',{'data-ui':'table'},[element('caption',{},'queued inventory'),head,body]);
 const area=element('div',{'data-collection-scroll':'',tabIndex:0,'aria-label':'queued inventory scroll area'},table);
 const empty=element('p',{role:'status'},'No matching loaded items'),count=element('output',{'aria-live':'polite'});
 const retry=button('Retry loading more',{hidden:true,onClick:()=>more()});
 const marker=element('div',{'data-collection-more':'','aria-label':'More items available'}),footer=element('div',{'data-collection-footer':''},[count,retry]);
 const actionPreview=element('base-preview',{interactive:true});let actionMount,actionContent;
 root.append(search,toolbar,area,empty,footer,actionPreview);area.append(marker);
 function closeActions(){actionPreview.hide();if(actionContent&&actionMount?.isConnected)actionMount.append(actionContent);actionMount=actionContent=null;actionPreview.replaceChildren();}
 actionPreview.shadowRoot.querySelector('[popover]').addEventListener('toggle',event=>{if(event.newState==='closed'&&!actionPreview.open)closeActions();});
 function closePreview(){clearTimeout(hoverTimer);closeActions();onInspectEnd?.(null,{reason:'close'});}
 function bind(node,id){
  node.addEventListener('pointerenter',event=>{if(event.pointerType==='touch'||Date.now()-lastScroll<200)return;clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>{if(!actionPreview.open)onInspect?.(id,{reason:'hover'});},300);});
  node.addEventListener('pointerleave',()=>{clearTimeout(hoverTimer);onInspectEnd?.(id,{reason:'hover'});});
  node.addEventListener('focusin',event=>{if(!event.target.matches('input,textarea,select')&&event.target.matches(':focus-visible'))onInspect?.(id,{reason:'focus'});});
  node.addEventListener('focusout',event=>{if(!node.contains(event.relatedTarget))onInspectEnd?.(id,{reason:'focus'});});
 }
 function paint(row){
  let entry=nodes.get(row.id);const signature=JSON.stringify(row);
  if(entry?.signature===signature)return entry.node;
  if(!entry){const node=element('tr',{'data-item-id':row.id});entry={node};nodes.set(row.id,entry);bind(node,row.id);}
  entry.node.setAttribute('aria-busy',String(['queued','preparing','publishing'].includes(row.approvalPhase)));
  const active=document.activeElement,keep=entry.node.contains(active)&&active.matches('input')?active:null;
  const cells=fields.map(f=>element('td',{'data-column':f.key},f.key==='title'?element('div',{'data-queue-identity':''},[button(row.title,{className:'collection-title',onClick:()=>onActivate(row.id)}),...(row.sourceLabel?[element('small',{},row.sourceLabel)]:[]),...(row.approvalMessage?[element('span',{'data-approval-message':'',role:'status'},[...(['queued','preparing','publishing'].includes(row.approvalPhase)?[element('progress',{'aria-label':`Publishing ${row.title}`})]:[]),element('span',{},row.approvalMessage)])]:[])]):renderCell?.(row.id,f.key)??(f.format?f.format(row[f.key],row):String(row[f.key]??'—'))));
  const inline=element('div',{'data-row-actions':''},renderActions(row.id));
  const trigger=button('⋯',{'data-row-actions-trigger':'','aria-label':`Actions for ${row.title}`,'aria-haspopup':'dialog',onClick:event=>{closePreview();actionMount=inline;actionContent=inline.firstChild;if(actionContent){actionPreview.append(element('strong',{},row.title),actionContent);actionPreview.show(event.currentTarget);}}});
  cells.push(element('td',{'data-column':'actions'},[inline,trigger]));
  if(actionMount&&entry.node.contains(actionMount))closeActions();
  if(keep){for(const [position,cell]of cells.entries()){const oldCell=entry.node.children[position];if(oldCell?.contains(keep)){const replacement=cell.querySelector('input');if(replacement)keep.disabled=replacement.disabled;}else if(oldCell)oldCell.replaceWith(cell);else entry.node.append(cell);}}
  else entry.node.replaceChildren(...cells);entry.signature=signature;
  return entry.node;
 }
 function render(){
  if(disposed)return;const filtered=collectionRows(rows,fields,state),ids=new Set(rows.map(r=>r.id));
  for(const [id,entry]of nodes)if(!ids.has(id)){entry.node.remove();nodes.delete(id);}
  for(const [index,row]of filtered.entries()){const node=paint(row);if(body.children[index]!==node)body.insertBefore(node,body.children[index]||null);}
  const shown=new Set(filtered.map(r=>r.id));for(const [id,entry]of nodes)if(!shown.has(id))entry.node.remove();
  for(const th of head.querySelectorAll('[data-key]')){if(th.dataset.key===state.sort)th.setAttribute('aria-sort',state.direction==='desc'?'descending':'ascending');else th.removeAttribute('aria-sort');}
  count.textContent=`${filtered.length} of ${rows.length} loaded items`;empty.hidden=filtered.length>0;table.hidden=!filtered.length;marker.hidden=!hasMore;retry.hidden=!failed;
 }
 async function more(){if(disposed||loading||!hasMore)return false;const own=epoch;loading=true;failed=false;retry.hidden=true;root.setAttribute('aria-busy','true');try{return await onLoadMore();}catch{if(own===epoch)failed=true;return false;}finally{if(own===epoch&&!disposed){loading=false;root.removeAttribute('aria-busy');render();}}}
 const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&!failed)more();},{root:area,rootMargin:'100px'});observer.observe(marker);
 area.addEventListener('scroll',()=>{lastScroll=Date.now();closePreview();if(hasMore&&!failed&&area.scrollTop+area.clientHeight>=area.scrollHeight-100)more();},{passive:true,signal:lifetime.signal});
 root.update=({rows:next=rows,hasMore:more=hasMore,reset=false}={})=>{if(new Set(next.map(r=>r.id)).size!==next.length)throw Error('Queue identities must be unique');rows=next;hasMore=more;if(reset){epoch++;loading=failed=false;state={terms:[],sort:'confidence',direction:'desc'};sort.value='confidence:desc';closePreview();}search.update({rows,fields,reset});render();};
 root.previewOpen=()=>actionPreview.open;root.closePreview=closePreview;root.snapshot=()=>structuredClone(state);
 root.dispose=()=>{disposed=true;epoch++;closePreview();observer.disconnect();lifetime.abort();search.dispose();nodes.clear();root.replaceChildren();};
 root.update();return root;
}
