import { collectionCompletion } from './collection-completion.js';

const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const object=(value,keys)=>{if(!value||![Object.prototype,null].includes(Object.getPrototypeOf(value))||Object.keys(value).some(key=>!keys.includes(key)))throw new TypeError('Invalid collection builder object');};
const text=(value,max=200)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw new TypeError('Invalid collection text or source ID');return value;};
const quantity=value=>{if(!Number.isSafeInteger(value)||value<1)throw new TypeError('Quantity must be a positive safe integer');return value;};
const dimensions=value=>{
 const unit=value.unit==null?null:text(value.unit,80),currency=value.currency??null;
 if(currency!==null&&(typeof currency!=='string'||!/^[A-Z]{3}$/.test(currency)))throw new TypeError('Invalid explicit currency');
 return {unit,currency};
};
function entriesFor(items,entries){
 if(!Array.isArray(entries)||entries.length>200)throw new TypeError('Use at most 200 collection entries');
 const ids=new Set(items.map(item=>item.id));
 for(const entry of entries){object(entry,['id','quantity']);if(!ids.has(entry.id))throw new TypeError('Collection entry requires an exact supplied source ID');quantity(entry.quantity);}
 // Reuse known-ID aggregation, retaining first appearance order without inference.
 const result=collectionCompletion({mode:'quantity',present:entries}).unrelated;
 let units=0;for(const entry of result){units+=entry.quantity;if(!Number.isSafeInteger(units))throw new RangeError('Collection unit count exceeds safe integer range');}
 return result;
}

/** Public projection only: explicit IDs, labels, per-item mapped measures and constraints. */
export function collectionBuilder(input){
 object(input,['label','sourceRevision','items','measures','entries','constraints']);
 if(!Array.isArray(input.measures??[])||(input.measures?.length??0)>12)throw new TypeError('Use at most 12 mapped measures');
 const keys=new Set(),measures=(input.measures??[]).map(measure=>{
  object(measure,['key','label']);const key=text(measure.key,64);
  if(!/^[A-Za-z][A-Za-z0-9_-]*$/.test(key)||keys.has(key))throw new TypeError('Unique explicit measure keys required');keys.add(key);
  return {key,label:text(measure.label)};
 });
 if(!Array.isArray(input.items)||input.items.length>1000)throw new TypeError('Use at most 1000 supplied collection items');
 const ids=new Set(),items=input.items.map(item=>{
  object(item,['id','label','values','available']);const id=text(item.id);if(ids.has(id))throw new TypeError('Duplicate catalog source ID');ids.add(id);
  if(item.available!==undefined&&typeof item.available!=='boolean')throw new TypeError('Availability must be explicit boolean');
  object(item.values??{},[...keys]);
  return {id,label:text(item.label),...(item.available===false?{available:false}:{}),values:Object.fromEntries(measures.map(({key})=>{
   const sample=item.values&&Object.hasOwn(item.values,key)?item.values[key]:{value:null};object(sample,['value','unit','currency']);
   if(sample.value!==null&&!Number.isFinite(sample.value))throw new TypeError('Measures require finite numbers or explicit null');
   return [key,{value:sample.value,...dimensions(sample)}];
  }))};
 });
 const entries=entriesFor(items,input.entries??[]);
 if(!Array.isArray(input.constraints??[])||(input.constraints?.length??0)>40)throw new TypeError('Use at most 40 constraints');
 const ruleIds=new Set(),constraints=(input.constraints??[]).map(rule=>{
  object(rule,['id','label','metric','min','max','mode','itemId','key','unit','currency']);
  const id=text(rule.id),metric=rule.metric,mode=rule.mode??'advisory';
  if(ruleIds.has(id)||!['units','unique','per-item','item','measure'].includes(metric)||!['advisory','block'].includes(mode))throw new TypeError('Invalid collection constraint');ruleIds.add(id);
  const min=rule.min??null,max=rule.max??null;
  if(min===null&&max===null||[min,max].some(value=>value!==null&&(!Number.isFinite(value)||metric!=='measure'&&(!Number.isSafeInteger(value)||value<0)))||min!==null&&max!==null&&min>max)throw new TypeError('Invalid constraint bounds');
  if(metric==='item'?!ids.has(rule.itemId):rule.itemId!==undefined)throw new TypeError('Item constraint requires a supplied source ID');
  if(metric==='measure'?!keys.has(rule.key):['key','unit','currency'].some(key=>rule[key]!==undefined))throw new TypeError('Measure constraints require an explicit mapped key and dimensions');
  return {id,label:text(rule.label),metric,mode,min,max,...(metric==='item'?{itemId:rule.itemId}:{}),...(metric==='measure'?{key:rule.key,...dimensions(rule)}:{})};
 });
 return freeze({label:text(input.label??'Collection'),sourceRevision:input.sourceRevision==null?null:text(input.sourceRevision),items,measures,entries,constraints});
}

