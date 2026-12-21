import { conditionalCalculation, evaluateConditionalCalculation, CONDITIONAL_CALCULATION_LIMITS } from '../core/conditional-calculation.js';
import { copyFieldValue } from '../core/input-information.js';
import { element, text } from '../atoms/ui.js';
import { input, select, field, button, toggle } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { keyValue } from '../display/values.js';
import { DataChannel } from '../core/data.js';
import { connectorId } from '../core/connectors.js';
import { toast } from '../atoms/overlays.js';

/** Interaction composition only. The evaluator remains independently callable. */
export function createConditionalCalculation(source,{values={},automatic=false}={}){
 if(typeof automatic!=='boolean')throw new TypeError('Automatic recalculation must be boolean');
 const config=conditionalCalculation(source),abort=new AbortController(),controls=new Map();let disposed=false,result=null;
 if(!values||Array.isArray(values)||![Object.prototype,null].includes(Object.getPrototypeOf(values)))throw new TypeError('Supplied values must be a plain record');
 values=Object.fromEntries(Reflect.ownKeys(values).map(key=>{
  const item=config.inputs.find(item=>item.id===key),descriptor=Object.getOwnPropertyDescriptor(values,key);
  if(!item)throw new TypeError('Unknown supplied input ID');
  if(!Object.hasOwn(descriptor,'value'))throw new TypeError('Supplied input accessors reject');
  const value=copyFieldValue(descriptor.value);
  if(value!==null&&(item.type==='decimal'?typeof value!=='string'||value.length>CONDITIONAL_CALCULATION_LIMITS.decimalCharacters:item.type==='boolean'?typeof value!=='boolean':typeof value!=='string'||!item.options.some(option=>option.id===value)))throw new TypeError('Supplied value does not match input type');
  return [key,value];
 }));
 const root=element('section',{'data-conditional-calculation':'','aria-label':config.label,style:{minWidth:'0'}});
 const notice=element('p',{role:'status','data-calculation-status':''}),results=element('div',{'data-calculation-results':''});
 const calculate=button('Calculate',{type:'submit'});
 const mode=toggle('Automatic recalculation',{checked:automatic,'aria-label':'Automatic recalculation'}),auto=mode.querySelector('input');
 const form=element('form',{noValidate:true},[element('h3',{},config.label)]);
 for(const item of config.inputs){
  const initial=Object.hasOwn(values,item.id)?values[item.id]:null;let control;
  if(item.type==='decimal')control=input({type:'number',min:item.min,max:item.max,step:10**-item.maxPlaces,value:initial??'','aria-label':item.label});
  else control=select([{value:'',label:'Unknown'},...(item.type==='boolean'?[{value:'true',label:'True'},{value:'false',label:'False'}]:item.options.map(option=>({value:option.id,label:option.label})))],{value:initial===null||initial===undefined?'':String(initial),label:item.label});
  if(item.type==='decimal'&&initial!=null&&control.value!==initial)throw new TypeError('Supplied decimal cannot be represented by the native control');
  controls.set(item.id,control);form.append(field(item.label,control,{hint:item.type==='decimal'?`Plain decimal, up to ${item.maxPlaces} places${item.dimension.currency?' · '+item.dimension.currency:item.dimension.unit?' · '+item.dimension.unit:''}.`:undefined}));
 }
 form.append(stack([calculate,mode],{direction:'row',style:{flexWrap:'wrap'}}));root.append(form,notice,results);
 const on=(node,type,handler)=>node.addEventListener(type,handler,{signal:abort.signal});
 function snapshotValues(){return Object.fromEntries(config.inputs.map(item=>{const control=controls.get(item.id),raw=control.value;return [item.id,item.type==='decimal'&&control.validity.badInput?control.valueAsNumber:raw===''?null:item.type==='boolean'?raw==='true':raw];}));}
 function perform(){
  result=evaluateConditionalCalculation(config,snapshotValues());
  notice.textContent='Result: '+result.status;
  results.replaceChildren(...result.outputs.map(output=>{
   const unit=output.dimension?.currency??output.dimension?.unit;
   return keyValue(config.outputs.find(item=>item.id===output.id).label,output.status==='valid'?`${output.value}${unit?' '+unit:''}`:`${output.status}: ${output.reasons.map(reason=>reason.message).join('; ')}`);
  }));
 }
 function edit(){result=null;results.replaceChildren();notice.textContent='Inputs changed. Calculate to refresh.';if(auto.checked)perform();}
 on(form,'submit',event=>{event.preventDefault();perform();});
 for(const control of controls.values())on(control,control.matches('select')?'change':'input',edit);
 on(auto,'change',()=>{if(auto.checked)perform();});
 root.snapshot=()=>{if(disposed)throw new Error('Calculation composition disposed');return {values:snapshotValues(),automatic:auto.checked,result:result&&structuredClone(result)};};
 root.dispose=()=>{if(disposed)return;disposed=true;abort.abort();controls.clear();values=null;result=null;root.replaceChildren();};
 if(automatic)perform();else notice.textContent='Ready. Calculate an explicit session snapshot.';
 return root;
}

