const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const object=(value,keys)=>{if(!value||![Object.prototype,null].includes(Object.getPrototypeOf(value))||Object.keys(value).some(key=>!keys.includes(key)))throw new TypeError('Invalid supplied relationship object');};
const text=(value,max=200)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw new TypeError('Invalid relationship identity or label');return value;};
const optionalText=value=>{if(value===undefined||value===null)return null;if(typeof value!=='string'||value.length>2000)throw new TypeError('Invalid supplied relationship text');return value;};

/** Bounded explicit public records/links, not a recommendation or provider engine. */
export function relatedRecords(input){
 object(input,['label','records','relationships','sourceId']);
 if(!Array.isArray(input.records)||input.records.length>1000)throw new TypeError('Use at most 1000 supplied related records');
 const ids=new Set(),records=input.records.map(record=>{
  object(record,['id','label','summary']);const id=text(record.id);if(ids.has(id))throw new TypeError('Duplicate supplied record ID');ids.add(id);
  return {id,label:text(record.label),summary:optionalText(record.summary)};
 });
 if(!Array.isArray(input.relationships??[])||(input.relationships?.length??0)>2000)throw new TypeError('Use at most 2000 supplied relationships');
 const relationships=(input.relationships??[]).map(link=>{
  object(link,['sourceId','targetId','reason','rank']);
  const rank=link.rank??null;if(rank!==null&&!Number.isFinite(rank))throw new TypeError('Rank must be finite supplied metadata or null');
  return {sourceId:text(link.sourceId),targetId:text(link.targetId),reason:optionalText(link.reason),rank};
 });
 const sourceId=input.sourceId??null;if(sourceId!==null&&!ids.has(sourceId))throw new TypeError('Select an exact supplied source ID');
 return freeze({label:text(input.label??'Supplied related records'),records,relationships,sourceId});
}

/** One-hop directed projection, preserving first appearance and every supplied fact. */
export function projectRelated(source,sourceId){
 const config=relatedRecords(source),selected=sourceId===undefined?config.sourceId:sourceId;
 const byId=new Map(config.records.map(record=>[record.id,record]));
 if(selected!==null&&!byId.has(selected))throw new TypeError('Unknown relationship source selection');
 const seen=new Map(),targets=new Map(),unknown=[],self=[],duplicates=[];
 config.relationships.forEach((link,index)=>{
  const fact={...link,index},key=JSON.stringify([link.sourceId,link.targetId]);
  if(seen.has(key))duplicates.push({...fact,firstIndex:seen.get(key)});else seen.set(key,index);
  const missingIds=[...new Set([link.sourceId,link.targetId].filter(id=>!byId.has(id)))];
  if(missingIds.length)unknown.push({...fact,missingIds});
  if(link.sourceId===link.targetId)self.push(fact);
  if(missingIds.length||link.sourceId===link.targetId||selected===null||link.sourceId!==selected)return;
  if(!targets.has(link.targetId))targets.set(link.targetId,{...byId.get(link.targetId),relationships:[]});
  targets.get(link.targetId).relationships.push(fact);
 });
 const rows=[...targets.values()],partial=selected!==null&&(unknown.some(link=>link.sourceId===selected)||self.some(link=>link.sourceId===selected));
 return freeze({sourceId:selected,source:selected===null?null:byId.get(selected),state:selected===null?'unselected':partial?'partial':rows.length?'ready':'empty',partial,rows,
  diagnostics:{unknown,self,duplicates},counts:{targets:rows.length,relationships:rows.reduce((sum,row)=>sum+row.relationships.length,0),duplicates:duplicates.filter(link=>link.sourceId===selected).length,unknown:unknown.length,self:self.length}});
}
