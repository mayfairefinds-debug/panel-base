import { collectionBuilder, editCollection, evaluateCollection, refreshCollectionSource } from '../core/collection-builder.js';
import { History } from '../core/collections.js';
import { formatValue } from '../core/format.js';
import { element, text } from '../atoms/ui.js';
import { button, input, field } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { list } from '../display/collections.js';
import { keyValue } from '../display/values.js';
import { itemCollection } from './item-collection.js';

/** A local ordered draft. Source reads/writes and revision checks remain host-owned. */
export function createCollectionBuilder(source,{onApply}={}){
 if(onApply!==undefined&&typeof onApply!=='function')throw new TypeError('Collection Apply adapter must be a function');
 let working=collectionBuilder(source),latest=working,history=new History(working.entries),applied=working.entries;
 let revision=0,expected=0,pending=false,disposed=false,applyAbort,drag=null,epoch=0,sourceReview=false;
 const abort=new AbortController(),rows=new Map(),root=element('section',{'data-collection-builder':'','aria-label':working.label});
 const notice=element('p',{role:'status','data-builder-status':''}),summary=element('div',{'data-builder-summary':''}),draft=element('ol',{'data-builder-draft':'',style:{paddingLeft:'20px',minWidth:'0'}});
 const appliedView=element('div',{'data-builder-applied':''});
 const undo=button('Undo',{onClick:()=>travel('undo')}),redo=button('Redo',{onClick:()=>travel('redo')}),reset=button('Reset draft',{onClick:resetDraft});
 const apply=button('Apply collection',{onClick:applyDraft});
 const review=button('Review source changes',{onClick:()=>{if(disposed||pending||!sourceReview)return;expected=revision;sourceReview=false;notice.textContent='Current source reviewed. Draft retained; Apply remains explicit.';renderSummary();}});
 const controls=stack([undo,redo,reset,review,apply],{direction:'row',style:{flexWrap:'wrap'}});
 const catalog=itemCollection({label:'Catalog',fields:[{key:'label',label:'Item',type:'text'}],rows:working.items.filter(item=>item.available!==false).map(({id,label})=>({id,label})),allowCards:false,footerCount:true,
  renderActions:id=>button('Add',{'aria-label':`Add ${id}`,onClick:()=>{change({type:'add',id});catalog.closePreview();}}),onActivate:id=>{change({type:'add',id});catalog.closePreview();},
  onDragStart:(event,id)=>startDrag(event,{kind:'catalog',id}),onDragEnd:()=>{drag=null;}});
 for(const preview of catalog.querySelectorAll('base-preview'))preview.eventTarget=root;
 const empty=element('p',{'data-builder-empty':''},'No items yet. Use Add or drop a supplied item here.');
 const fields=element('fieldset',{style:{border:'0',margin:'0',padding:'0',minWidth:'0'}},[element('h4',{},'Supplied catalog'),catalog,element('h4',{},'Ordered draft'),empty,draft,controls]);
 root.append(text('Build a local draft. Apply creates an explicit snapshot; the host owns saving.'),fields,summary,notice,appliedView);
 const on=(node,type,handler)=>node.addEventListener(type,handler,{signal:abort.signal});
 const dirty=()=>JSON.stringify(history.value)!==JSON.stringify(applied);
 const valid=()=>[...rows.values()].every(row=>row.quantity.checkValidity());
 function ensure(){if(disposed)throw new Error('Collection builder disposed');}
 function format(total){return total.value===null?'Unknown':formatValue(total.value,{type:total.currency?'currency':'number',currency:total.currency??undefined});}
 function renderSummary(){
  const report=evaluateCollection(working,history.value);
  summary.replaceChildren(keyValue('Items',report.unique),keyValue('Units',report.units),...report.totals.map(total=>keyValue(`${total.label}${total.unit?` (${total.unit})`:''}${total.currency?` [${total.currency}]`:''}`,format(total))),
   list(report.constraints,rule=>text(`${rule.label}: ${rule.state==='pass'?'Satisfied':rule.state==='unknown'?'Unknown': 'Outside limits'} (${rule.mode==='block'?'blocks Apply':'advisory'})${rule.itemIds.length?` — ${rule.itemIds.join(', ')}`:''}`)));
  undo.disabled=pending||!history.canUndo;redo.disabled=pending||!history.canRedo;
  review.hidden=expected===revision||!sourceReview;review.disabled=pending;
  apply.disabled=pending||expected!==revision||!report.canApply||!valid();
  appliedView.replaceChildren(keyValue('Applied snapshot',applied.map(entry=>`${entry.id} × ${entry.quantity}`).join(', ')||'Empty collection'));
  root.dispatchEvent(new CustomEvent('collection-state',{bubbles:true}));
 }
 function renderDraft(preserveInputs=false){
  const values=history.value;empty.hidden=values.length>0;const ids=new Set(values.map(entry=>entry.id)),focused=root.getRootNode().activeElement;
  for(const [id,row]of rows)if(!ids.has(id)){row.node.remove();rows.delete(id);}
  for(const [index,entry]of values.entries()){
   let row=rows.get(entry.id);
   if(!row){
    const item=working.items.find(item=>item.id===entry.id),quantity=input({type:'number',min:1,max:Number.MAX_SAFE_INTEGER,step:1,value:entry.quantity,'aria-label':`Quantity ${entry.id}`,style:{width:'100%',maxWidth:'130px'}});
    const up=button('Up',{'aria-label':`Move ${entry.id} up`,onClick:()=>moveBy(entry.id,-1)}),down=button('Down',{'aria-label':`Move ${entry.id} down`,onClick:()=>moveBy(entry.id,1)});
    const remove=button('Remove',{'aria-label':`Remove ${entry.id}`,onClick:()=>change({type:'remove',id:entry.id})});
    const label=element('strong',{},item.label),availability=element('span',{'data-builder-availability':''});
    const node=element('li',{'data-builder-item':entry.id,draggable:true,style:{minWidth:'0',marginBottom:'10px'}},[label,text(` · Source ID: ${entry.id}`),availability,field('Quantity',quantity),stack([up,down,remove],{direction:'row',style:{flexWrap:'wrap'}})]);
    row={node,quantity,up,down,label,availability};rows.set(entry.id,row);
    on(quantity,'input',()=>{
     quantity.setCustomValidity('');
     if(!quantity.checkValidity()||!Number.isSafeInteger(quantity.valueAsNumber)){quantity.setCustomValidity('Use a positive whole-number quantity.');notice.textContent='Invalid quantity. The draft and applied snapshot are unchanged.';renderSummary();return;}
     try{history.commit(editCollection(working,history.value,{type:'quantity',id:entry.id,quantity:quantity.valueAsNumber}));epoch++;drag=null;notice.textContent='Draft changed. Apply to confirm.';renderSummary();}
     catch(error){quantity.setCustomValidity(error.message);notice.textContent=error.message;renderSummary();}
    });
    on(node,'dragstart',event=>startDrag(event,{kind:'draft',id:entry.id}));on(node,'dragend',()=>{drag=null;});
    on(node,'dragover',event=>{if(acceptDrag(event)){event.preventDefault();event.stopPropagation();}});
    on(node,'drop',event=>{event.stopPropagation();drop(event,entry.id);});
   }
   const item=working.items.find(item=>item.id===entry.id);row.label.textContent=item.label;row.availability.textContent=item.available===false?' — Source record unavailable':'';
   if(!preserveInputs){row.quantity.setCustomValidity('');row.quantity.value=entry.quantity;}row.up.disabled=index===0;row.down.disabled=index===values.length-1;
   // Move only rows whose order changed; keep source controls and row nodes mounted.
   if(draft.children[index]!==row.node)draft.insertBefore(row.node,draft.children[index]??null);
  }
  if(focused?.isConnected&&root.contains(focused))focused.focus({preventScroll:true});
  renderSummary();
 }
 function change(action){
  if(disposed||pending)return;
  if(!valid()&&!(action.type==='remove'&&[...rows].every(([id,row])=>id===action.id||row.quantity.checkValidity()))){notice.textContent='Correct invalid quantities before changing the collection.';return;}
  try{history.commit(editCollection(working,history.value,action));epoch++;drag=null;notice.textContent='Draft changed. Apply to confirm.';renderDraft();}
  catch(error){notice.textContent=error.message;}
 }
 function moveBy(id,delta){if(disposed||pending)return;const entries=history.value,index=entries.findIndex(entry=>entry.id===id),next=index+delta;if(next<0||next>=entries.length)return;change({type:'move',id,beforeId:delta<0?entries[next].id:entries[next+1]?.id??null});}
 function travel(direction){if(disposed||pending)return;history[direction]();epoch++;drag=null;notice.textContent='Draft history restored. Apply to confirm.';renderDraft();}
 function resetDraft(){
  if(disposed||pending)return;working=latest;root.setAttribute('aria-label',working.label);history=new History(applied);expected=revision;sourceReview=false;epoch++;drag=null;
  for(const row of rows.values())row.node.remove();rows.clear();
  catalog.update({rows:working.items.filter(item=>item.available!==false).map(({id,label})=>({id,label})),reset:true});notice.textContent='Draft reset to the latest applied/source snapshot.';renderDraft();
 }
 function startDrag(event,value){if(pending||disposed||!valid()){event.preventDefault();return;}drag={...value,ticket:crypto.randomUUID(),epoch};event.dataTransfer.setData('application/x-panel-base-collection',drag.ticket);event.dataTransfer.effectAllowed=value.kind==='draft'?'move':'copy';}
 function acceptDrag(event){return !disposed&&!pending&&drag?.epoch===epoch&&event.dataTransfer?.types.includes('application/x-panel-base-collection');}
 function drop(event,beforeId=null){
  if(!acceptDrag(event)||event.dataTransfer.getData('application/x-panel-base-collection')!==drag.ticket)return;
  event.preventDefault();const source=drag;drag=null;
  if(source.kind==='draft')change({type:'move',id:source.id,beforeId});else change({type:'add',id:source.id});
 }
 on(draft,'dragover',event=>{if(acceptDrag(event))event.preventDefault();});on(draft,'drop',event=>drop(event));
 draft.style.minHeight='44px';draft.setAttribute('aria-label','Ordered collection; drop supplied items here');
 async function applyDraft(){
  if(disposed||pending)return;
  if(expected!==revision){notice.textContent='Source changed. Reset the draft and review before applying.';return;}
  if(!valid()){notice.textContent='Correct invalid quantities before applying.';return;}
  const report=evaluateCollection(working,history.value);
  if(!report.canApply){notice.textContent=report.unavailableIds.length?'Remove or restore unavailable source records before applying. Draft retained.':'Resolve blocking constraints before applying. Draft retained.';return;}
  const started=revision,proposal=structuredClone(report),sourceRevision=working.sourceRevision;let acceptedDetail;
  pending=true;fields.disabled=true;applyAbort=new AbortController();renderSummary();
  try{
   const accepted=onApply?await onApply(proposal,{revision:started,sourceRevision,signal:applyAbort.signal}):true;
   if(disposed)return;
   if(started!==revision||applyAbort.signal.aborted)throw new Error('Source changed while applying. Draft retained; reset and review.');
   if(accepted!==true)throw new Error('The host did not accept this snapshot. Draft retained.');
   applied=report.entries;notice.textContent=onApply?'Host accepted the collection snapshot.':'Collection snapshot applied for this session.';
   acceptedDetail={snapshot:structuredClone(report),revision:started,sourceRevision};
  }catch(error){if(!disposed)notice.textContent=error.message||'Apply failed. Draft retained.';}
  finally{pending=false;applyAbort=null;if(!disposed){fields.disabled=false;renderSummary();}}
  if(acceptedDetail&&!disposed)root.dispatchEvent(new CustomEvent('collection-apply',{bubbles:true,detail:acceptedDetail}));
 }
 root.snapshot=()=>{ensure();return {draft:structuredClone(evaluateCollection(working,history.value)),applied:structuredClone(applied),dirty:dirty(),stale:expected!==revision,pending,inputValid:valid(),revision,sourceRevision:working.sourceRevision};};
 root.configuration=()=>{ensure();return structuredClone(working);};
 root.closePreview=()=>{ensure();catalog.closePreview();};
 root.refreshSource=source=>{
  ensure();if(working!==latest)throw new Error('Reset the pending configuration update before refreshing its source');
  const next=refreshCollectionSource(working,source);latest=working=next;revision++;epoch++;sourceReview=true;drag=null;applyAbort?.abort(new Error('Source changed'));
  catalog.closePreview();catalog.update({rows:working.items.filter(item=>item.available!==false).map(({id,label})=>({id,label})),reset:false});
  notice.textContent='Source changed. Draft and history retained; review the current source before Apply.';renderDraft(true);
 };
 root.update=source=>{
  ensure();const next=collectionBuilder(source),retain=dirty()||pending||!valid();latest=next;applied=next.entries;revision++;epoch++;sourceReview=false;drag=null;applyAbort?.abort(new Error('Source changed'));
  if(!retain)resetDraft();else{notice.textContent='Source changed. Draft retained; reset and review before applying.';renderSummary();}
 };
 root.dispose=()=>{if(disposed)return;disposed=true;applyAbort?.abort();abort.abort();catalog.dispose();rows.clear();history=working=latest=null;applied=[];drag=null;root.replaceChildren();};
 renderDraft();return root;
}