// Local envelope validation is stricter than DataChannel's shallow snapshots and
// connectorData's enumerable projection. It introduces no expression language.
const SUBSCRIPTION_LIMITS=Object.freeze({records:32,sources:32,fields:128,bindings:32,flights:32,requests:100,totalRequests:1000,deadline:15000,bytes:32768,nodes:8192,depth:64,text:200,reason:500});
const SL=SUBSCRIPTION_LIMITS;
function subscriptionData(value){
 let nodes=0,characters=0;const seen=new Set();
 const size=s=>{characters+=s.length;if(characters>SL.bytes)throw new TypeError('Subscription data exceeds size bounds');};
 function copy(item,depth){
  if(++nodes>SL.nodes||depth>SL.depth)throw new TypeError('Subscription data exceeds structural bounds');
  if(item===null||typeof item==='boolean')return item;
  if(typeof item==='string'){size(item);return item;}
  if(typeof item==='number'&&Number.isFinite(item))return item;
  if(!item||typeof item!=='object'||seen.has(item))throw new TypeError('Subscription requires acyclic plain data');
  const array=Array.isArray(item),proto=Object.getPrototypeOf(item),keys=Reflect.ownKeys(item);
  if(array?proto!==Array.prototype:proto!==Object.prototype&&proto!==null)throw new TypeError('Subscription requires plain data');
  if(keys.length>SL.nodes||array&&(item.length>SL.nodes||keys.length!==item.length+1))throw new TypeError('Subscription arrays must be dense');
  seen.add(item);const entries=[];
  for(const key of keys){
   if(typeof key!=='string')throw new TypeError('Subscription symbol keys reject');
   const property=Object.getOwnPropertyDescriptor(item,key);if(!Object.hasOwn(property,'value'))throw new TypeError('Subscription accessors reject');
   if(array&&key==='length')continue;
   if(array&&key!==String(entries.length))throw new TypeError('Subscription array indices must be canonical');
   size(key);entries.push([key,copy(property.value,depth+1)]);
  }
  seen.delete(item);return Object.freeze(array?entries.map(([,child])=>child):Object.fromEntries(entries));
 }
 const result=copy(value,0);if(new TextEncoder().encode(JSON.stringify(result)).length>SL.bytes)throw new TypeError('Subscription data exceeds byte bounds');return result;
}
const subscriptionObject=(value,keys)=>{if(!value||Array.isArray(value)||typeof value!=='object'||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))throw new TypeError('Invalid subscription fields');};
const subscriptionText=(value,max=SL.text)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw new TypeError('Invalid bounded subscription text');return value;};
const subscriptionReason=(code,message)=>({code,message});
function validateSubscriptionReason(value){subscriptionObject(value,['code','message']);subscriptionText(value.code,64);subscriptionText(value.message,SL.reason);}
function subscriptionOwner(value){subscriptionObject(value,['type','id']);if(!['session','user','workspace'].includes(value.type))throw new TypeError('Invalid subscription owner');subscriptionText(value.id);return value;}
const sameSubscriptionOwner=(a,b)=>a.type===b.type&&a.id===b.id;
const sameSubscriptionValues=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(key=>Object.hasOwn(b,key)&&a[key]===b[key]);
function subscriptionConfig(source){
 const config=subscriptionData(source);subscriptionObject(config,['version','id','revision','label','sourceId','predicate','bindings','trigger','notification']);
 if(config.version!==1)throw new TypeError('Invalid subscription version');for(const key of ['id','revision','label','sourceId'])subscriptionText(config[key]);
 const predicate=conditionalCalculation(config.predicate);
 if(predicate.outputs.length!==1||predicate.outputs[0].id!=='matches'||predicate.outputs[0].type!=='boolean')throw new TypeError('Subscription requires one boolean matches output');
 if(!Array.isArray(config.bindings)||config.bindings.length>SL.bindings||config.bindings.length!==predicate.inputs.length)throw new TypeError('Every predicate input requires one binding');
 const ids=new Set();for(const binding of config.bindings){subscriptionObject(binding,['inputId','fieldId']);subscriptionText(binding.fieldId);if(ids.has(binding.inputId)||!predicate.inputs.some(item=>item.id===binding.inputId))throw new TypeError('Unknown or duplicate predicate binding');ids.add(binding.inputId);}
 const t=config.trigger;subscriptionObject(t,['mode','initial','minimumSequenceGap','maxPerEpisode']);
 if(!['transition','matching'].includes(t.mode)||!['baseline','notify'].includes(t.initial)||!Number.isSafeInteger(t.minimumSequenceGap)||t.minimumSequenceGap<1||t.minimumSequenceGap>1000000||!Number.isSafeInteger(t.maxPerEpisode)||t.maxPerEpisode<1||t.maxPerEpisode>SL.requests||t.mode==='transition'&&(t.minimumSequenceGap!==1||t.maxPerEpisode!==1))throw new TypeError('Invalid subscription trigger policy');
 const n=config.notification;subscriptionObject(n,['targetId','title','body','operation']);subscriptionText(n.targetId);subscriptionText(n.title);subscriptionText(n.body,SL.reason);
 if(n.operation!==null){subscriptionObject(n.operation,['connectionId','operation']);subscriptionText(n.operation.connectionId);connectorId(n.operation.operation);}
 return Object.freeze({...config,predicate});
}