/** Evaluate a draft without modifying its catalog, quantities or requested order. */
export function evaluateCollection(source,entries){
 const config=collectionBuilder(source),draft=entriesFor(config.items,entries??config.entries),byId=new Map(config.items.map(item=>[item.id,item]));
 const units=draft.reduce((sum,entry)=>sum+entry.quantity,0),totals=[];
 for(const measure of config.measures){
  const groups=new Map();
  for(const entry of draft){
   const item=byId.get(entry.id),sample=item.values[measure.key],key=JSON.stringify([sample.unit,sample.currency]);
   if(!groups.has(key))groups.set(key,{key:measure.key,label:measure.label,unit:sample.unit,currency:sample.currency,knownValue:0,value:0,missingIds:[],overflow:false});
   const group=groups.get(key),amount=item.available===false||sample.value===null?null:sample.value*entry.quantity;
   if(amount===null)group.missingIds.push(entry.id);
   else if(!Number.isFinite(amount)||!Number.isFinite(group.knownValue+amount))group.overflow=true;
   else group.knownValue+=amount;
  }
  if(!draft.length)groups.set('empty',{key:measure.key,label:measure.label,unit:null,currency:null,knownValue:0,value:0,missingIds:[],overflow:false});
  for(const group of groups.values()){group.value=group.overflow||group.missingIds.length?null:group.knownValue;if(group.overflow)group.knownValue=null;totals.push(group);}
 }
 const constraints=config.constraints.map(rule=>{
  let actual,unknown=false;
  if(rule.metric==='measure'){
   actual=0;
   for(const entry of draft){const item=byId.get(entry.id),sample=item.values[rule.key];
    if(item.available===false){unknown=true;continue;}
    if(sample.value===null&&sample.unit===null&&sample.currency===null){unknown=true;continue;}
    if(sample.unit!==rule.unit||sample.currency!==rule.currency)continue;
    if(sample.value===null){unknown=true;continue;}actual+=sample.value*entry.quantity;if(!Number.isFinite(actual))unknown=true;
   }
  }else actual=rule.metric==='units'?units:rule.metric==='unique'?draft.length:rule.metric==='item'?(draft.find(entry=>entry.id===rule.itemId)?.quantity??0):null;
  const outside=value=>rule.min!==null&&value<rule.min||rule.max!==null&&value>rule.max;
  const itemIds=rule.metric==='per-item'?draft.filter(entry=>outside(entry.quantity)).map(entry=>entry.id):[];
  const state=unknown?'unknown':rule.metric==='per-item'?(itemIds.length?'fail':'pass'):outside(actual)?'fail':'pass';
  return {...rule,actual:unknown?null:actual,state,itemIds};
 });
 const unavailableIds=draft.filter(entry=>byId.get(entry.id).available===false).map(entry=>entry.id);
 return freeze({entries:draft,unique:draft.length,units,totals,constraints,unavailableIds,canApply:!unavailableIds.length&&constraints.every(rule=>rule.mode!=='block'||rule.state==='pass')});
}

/** Small immutable draft operations; host owns saving and external authorization. */
export function editCollection(source,entries,action){
 const config=collectionBuilder(source),draft=entriesFor(config.items,entries).map(entry=>({...entry}));
 object(action,['type','id','quantity','beforeId']);const index=draft.findIndex(entry=>entry.id===action.id);
 if(!['add','quantity','remove','move'].includes(action.type)||!config.items.some(item=>item.id===action.id))throw new TypeError('Unknown collection operation or source ID');
 if(action.type==='add'){if(config.items.find(item=>item.id===action.id).available===false)throw new TypeError('Source record unavailable');const amount=quantity(action.quantity??1);if(index>=0){draft[index].quantity+=amount;return entriesFor(config.items,draft);}return entriesFor(config.items,[...draft,{id:action.id,quantity:amount}]);}
 if(index<0)throw new TypeError('Collection item is no longer in the draft');
 if(action.type==='quantity')draft[index].quantity=quantity(action.quantity);
 if(action.type==='remove')draft.splice(index,1);
 if(action.type==='move'){
  if(action.beforeId===action.id)return freeze(draft);
  if(action.beforeId!=null&&!draft.some(entry=>entry.id===action.beforeId))throw new TypeError('Unknown draft ordering target');
  const [entry]=draft.splice(index,1),before=action.beforeId==null?draft.length:draft.findIndex(row=>row.id===action.beforeId);draft.splice(before,0,entry);
 }
 return entriesFor(config.items,draft);
}

/** Same-scope catalog refresh: retain exact historical IDs for drafts and History. */
export function refreshCollectionSource(source,{items,sourceRevision}){
 const config=collectionBuilder(source);
 if(!Array.isArray(items))throw new TypeError('Supplied source items required');
 const incoming=new Set(items.map(item=>item.id));
 const retained=config.items.filter(item=>!incoming.has(item.id)).map(item=>({...item,available:false,
  values:Object.fromEntries(Object.entries(item.values).map(([key,value])=>[key,{...value,value:null}]))}));
 return collectionBuilder({...config,items:[...items,...retained],sourceRevision});
}
