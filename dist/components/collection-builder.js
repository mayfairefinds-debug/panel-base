import { collectionBuilder, editCollection, evaluateCollection, refreshCollectionSource } from '../core/collection-builder.js';
import { History } from '../core/collections.js';
import { formatValue } from '../core/format.js';
import { element, text } from '../atoms/ui.js';
import { button, input, field } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { list } from '../display/collections.js';
import { keyValue } from '../display/values.js';
import { itemCollection } from './item-collection.js';

// This stricter boundary is local to action envelopes: connectorData's enumerable-only
// projection does not enforce this contract's own-property/symbol/array requirements.
function actionData(value){
 let nodes=0,characters=0;const seen=new Set();
 const size=s=>{characters+=s.length;if(characters>32768)throw new TypeError('Action data exceeds size bounds');};
 function copy(item,depth){
  if(++nodes>8192||depth>64)throw new TypeError('Action data exceeds structural bounds');
  if(item===null||typeof item==='boolean')return item;
  if(typeof item==='string'){size(item);return item;}
  if(typeof item==='number'&&Number.isFinite(item))return item;
  if(!item||typeof item!=='object'||seen.has(item))throw new TypeError('Action requires acyclic plain data');
  const array=Array.isArray(item),proto=Object.getPrototypeOf(item),keys=Reflect.ownKeys(item);
  if(array?proto!==Array.prototype:proto!==Object.prototype&&proto!==null)throw new TypeError('Action requires plain data');
  if(keys.length>8192||array&&(item.length>8192||keys.length!==item.length+1))throw new TypeError('Action arrays must be dense');
  seen.add(item);const entries=[];
  for(const key of keys){
   if(typeof key!=='string')throw new TypeError('Action symbols reject');
   const property=Object.getOwnPropertyDescriptor(item,key);
   if(!Object.hasOwn(property,'value'))throw new TypeError('Action accessors reject');
   if(array&&key==='length')continue;
   if(array&&key!==String(entries.length))throw new TypeError('Action array indices must be canonical');
   size(key);entries.push([key,copy(property.value,depth+1)]);
  }
  seen.delete(item);return Object.freeze(array?entries.map(([,child])=>child):Object.fromEntries(entries));
 }
 const result=copy(value,0);if(new TextEncoder().encode(JSON.stringify(result)).length>32768)throw new TypeError('Action data exceeds byte bounds');return result;
}
const actionObject=(value,keys)=>{if(!value||Array.isArray(value)||typeof value!=='object'||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))throw new TypeError('Invalid action fields');};
const actionText=(value,max=200)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw new TypeError('Invalid bounded action text');return value;};
const actionList=(value,max,min=0)=>{if(!Array.isArray(value)||value.length<min||value.length>max)throw new TypeError('Invalid bounded action list');return value;};
const actionReason=value=>{actionObject(value,['code','message']);actionText(value.code,64);actionText(value.message,500);};
function actionConfig(source){
 const value=actionData(source);actionObject(value,['version','id','revision','label','confirmLabel','operation','parameters','timeoutMs']);
 if(value.version!==1||!Number.isSafeInteger(value.timeoutMs)||value.timeoutMs<1||value.timeoutMs>120000)throw new TypeError('Invalid action version/deadline');
 for(const key of ['id','revision','label','confirmLabel'])actionText(value[key]);
 if(value.operation!==null){actionObject(value.operation,['connectionId','operation']);actionText(value.operation.connectionId);actionText(value.operation.operation);}
 if(!value.parameters||Array.isArray(value.parameters)||typeof value.parameters!=='object')throw new TypeError('Action parameters must be a record');return value;
}
function actionSelection(source){
 const value=actionData(source);actionObject(value,['scopeId','collectionId','revision','sourceRevision','entries','inputValid','canApply']);
 actionText(value.scopeId);if(value.collectionId!==null)actionText(value.collectionId);if(value.sourceRevision!==null)actionText(value.sourceRevision);
 if(!Number.isSafeInteger(value.revision)||value.revision<0||typeof value.inputValid!=='boolean'||typeof value.canApply!=='boolean')throw new TypeError('Invalid action selection');
 const ids=new Set();let units=0;
 for(const row of actionList(value.entries,200)){actionObject(row,['id','quantity']);actionText(row.id);if(ids.has(row.id)||!Number.isSafeInteger(row.quantity)||row.quantity<1)throw new TypeError('Invalid action identity/quantity');ids.add(row.id);units+=row.quantity;}
 if(!Number.isSafeInteger(units))throw new TypeError('Action units exceed bounds');return value;
}
function actionRows(rows,entries){
 actionList(rows,200);if(rows.length!==entries.length)throw new TypeError('Action rows must cover the exact request');
 rows.forEach((row,i)=>{if(row.id!==entries[i].id||row.quantity!==entries[i].quantity)throw new TypeError('Action row identity/quantity mismatch');});
}
function actionPreview(source,entries){
 const value=actionData(source);actionObject(value,['previewId','sourceRevision','mode','rows']);actionText(value.previewId);actionText(value.sourceRevision);
 if(!['atomic','independent'].includes(value.mode))throw new TypeError('Unsupported action mode');actionRows(value.rows,entries);
 for(const row of value.rows){
  actionObject(row,['id','quantity','sourceVersion','state','reasons','fields']);
  if(!['ready','blocked','unknown','invalid'].includes(row.state))throw new TypeError('Invalid preview state');
  if(row.sourceVersion!==null)actionText(row.sourceVersion);if(row.state==='ready'&&row.sourceVersion===null)throw new TypeError('Ready requires a source version');
  actionList(row.reasons,8,row.state==='ready'?0:1).forEach(actionReason);if(row.state==='ready'&&row.reasons.length)throw new TypeError('Ready reasons must be empty');
  for(const field of actionList(row.fields,12)){
   actionObject(field,['label','type','value','unit','currency']);actionText(field.label);
   if(!['decimal','text','boolean'].includes(field.type))throw new TypeError('Invalid preview field');
   if(field.unit!==null)actionText(field.unit,80);if(field.currency!==null&&(typeof field.currency!=='string'||!/^[A-Z]{3}$/.test(field.currency)))throw new TypeError('Invalid preview currency');
   if(field.type!=='decimal'&&(field.unit!==null||field.currency!==null))throw new TypeError('Only decimal fields have dimensions');
   if(field.value!==null){
    if(field.type==='boolean'?typeof field.value!=='boolean':typeof field.value!=='string'||field.value.length>500)throw new TypeError('Invalid preview value');
    if(field.type==='decimal'&&(!/^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(field.value)||/^-0(?:\.0+)?$/.test(field.value)))throw new TypeError('Invalid canonical decimal');
   }
  }
 }return value;
}
function actionResult(source,attempt){
 const value=actionData(source);actionObject(value,['previewId','attemptId','mode','rows']);
 if(value.previewId!==attempt.previewId||value.attemptId!==attempt.attemptId||value.mode!==attempt.mode)throw new TypeError('Action result binding mismatch');
 actionRows(value.rows,attempt.entries);
 for(const row of value.rows){
  actionObject(row,['id','quantity','status','retryable','reason','receipt']);
  if(!['succeeded','failed','not-dispatched','unknown'].includes(row.status)||typeof row.retryable!=='boolean'||['succeeded','unknown'].includes(row.status)&&row.retryable)throw new TypeError('Invalid action outcome');
  if(row.reason!==null)actionReason(row.reason);else if(row.status!=='succeeded')throw new TypeError('Outcome requires a reason');
  if(row.receipt!==null)actionText(row.receipt);
 }return value;
}