/** Session source observation and receipts only. Host owns authorization/delivery. */
export function createConditionalSubscriptions(options,adapters){
 options=subscriptionData(options);subscriptionObject(options,['owner']);const owner=subscriptionOwner(options.owner);
 if(!adapters||!(adapters.sources instanceof Map)||adapters.sources.size>SL.sources||typeof adapters.authorize!=='function'||typeof adapters.deliver!=='function')throw new TypeError('Subscriptions require explicit channels and trusted host adapters');
 const sources=new Map();for(const [id,channel]of adapters.sources){subscriptionText(id);if(!(channel instanceof DataChannel))throw new TypeError('Subscription sources must be DataChannels');sources.set(id,{id,channel,accepted:null,valid:true,off:null,gap:false});}
 const records=new Map(),flights=new Set();let disposed=false,processing=false,requestCount=0;
 const root=element('section',{'data-conditional-subscriptions':'','aria-label':'Conditional subscriptions',style:{minWidth:'0'}}),notice=element('p',{role:'status','data-subscription-notice':''}),content=element('div'),feedback=element('div',{'data-subscription-feedback':''});
 root.append(element('h3',{},'Session subscriptions'),element('p',{},'Only supplied source events are observed while this session is alive. No background monitoring or guaranteed delivery. Suppressed events are not queued or replayed. Disabling or removing a subscription cannot reverse dispatched notifications.'),notice,content,feedback);
 const ensure=()=>{if(disposed)throw new Error('Subscription view disposed');};
 const recordFor=id=>{ensure();const record=records.get(id);if(!record)throw new TypeError('Unknown subscription identity');return record;};
 const current=record=>!disposed&&records.get(record.config.id)===record;
 const generation=(record,id)=>current(record)&&record.generationId===id;
 const live=job=>generation(job.record,job.generationId)&&job.record.work===job&&!job.finished;
 function state(record){return {id:record.config.id,revision:record.config.revision,label:record.config.label,lifetimeId:record.lifetimeId,generationId:record.generationId,state:record.state,source:record.source,condition:record.condition,delivery:record.delivery,counts:record.counts};}
 function render(record){
  if(!current(record))return;const d=record.delivery;
  record.status.textContent=`${record.state} · ${record.condition.status}${record.condition.diagnostic?' · last diagnostic: '+record.condition.diagnostic.message:''}`;
  record.receipt.textContent=d?`${d.status} · dispatch ${d.dispatch}${d.reason?' · '+d.reason.message:''}${d.receipt?' · '+d.receipt:''}`:'No notification requested.';
  record.countView.textContent=`Requested ${record.counts.requested} · delivered ${record.counts.delivered} · unknown ${record.counts.unknown} · suppressed ${record.counts.suppressed}`;
  record.enable.disabled=record.state==='enabled'||!!record.activation;record.disable.disabled=record.state==='disabled';
 }
 function diagnostic(record,code,message){record.condition={...record.condition,diagnostic:subscriptionReason(code,message)};render(record);}
 function suppress(record,code,message){record.counts.suppressed++;diagnostic(record,code,message);}
 function evidence(job){if(!job.counted.has('dispatched')){job.counted.add('dispatched');job.record.counts.dispatched++;}job.record.delivery.dispatch='confirmed';}
 function settle(job,status,reason=null,receipt=null){
  if(!live(job))return;const record=job.record;
  if(status==='dispatched'||status==='delivered')evidence(job);
  if(status==='unknown'&&record.delivery.dispatch!=='confirmed')record.delivery.dispatch=job.entered?'unknown':'not-started';
  Object.assign(record.delivery,{status,reason,receipt:receipt??record.delivery.receipt});
  if(['delivered','failed','unknown'].includes(status)&&!job.counted.has(status)){job.counted.add(status);record.counts[status]++;}
  job.finished=true;render(record);
  record.feedback?.();record.feedback=toast(`Host reported ${status}: ${record.config.notification.title}`,{host:feedback});
 }
 function cancelWork(record,code,message){
  const job=record.work;if(!job)return;
  settle(job,job.entered?'unknown':'failed',subscriptionReason(code,message));job.controller.abort();
 }
 async function bounded(controller,callback){
  let onAbort;const timer=setTimeout(()=>controller.abort(),SL.deadline);
  try{
   const aborted=new Promise((_,reject)=>{onAbort=()=>reject(new Error('Subscription wait cancelled or deadline expired'));controller.signal.addEventListener('abort',onAbort,{once:true});if(controller.signal.aborted)onAbort();});
   return await Promise.race([Promise.resolve().then(()=>{controller.signal.throwIfAborted();return callback(controller.signal);}),aborted]);
  }catch(error){if(controller.signal.aborted)throw error;throw new Error('Host subscription operation failed');}
  finally{clearTimeout(timer);controller.signal.removeEventListener('abort',onAbort);}
 }
 function envelope(value,source){
  const snapshot=subscriptionData(value);subscriptionObject(snapshot,['sourceId','owner','revision','sequence','values']);subscriptionOwner(snapshot.owner);
  if(snapshot.sourceId!==source.id||!sameSubscriptionOwner(snapshot.owner,owner))throw new TypeError('Source owner/identity mismatch');subscriptionText(snapshot.revision);
  if(!Number.isSafeInteger(snapshot.sequence)||snapshot.sequence<0||!snapshot.values||Array.isArray(snapshot.values)||typeof snapshot.values!=='object'||Object.keys(snapshot.values).length>SL.fields||Object.values(snapshot.values).some(value=>value!==null&&!['string','boolean','number'].includes(typeof value)))throw new TypeError('Invalid source envelope');
  for(const key of Object.keys(snapshot.values))subscriptionText(key);
  return snapshot;
 }
 function exactSource(source,request){
  if(!source.valid||!source.accepted)return false;const now=envelope(source.channel.snapshot,source),accepted=source.accepted;
  return now.sequence===request.source.sequence&&now.revision===request.source.revision&&accepted.sequence===now.sequence&&accepted.revision===now.revision&&sameSubscriptionValues(now.values,accepted.values);
 }
 function canDispatch(job){return live(job)&&job.record.state==='enabled'&&!job.controller.signal.aborted&&exactSource(job.record.channel,job.request);}
 async function dispatch(job){
  const record=job.record;
  try{
   const result=await bounded(job.controller,async signal=>{
    if(!canDispatch(job))throw new Error('Subscription no longer active');
    const allowed=await adapters.authorize(subscriptionData({purpose:'deliver',owner,subscription:record.config,sourceId:record.config.sourceId,request:job.request}),{signal});
    if(!canDispatch(job))throw new Error('Subscription source or generation changed');
    if(allowed!==true)throw new Error('Subscription delivery denied');
    job.entered=true;
    return adapters.deliver(job.request,{signal,onDispatched:value=>{
     if(!live(job)||record.state!=='enabled'||signal.aborted)return;
     try{const detail=subscriptionData(value);subscriptionObject(detail,['requestId','receipt']);if(detail.requestId!==job.request.requestId)throw new TypeError('Dispatch receipt identity mismatch');if(detail.receipt!==null)subscriptionText(detail.receipt);
      evidence(job);Object.assign(record.delivery,{status:'dispatched',receipt:detail.receipt});render(record);
     }catch{settle(job,'unknown',subscriptionReason('dispatch_receipt_invalid','Dispatch acknowledgment is invalid; outcome remains uncertain.'));job.controller.abort();}
    }});
   });
   if(!live(job))return;
   const value=subscriptionData(result);subscriptionObject(value,['requestId','status','reason','receipt']);
   if(value.requestId!==job.request.requestId||!['dispatched','delivered','failed','unknown'].includes(value.status))throw new TypeError('Invalid delivery result');
   if(value.reason!==null)validateSubscriptionReason(value.reason);else if(['failed','unknown'].includes(value.status))throw new TypeError('Outcome requires a reason');
   if(value.receipt!==null)subscriptionText(value.receipt);
   if(value.status==='failed'&&job.entered&&record.delivery.dispatch!=='confirmed')record.delivery.dispatch='unknown';
   settle(job,value.status,value.reason,value.receipt);
  }catch{if(live(job))settle(job,job.entered?'unknown':'failed',subscriptionReason(job.entered?'delivery_unknown':'not_dispatched',job.entered?'Delivery outcome uncertain; cancellation does not reverse dispatch.':'Authorization, source validation or waiting ended before delivery invocation.'));}
  finally{if(record.work===job)record.work=null;flights.delete(job);render(record);}
 }
 function request(record,snapshot,inputs,evaluation){
  const t=record.config.trigger;
  if(record.requestedRevisions.has(snapshot.revision)){suppress(record,'duplicate_revision','This source revision already requested a notification.');return;}
  if(record.lastRequestSequence!==null&&snapshot.sequence-record.lastRequestSequence<t.minimumSequenceGap){suppress(record,'sequence_gap','Repeat sequence gap not reached.');return;}
  if(record.episodeRequests>=t.maxPerEpisode){suppress(record,'repeat_limit','Match episode request limit reached.');return;}
  if(record.counts.requested>=SL.requests||requestCount>=SL.totalRequests){suppress(record,'budget_exhausted','Session notification request budget exhausted.');return;}
  if(record.work||flights.size>=SL.flights){suppress(record,'busy','Notification opportunity suppressed while busy; it is not queued.');return;}
  let value;try{value=subscriptionData({requestId:crypto.randomUUID(),dedupeId:crypto.randomUUID(),subscriptionId:record.config.id,lifetimeId:record.lifetimeId,generationId:record.generationId,definitionRevision:record.config.revision,owner,source:{id:snapshot.sourceId,revision:snapshot.revision,sequence:snapshot.sequence},episode:record.episode,notification:record.config.notification,inputs,evaluation});}catch{suppress(record,'request_bounds','Notification request exceeds validated envelope bounds.');return;}
  record.counts.requested++;requestCount++;record.episodeRequests++;record.lastRequestSequence=snapshot.sequence;record.requestedRevisions.add(snapshot.revision);
  record.delivery={request:value,status:'requested',dispatch:'not-started',reason:null,receipt:null};
  const job={record,request:value,generationId:record.generationId,controller:new AbortController(),entered:false,finished:false,counted:new Set()};record.work=job;flights.add(job);render(record);void dispatch(job);
 }
 function evaluate(record,snapshot){
  if(record.resetBaseline){record.lastDefinite=null;record.episodeRequests=0;record.resetBaseline=false;}
  record.source={id:snapshot.sourceId,revision:snapshot.revision,sequence:snapshot.sequence};
  const inputs=Object.fromEntries(record.config.bindings.map(({inputId,fieldId})=>[inputId,Object.hasOwn(snapshot.values,fieldId)?snapshot.values[fieldId]:null]));
  const result=evaluateConditionalCalculation(record.config.predicate,inputs),output=result.outputs[0];
  const condition=result.status==='valid'?(output.value?'match':'nonmatch'):result.status==='ineligible'?'blocked':result.status;
  record.condition={status:condition,evaluation:result,diagnostic:record.condition.diagnostic};
  if(result.status==='valid'){
   const before=record.lastDefinite,value=output.value,first=before===null;
   if(!value)record.episodeRequests=0;else if(first||before===false){record.episode++;record.episodeRequests=0;}
   record.lastDefinite=value;
   if(value&&(first?record.config.trigger.initial==='notify':record.config.trigger.mode==='matching'||before===false))request(record,snapshot,inputs,result);
  }render(record);
 }
 function process(source,value,only=null,initial=false){
  if(disposed)return;
  const allTargets=()=>[...records.values()].filter(record=>record.channel===source&&record.state==='enabled');
  const targets=()=>allTargets().filter(record=>!only||record===only);
  if(processing){source.gap=true;for(const record of targets()){record.resetBaseline=true;suppress(record,'ordering_gap','Reentrant source update suppressed; next valid event establishes a fresh baseline.');cancelWork(record,'ordering_gap','Reentrant source ordering became uncertain.');}return;}
  processing=true;
  try{
   let snapshot;try{snapshot=envelope(value,source);}catch{source.valid=false;for(const record of allTargets()){record.condition={status:'invalid',evaluation:null,diagnostic:subscriptionReason('source_invalid','Source envelope is invalid or ownership does not match.')};cancelWork(record,'source_invalid','Current source is invalid.');render(record);}return;}
   const previous=source.accepted;
   if(previous){
    if(snapshot.sequence<previous.sequence){for(const record of targets())diagnostic(record,'out_of_order','Older source sequence ignored.');return;}
    const sameRevision=snapshot.revision===previous.revision,sameValues=sameSubscriptionValues(snapshot.values,previous.values);
    if(snapshot.sequence===previous.sequence&&(!sameRevision||!sameValues)||sameRevision&&!sameValues){source.valid=false;for(const record of allTargets()){record.condition={status:'invalid',evaluation:null,diagnostic:subscriptionReason('source_conflict','Source version or sequence conflicts with accepted data.')};cancelWork(record,'source_conflict','Conflicting source data invalidated waiting work.');render(record);}return;}
    if(snapshot.sequence===previous.sequence){if(!initial||!source.valid)return;}
   }
   const changed=previous&&(previous.sequence!==snapshot.sequence||previous.revision!==snapshot.revision);source.accepted=snapshot;source.valid=true;
   const gap=source.gap;source.gap=false;
   for(const record of targets()){
    if(changed)cancelWork(record,'source_changed','Source changed; entered delivery may already have completed.');
    if(gap)record.resetBaseline=true;
    evaluate(record,snapshot);
   }
  }finally{processing=false;}
 }
 function detach(record){
  const source=record.channel;if(![...records.values()].some(other=>other!==record&&other.channel===source&&other.state==='enabled')){source.off?.();source.off=null;}
 }
 function stop(record){
  record.state='disabled';detach(record);record.activation?.controller.abort();cancelWork(record,'disabled','Subscription stopped; dispatched notifications are not reversed.');render(record);
 }
 async function activate(record,purpose){
  const id=crypto.randomUUID();record.generationId=id;record.state=purpose==='subscribe'?'subscribing':'enabling';const activation={controller:new AbortController()};record.activation=activation;render(record);
  try{
   const allowed=await bounded(activation.controller,signal=>adapters.authorize(subscriptionData({purpose,owner,subscription:record.config,sourceId:record.config.sourceId,request:null}),{signal}));
   if(!generation(record,id)||record.activation!==activation||activation.controller.signal.aborted||record.state==='disabled')throw new Error('Subscription activation cancelled');
   if(allowed!==true)throw new Error('Subscription enrollment denied');
   record.state='enabled';record.lastDefinite=null;record.episodeRequests=0;record.resetBaseline=false;
   const source=record.channel;
   if(!source.off){let first=true;const off=source.channel.subscribe(value=>{const initial=first;first=false;process(source,value,null,initial);});if(!generation(record,id)||record.state!=='enabled'){off();throw new Error('Subscription stopped during attachment');}source.off=off;}
   else process(source,source.channel.snapshot,record,true);
   if(!generation(record,id)||record.state!=='enabled')throw new Error('Subscription stopped during initial observation');
   return structuredClone(state(record));
  }catch{
   if(current(record)){if(purpose==='subscribe'&&record.state!=='disabled'){stop(record);records.delete(record.config.id);record.abort.abort();record.node.remove();}else{record.state='disabled';detach(record);render(record);}}
   throw new Error('Subscription authorization denied, cancelled or unavailable');
  }finally{if(record.activation===activation)record.activation=null;render(record);}
 }
 root.subscribe=config=>{
  ensure();config=subscriptionConfig(config);if(!sources.has(config.sourceId))throw new TypeError('Unknown explicit subscription source');
  if(records.has(config.id)||records.size>=SL.records)throw new RangeError('Duplicate subscription identity or subscription capacity exceeded');
  const record={config,channel:sources.get(config.sourceId),lifetimeId:crypto.randomUUID(),generationId:null,state:'subscribing',source:{id:config.sourceId,revision:null,sequence:null},condition:{status:'unevaluated',evaluation:null,diagnostic:null},delivery:null,counts:{requested:0,dispatched:0,delivered:0,failed:0,unknown:0,suppressed:0},lastDefinite:null,episode:0,episodeRequests:0,lastRequestSequence:null,requestedRevisions:new Set(),resetBaseline:false,activation:null,work:null,feedback:null,abort:new AbortController()};
  record.node=element('section',{'data-subscription-id':config.id,style:{minWidth:'0'}});record.status=element('p',{role:'status','data-subscription-condition':''});record.receipt=element('p',{'data-subscription-delivery':''});record.countView=element('p');
  const invoke=action=>{Promise.resolve().then(action).catch(()=>{if(!disposed)notice.textContent='Subscription operation rejected; check identity, consent and host authorization.';});};
  record.enable=button('Enable');record.disable=button('Disable');const unsubscribe=button('Unsubscribe');
  for(const [node,fn]of [[record.enable,()=>root.enable(config.id)],[record.disable,()=>root.disable(config.id)],[unsubscribe,()=>root.unsubscribe(config.id)]])node.addEventListener('click',()=>invoke(fn),{signal:record.abort.signal});
  record.node.append(element('h4',{},config.label),keyValue('Source',config.sourceId),record.status,record.receipt,record.countView,stack([record.enable,record.disable,unsubscribe],{direction:'row',style:{flexWrap:'wrap'}}));records.set(config.id,record);content.append(record.node);return activate(record,'subscribe');
 };
 root.enable=id=>{const record=recordFor(id);if(record.state==='enabled')return Promise.resolve(structuredClone(state(record)));if(record.activation)throw new Error('Subscription authorization is pending');return activate(record,'enable');};
 root.disable=id=>{const record=recordFor(id);if(record.state!=='disabled')stop(record);};
 root.unsubscribe=id=>{const record=recordFor(id);stop(record);records.delete(id);record.feedback?.();record.abort.abort();record.node.remove();};
 root.snapshot=()=>{ensure();return structuredClone({owner,cadence:'source-event',requestCount,subscriptions:[...records.values()].map(state)});};
 root.dispose=()=>{if(disposed)return;for(const record of records.values()){stop(record);record.feedback?.();record.abort.abort();}disposed=true;records.clear();for(const source of sources.values()){source.off?.();source.off=null;}sources.clear();adapters=null;root.replaceChildren();};
 notice.textContent='No subscriptions until explicit Subscribe consent.';return root;
}

