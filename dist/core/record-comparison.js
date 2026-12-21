import { recordDate } from './record-date.js';
import { compareReference } from './reference-comparison.js';
import { imageInspection } from './image-inspection.js';

const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const object=(value,keys)=>{if(!value||![Object.prototype,null].includes(Object.getPrototypeOf(value))||Object.keys(value).some(key=>!keys.includes(key)))throw new TypeError('Invalid record comparison object');};
const text=(value,max=200)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw new TypeError('Invalid comparison identity or label');return value;};
const own=(value,key)=>Object.hasOwn(value,key)?value[key]:undefined;

/** Explicit source projections and canonical-to-source key maps; no property discovery. */
export function recordComparison(input){
 object(input,['label','fields','records','images','selectedIds','differencesOnly']);
 if(!Array.isArray(input.fields)||input.fields.length>40)throw new TypeError('Use at most 40 mapped fields');
 const fieldIds=new Set(),fields=input.fields.map(field=>{
  object(field,['id','label','caseSensitive']);const id=text(field.id,64);
  if(!/^[A-Za-z][A-Za-z0-9_-]*$/.test(id)||fieldIds.has(id)||field.caseSensitive!==undefined&&typeof field.caseSensitive!=='boolean')throw new TypeError('Unique fields and explicit text comparison options required');fieldIds.add(id);
  return {id,label:text(field.label),caseSensitive:field.caseSensitive??true};
 });
 const images=imageInspection({images:input.images??[]}).images,imageIds=new Set(images.map(image=>image.id));
 if(!Array.isArray(input.records)||input.records.length>24)throw new TypeError('Use at most 24 supplied records');
 const ids=new Set(),records=input.records.map(record=>{
  object(record,['id','label','mapping','values','imageIds']);const id=text(record.id);if(ids.has(id))throw new TypeError('Duplicate comparison source ID');ids.add(id);
  object(record.mapping??{},[...fieldIds]);
  const mapping=Object.fromEntries(Object.entries(record.mapping??{}).map(([key,value])=>[key,text(value)]));
  object(record.values??{},Object.values(mapping));
  const values=Object.fromEntries(Object.entries(record.values??{}).map(([key,sample])=>{
   object(sample,['type','value','unit','currency']);const {type,value}=sample;
   if(!['text','number','boolean','date'].includes(type))throw new TypeError('Explicit comparison value type required');
   if(value!==null&&!(type==='text'?typeof value==='string'&&value.length<=2000:type==='number'?Number.isFinite(value):type==='boolean'?typeof value==='boolean':Boolean(recordDate(value))))throw new TypeError('Comparison value does not match its declared type');
   if(type!=='number'&&(sample.unit!==undefined||sample.currency!==undefined))throw new TypeError('Only numeric comparison values have dimensions');
   if(type==='number'){
    const unit=sample.unit==null?null:text(sample.unit,80),currency=sample.currency??null;
    if(currency!==null&&(typeof currency!=='string'||!/^[A-Z]{3}$/.test(currency)))throw new TypeError('Invalid explicit comparison currency');
    return [key,{type,value,unit,currency}];
   }
   return [key,{type,value}];
  }));
  if(!Array.isArray(record.imageIds??[])||(record.imageIds?.length??0)>24||(record.imageIds??[]).some(id=>!imageIds.has(id))||new Set(record.imageIds??[]).size!==(record.imageIds?.length??0))throw new TypeError('Record images require unique supplied image IDs');
  return {id,label:text(record.label),mapping,values,imageIds:[...(record.imageIds??[])]};
 });
 const selected=input.selectedIds??[records[0]?.id??null,records[1]?.id??records[0]?.id??null];
 if(!Array.isArray(selected)||selected.length!==2||selected.some(id=>!ids.has(id)&&!(id===null&&!records.length)))throw new TypeError('Select two supplied source IDs');
 if(input.differencesOnly!==undefined&&typeof input.differencesOnly!=='boolean')throw new TypeError('Invalid differences-only state');
 return freeze({label:text(input.label??'Record comparison'),fields,records,images,selectedIds:[...selected],differencesOnly:input.differencesOnly??false});
}

/** Classify only explicit typed mappings. Unknown values never establish equality. */
export function compareRecords(source,selectedIds){
 const config=recordComparison(source),selected=selectedIds??config.selectedIds;
 if(!Array.isArray(selected)||selected.length!==2||selected.some(id=>!config.records.some(record=>record.id===id)&&!(id===null&&!config.records.length)))throw new TypeError('Unknown comparison source selection');
 const records=selected.map(id=>config.records.find(record=>record.id===id));
 const rows=config.fields.map(field=>{
  const sides=records.map(record=>{
   const sourceKey=record?own(record.mapping,field.id):undefined,sample=sourceKey===undefined?undefined:own(record.values,sourceKey);
   return {sourceKey:sourceKey??null,sample:sample??null};
  });
  const [left,right]=sides.map(side=>side.sample),missingSides=sides.flatMap((side,index)=>!side.sample||side.sample.value===null?[index===0?'left':'right']:[]);
  let state,reason='',numeric=null;
  if(missingSides.length){state='missing';reason='Missing or null supplied value';}
  else if(left.type!==right.type){state='incompatible';reason='Different declared types';}
  else if(left.type==='number'&&(left.unit!==right.unit||left.currency!==right.currency)){state='incompatible';reason='Different units or currencies';}
  else {
   const value=sample=>sample.type==='date'?Date.parse(sample.value):sample.type==='text'&&!field.caseSensitive?sample.value.toLowerCase():sample.value;
   state=value(left)===value(right)?'equal':'different';
   if(left.type==='number')numeric=compareReference(left,right);
  }
  return {id:field.id,label:field.label,state,reason,left:sides[0],right:sides[1],missingSides,numeric};
 });
 return freeze({selectedIds:[...selected],rows,counts:Object.fromEntries(['equal','different','missing','incompatible'].map(state=>[state,rows.filter(row=>row.state===state).length]))});
}