/** Optional review/outcome composition; the collection draft and host executor stay independent. */
export function createCollectionActionPreview(source,adapters){
 let action=actionConfig(source);
 if(!adapters||['getSelection','prepare','onApply'].some(key=>typeof adapters[key]!=='function')||adapters.reconcile!==undefined&&typeof adapters.reconcile!=='function')throw new TypeError('Action requires trusted host adapters');
 let phase='idle',disposed=false,binding=null,preview=null,pending=null,attempt=null,hostResult=null,lineage=null;
 const outcomes=new Map(),outcomeAttempts=new Map(),unresolvedAttempts=new Map(),listeners=new AbortController();
 const root=element('section',{'data-collection-action':'','aria-label':action.label,style:{minWidth:'0'}}),notice=element('p',{role:'status','data-action-status':''}),reviewed=element('div',{'data-action-preview':''}),results=element('div',{'data-action-results':''});
 const run=operation=>{Promise.resolve().then(operation).catch(error=>{if(!disposed){notice.textContent=error.message;render();}});};
 const review=button('Review action'),confirm=button(action.confirmLabel),cancel=button('Cancel waiting'),retry=button('Review eligible retries'),reconcile=button('Check outcome');
 for(const [control,operation]of [[review,()=>root.review()],[confirm,()=>root.confirm(preview?.previewId)],[cancel,()=>root.cancel()],[retry,()=>root.retry([...outcomes.values()].filter(row=>row.retryable).map(row=>row.id))],[reconcile,()=>root.reconcile()]])control.addEventListener('click',()=>run(operation),{signal:listeners.signal});
 const heading=element('h3',{},action.label);
 root.append(heading,text('Readiness is not a guarantee of execution success.'),text('Session results only. Reload/removal loses receipts; cancellation or removal does not reverse dispatched effects.'),stack([review,confirm,cancel,retry,reconcile],{direction:'row',style:{flexWrap:'wrap'}}),notice,reviewed,results);
 const ensure=()=>{if(disposed)throw new Error('Action preview disposed');};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function read(){let value;try{value=adapters.getSelection();}catch{throw new Error('Current action selection is unavailable');}return actionSelection(value);}
 function refresh(){
  ensure();const current=read();
  if(binding&&!same(binding.selection,current)){
   if(pending?.kind==='prepare')pending.controller.abort();
   if(!pending)phase='stale';
  }
  return current;
 }
 function render(){
  if(disposed)return;
  review.disabled=!!pending||outcomes.size>0;confirm.disabled=!!pending||phase!=='reviewed'||!preview?.rows.length||preview.rows.some(row=>row.state!=='ready');
  cancel.disabled=!pending;retry.disabled=!!pending||![...outcomes.values()].some(row=>row.retryable);reconcile.disabled=!!pending||!attempt||!adapters.reconcile;
  reviewed.replaceChildren(...(preview?[keyValue('Reviewed action',`${action.label} · ${preview.previewId} · source ${preview.sourceRevision} · ${preview.mode}`),...preview.rows.map(row=>element('div',{},[keyValue(`${row.id} × ${row.quantity}`,`${row.state} · version ${row.sourceVersion??'unknown'}`),...row.reasons.map(reason=>text(reason.message)),...row.fields.map(field=>keyValue(field.label,field.value===null?'Unknown':`${field.value}${field.currency?' '+field.currency:field.unit?' '+field.unit:''}`))]))]:[]));
  results.replaceChildren(...[...outcomes.values()].map(row=>keyValue(`${row.id} × ${row.quantity}`,`${row.status}${row.reason?' · '+row.reason.message:''}`)));
  root.setAttribute('data-action-phase',phase);
 }
 function idle(){ensure();if(pending)throw new Error('Finish or cancel the pending action first');}
 function finish(){pending=null;render();}
 function eligible(entries,retryOf){
  if(retryOf===null){if(outcomes.size)throw new Error('An existing outcome requires an explicit eligible retry');return;}
  if(!lineage||binding.selection.scopeId!==lineage.scopeId||binding.selection.collectionId!==lineage.collectionId||action!==lineage.action||entries.some(row=>{const prior=outcomes.get(row.id);return !prior?.retryable||!['failed','not-dispatched'].includes(prior.status)||prior.quantity!==row.quantity;}))throw new Error('Only confirmed eligible no-effect failures can be retried');
 }
 function requested(selection,ids){
  actionList(ids,200,1);if(ids.some(id=>typeof id!=='string')||new Set(ids).size!==ids.length||ids.some(id=>!selection.entries.some(row=>row.id===id)))throw new TypeError('Invalid requested action IDs');
  return selection.entries.filter(row=>ids.includes(row.id));
 }
 async function wait(kind,callback){
  const controller=new AbortController(),work={kind,controller};pending=work;render();
  const timer=setTimeout(()=>controller.abort(),action.timeoutMs);let onAbort;
  try{
   const aborted=new Promise((_,reject)=>{onAbort=()=>reject(new Error('Waiting cancelled or timed out; dispatched effects may remain unknown'));controller.signal.addEventListener('abort',onAbort,{once:true});});
   return await Promise.race([Promise.resolve().then(()=>{controller.signal.throwIfAborted();return callback(controller.signal);}),aborted]);
  }catch(error){if(controller.signal.aborted)throw error;throw new Error('Host action request failed; any dispatched effects require outcome validation');
  }finally{clearTimeout(timer);controller.signal.removeEventListener('abort',onAbort);}
 }
 async function prepare(ids,retryOf){
  idle();const selection=read();if(!selection.inputValid||!selection.canApply)throw new Error('Resolve invalid input, unavailable records or blocking constraints first');
  const entries=requested(selection,ids),request=actionData({action,selection,entryIds:entries.map(row=>row.id),retryOf});
  binding={action,selection,entries,retryOf};preview=null;phase='preparing';notice.textContent='Preparing a read-only review.';
  try{
   const value=await wait('prepare',signal=>adapters.prepare(request,{signal}));ensure();
   if(!same(selection,read())||binding.action!==action)throw new Error('Selection, action or source changed; review again');
   preview=actionPreview(value,entries);phase='reviewed';notice.textContent='Review exact IDs, quantities, effects and versions. Confirm is explicit.';render();return structuredClone(preview);
  }catch(error){if(!disposed){phase='stale';notice.textContent=error.message;render();}throw error;}finally{finish();}
 }
 function unknownRows(reason){return attempt.entries.map(row=>({...row,status:'unknown',retryable:false,reason:{code:'outcome_unknown',message:reason},receipt:null}));}
 function merge(rows,origin=attempt){
  for(const row of rows){const previous=outcomes.get(row.id);if(previous?.status==='succeeded'&&row.status!=='succeeded')throw new Error('A confirmed success cannot be replaced');}
  for(const row of rows){outcomes.set(row.id,structuredClone(row));outcomeAttempts.set(row.id,origin.attemptId);if(row.status==='unknown')unresolvedAttempts.set(origin.attemptId,origin);}
  for(const id of unresolvedAttempts.keys())if(![...outcomes.values()].some(row=>row.status==='unknown'&&outcomeAttempts.get(row.id)===id))unresolvedAttempts.delete(id);
 }
 function accept(value,origin=attempt,reconciling=false){
  const checked=actionResult(value,origin),rows=reconciling?checked.rows.filter(row=>outcomeAttempts.get(row.id)===origin.attemptId):checked.rows;
  const atomicMixed=checked.mode==='atomic'&&checked.rows.some(row=>row.status==='succeeded')&&checked.rows.some(row=>row.status==='failed'||row.status==='not-dispatched');
  if(atomicMixed){merge(rows.map(row=>row.status==='succeeded'?row:{id:row.id,quantity:row.quantity,status:'unknown',retryable:false,reason:{code:'outcome_unknown',message:'Atomic host returned contradictory outcomes'},receipt:null}),origin);throw new Error('Atomic host contract violation; unresolved effects fenced as unknown');}
  merge(rows,origin);if(origin.attemptId===attempt.attemptId)hostResult=checked;return structuredClone(checked);
 }
 root.review=()=>{idle();if(outcomes.size)throw new Error('Use an explicit eligible retry; previous outcomes cannot be discarded');return prepare(read().entries.map(row=>row.id),null);};
 root.retry=ids=>{
  idle();ids=actionData(ids);const selection=refresh(),entries=requested(selection,ids);
  if(!attempt||!lineage||selection.scopeId!==lineage.scopeId||selection.collectionId!==lineage.collectionId||action!==lineage.action||entries.some(row=>{const prior=outcomes.get(row.id);return !prior?.retryable||!['failed','not-dispatched'].includes(prior.status)||prior.quantity!==row.quantity;}))throw new Error('Only confirmed eligible no-effect failures can be retried');
  return prepare(ids,attempt.attemptId);
 };
 root.confirm=async previewId=>{
  idle();refresh();render();
  if(phase!=='reviewed'||!preview||previewId!==preview.previewId||binding.action!==action||!binding.selection.inputValid||!binding.selection.canApply||!preview.rows.length||preview.rows.some(row=>row.state!=='ready'))throw new Error('Review a current all-ready action before confirming');
  if(binding.entries.some(row=>outcomes.get(row.id)?.status==='succeeded'||outcomes.get(row.id)?.status==='unknown'))throw new Error('Successful or uncertain operations cannot be repeated');
  eligible(binding.entries,binding.retryOf);
  attempt=actionData({previewId,attemptId:crypto.randomUUID(),retryOf:binding.retryOf,actionId:action.id,actionRevision:action.revision,scopeId:binding.selection.scopeId,collectionId:binding.selection.collectionId,revision:binding.selection.revision,sourceRevision:preview.sourceRevision,entries:binding.entries,mode:preview.mode});
  lineage??={scopeId:attempt.scopeId,collectionId:attempt.collectionId,action};hostResult=null;phase='executing';notice.textContent='Host validation and execution pending. Cancel requests no rollback.';
  const {mode,...confirmation}=attempt;let invoked=false;
  try{
   const value=await wait('execute',signal=>{if(!same(binding.selection,read())||binding.action!==action)throw new Error('Reviewed action changed before host invocation');eligible(binding.entries,binding.retryOf);invoked=true;return adapters.onApply(actionData(confirmation),{signal});});ensure();const result=accept(value);phase='settled';notice.textContent='Host outcomes received; successful rows will not be repeated.';render();return result;
  }catch(error){if(!disposed){if(invoked)merge(unknownRows('Execution outcome unavailable; reconcile with host').filter(row=>outcomes.get(row.id)?.status!=='succeeded'));else merge(attempt.entries.map(row=>({...row,status:'not-dispatched',retryable:true,reason:{code:'cancelled_before_dispatch',message:'Cancelled before host invocation'},receipt:null})));phase='settled';notice.textContent=error.message;render();}throw error;}finally{finish();}
 };
 root.reconcile=async()=>{
  idle();if(!attempt||!adapters.reconcile)throw new Error('Host outcome lookup is unavailable');
  const current=read();if(current.scopeId!==attempt.scopeId||current.collectionId!==attempt.collectionId)throw new Error('Reconciliation belongs to the original collection and scope');
  phase='executing';notice.textContent='Read-only outcome lookup; no execution retry.';
  const origins=[...unresolvedAttempts.values()].filter(origin=>origin.attemptId!==attempt.attemptId);origins.push(attempt);
  try{
   const result=await wait('reconcile',async signal=>{let result;for(const origin of origins){signal.throwIfAborted();const value=await adapters.reconcile(actionData(origin),{signal});signal.throwIfAborted();ensure();result=accept(value,origin,true);}return result;});
   ensure();phase='settled';notice.textContent='Authoritative outcomes refreshed.';render();return result;
  }catch(error){if(!disposed){phase='settled';notice.textContent=error.message;render();}throw error;}finally{finish();}
 };
 root.cancel=()=>{ensure();if(pending){phase='cancelling';pending.controller.abort();notice.textContent='Cancellation requested; dispatched effects are not reversed.';render();}};
 root.refresh=()=>{refresh();render();};
 root.updateAction=next=>{idle();const config=actionConfig(next);if(!same(config,action)){action=config;phase='stale';heading.textContent=action.label;confirm.textContent=action.confirmLabel;root.setAttribute('aria-label',action.label);notice.textContent='Action configuration changed; a fresh review is required.';render();}};
 root.snapshot=()=>{const selection=refresh();render();return structuredClone({phase,actionId:action.id,scopeId:binding?.selection.scopeId??selection.scopeId,collectionId:binding?.selection.collectionId??selection.collectionId,preview,result:outcomes.size?{attempt:hostResult,cumulativeRows:[...outcomes.values()]}:null});};
 root.dispose=()=>{if(disposed)return;disposed=true;pending?.controller.abort();listeners.abort();outcomes.clear();outcomeAttempts.clear();unresolvedAttempts.clear();binding=preview=attempt=hostResult=lineage=null;action=adapters=null;root.replaceChildren();};
 notice.textContent='Review selected records before confirming an action.';render();return root;
}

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