// Typed calculation authoring controls; host owns validation and persistence.
const arity=op=>op==='if'?3:['not'].includes(op)?1:2;
export function createCalculationInputsEditor(value=[],changed=()=>{}){
 const root=element('div'),rows=[];
 function add(v={}){const id=input({value:v.id||'','aria-label':'Rule input ID',maxlength:64}),label=input({value:v.label||'','aria-label':'Rule input label',maxlength:120}),type=select(['decimal','boolean'],{value:v.type||'decimal',label:'Rule input type'}),unit=input({value:v.unit||'','aria-label':'Rule input unit',maxlength:80});
  const row=element('div',{},[field('Input ID',id),field('Label',label),field('Type',type),field('Unit (decimal only)',unit),button('Remove rule input',{onClick:()=>{rows.splice(rows.indexOf(entry),1);row.remove();changed();}})]),entry={id,label,type,unit};rows.push(entry);root.append(row);
 }
 for(const item of value)add(item);
 root.append(button('Add rule input',{onClick:()=>{if(rows.length>=32)return;add();changed();}}));
 return {root,read:()=>rows.map(r=>({id:r.id.value,label:r.label.value||r.id.value,type:r.type.value,unit:r.type.value==='decimal'?r.unit.value:null}))};
}
export function createCalculationExpressionEditor(value,changed=()=>{},depth=0){
 const root=element('div',{style:{paddingLeft:depth?'12px':'0',borderLeft:depth?'1px solid var(--line)':'none'}}),body=element('div');
 const choices=['unspecified','input','decimal','boolean','add','sub','mul','div','min','max','gte','lte','gt','lt','eq','neq','and','or','not','if'];
 const initial=value?.ref?'input':value?.literal?.type||value?.op||'unspecified';
 const kind=select(depth>=12?choices.slice(0,4):choices,{value:initial,label:'Expression node'});let read;
 function build(v){body.replaceChildren();const k=kind.value;
  if(k==='input'){const c=input({value:v?.ref||'','aria-label':'Expression input ID'});body.append(field('Named input',c));read=()=>({ref:c.value});}
  else if(k==='decimal'){const c=input({value:v?.literal?.value??'','aria-label':'Expression decimal'}),u=input({value:v?.literal?.dimension?.unit||'','aria-label':'Expression unit'});body.append(field('Decimal value',c),field('Unit',u));read=()=>({literal:{type:'decimal',value:c.value,dimension:{unit:u.value||null,currency:null}}});}
  else if(k==='boolean'){const c=select([{value:'true',label:'True'},{value:'false',label:'False'}],{value:String(v?.literal?.value??true),label:'Expression boolean'});body.append(c);read=()=>({literal:{type:'boolean',value:c.value==='true'}});}
  else if(k==='unspecified')read=()=>undefined;
  else {const args=[];for(let i=0;i<arity(k);i++){const next=createCalculationExpressionEditor(v?.args?.[i],changed,depth+1);args.push(next);body.append(element('p',{},k==='if'?['Condition','When true','When false'][i]:'Argument '+(i+1)),next.root);}read=()=>({op:k,args:args.map(a=>a.read())});}
 }
 kind.addEventListener('change',()=>{build();changed();});root.append(field('Expression',kind),body);build(value);return {root,read:()=>read()};
}
