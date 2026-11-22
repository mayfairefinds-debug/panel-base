import { estimatedProfit, auctionRules } from '../backend/_shared/auction-pricing.mjs';
import { pricingState } from './pricing-policy.mjs';
import { validLocalDate } from './local-schedule.mjs';
export const isInventoryReference=value=>typeof value==='string'&&(/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value)||/^shopify:gid:\/\/shopify\/ProductVariant\/\d+$/.test(value));
const uuid=isInventoryReference;
export function whatnotShowLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ['whatnot.com','www.whatnot.com'].includes(url.hostname) && !url.username && !url.password ? url.href.slice(0,500) : '';
  } catch { return ''; }
}
export function showOfferCleared(show, id, now = Date.now()) {
  if (show.outcomes?.[id] === 'sold' || show.outcomes?.[id] === 'fixed') return false;
  if (show.channel !== 'whatnot') return true;
  const age = now - (show.cleared?.[id] || 0);
  return age >= 0 && age < 4 * 60 * 60 * 1000;
}
export function preparationSettings(raw={}) {
  raw=raw&&typeof raw==='object'?raw:{};
  const textMap=(value,max)=>Object.fromEntries(Object.entries(value||{}).filter(([id,v])=>uuid(id)&&typeof v==='string'&&v.trim()).slice(0,100).map(([id,v])=>[id,v.trim().slice(0,max)]));
  const used=new Set(),names=new Set();
  const sessions=(Array.isArray(raw.sessions)?raw.sessions:[]).filter(s=>s&&/^[a-z0-9-]{1,60}$/.test(s.id||'')&&typeof s.name==='string'&&Number.isSafeInteger(s.startMinor)&&s.startMinor>0&&s.startMinor<=10000000).filter(s=>{if(names.has(s.id)||!s.name.trim())return false;names.add(s.id);return true;}).slice(0,20).map(s=>{
    const channel=s.channel==='ebay'?'ebay':'whatnot';
    const itemIds=[...new Set((Array.isArray(s.itemIds)?s.itemIds:[]).filter(uuid))].slice(0,200).filter(id=>{const key=channel+':'+id;if(used.has(key))return false;used.add(key);return true;});
    return {allocationMode:s.allocationMode==='auto'?'auto':'manual',automaticItemIds:[...new Set((Array.isArray(s.automaticItemIds)?s.automaticItemIds:[]).filter(id=>itemIds.includes(id)))],pricingMode:s.pricingMode==='auto'?'auto':'manual',nameAutomatic:s.nameAutomatic===true,id:s.id,name:s.name.trim().slice(0,100),channel,...(channel==='whatnot'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s.whatnotShowId||'')?{whatnotShowId:s.whatnotShowId.toLowerCase()}:{}),showLink: whatnotShowLink(s.showLink), outcomes: Object.fromEntries(Object.entries(s.outcomes||{}).filter(([id,outcome])=>itemIds.includes(id)&&['sold','rerun','fixed'].includes(outcome))), cleared: Object.fromEntries(Object.entries(s.cleared||{}).filter(([id,at])=>itemIds.includes(id)&&Number.isSafeInteger(at)&&at>0)),mode:s.mode==='on_demand'?'on_demand':'auction',time:/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s.time||'')?s.time:'',date:validLocalDate(s.date)?s.date:'',startMinor:s.startMinor,itemIds,itemStarts:Object.fromEntries(Object.entries(s.itemStarts||{}).filter(([id,n])=>itemIds.includes(id)&&Number.isSafeInteger(n)&&n>0&&n<=10000000))};
  });
  return {sessions,onDemandIds:[...new Set((Array.isArray(raw.onDemandIds)?raw.onDemandIds:[]).filter(uuid))].slice(0,400),heldChannel:raw.heldChannel==='ebay'?'ebay':'whatnot',held:textMap(raw.held,200),categories:textMap(raw.categories,80),reviewedAt:typeof raw.reviewedAt==='string'?raw.reviewedAt.slice(0,40):''};
}
export function preparedItemChecks(item,start,rules) {
  const blockers=[];
  if(!item)return {blockers:['Item no longer available'],weightNeeded:true,contribution:null};
  if(!['published','draft'].includes(item.status))blockers.push('Review / approval needed');
  if(item.shopify_sync_warning)blockers.push('Shopify stock or listing needs refresh');
  const stock=Number(item.shopify_available_quantity??item.quantity);
  if(!Number.isFinite(stock)||stock<1)blockers.push('No confirmed available stock');
  if(!Number.isSafeInteger(start)||start<=0)blockers.push('A valid start is needed');
  if(!Number.isSafeInteger(item.approved_price_minor)||start>item.approved_price_minor)blockers.push('Start exceeds the saved listing price');
  const contribution=estimatedProfit(start,item.intake_cost_minor,rules);
  if(contribution==null||contribution<rules.minimumProfitMinor||contribution/start*100<rules.marginPercent)blockers.push('Start does not meet current earnings targets');
  const weight=Number(item.inspection_results?.weight_g ?? item.weight_grams);
  return {blockers,weightNeeded:!Number.isFinite(weight)||weight<=0,contribution};
}
export function preparedSessions(items,config) {
  config={...config,channel:config.channel==='ebay'?'ebay':'whatnot',pricing:auctionRules(config.pricing),preparations:preparationSettings(config.preparations)};
  const byId=new Map(items.map(i=>[i.id,i]));
  return config.preparations.sessions.filter(s=>s.channel===config.channel).map(s=>({...s,rows:s.itemIds.map(id=>{
    const item=byId.get(id),start=resolvedSessionStart(s,item,config,id);
    const checks=preparedItemChecks(item,start.startMinor,config.pricing);
    if(start.startMinor==null)checks.blockers.push('Automatic pricing needs supported evidence and viable costs');
    if(s.pricingMode!=='auto' && item && pricingState(item,{policy:config.pricing}).startMinor!==start.startMinor)checks.notices=['Manual show start differs from the current automatic start'];
    return {id,item,...start,checks};
  })}));
}

export function resolvedSessionStart(session,item,config,id=item?.id) {
  if(Object.hasOwn(session.itemStarts||{},id))return {startMinor:session.itemStarts[id],pricingMode:'manual'};
  if(session.pricingMode!=='auto' && !session.automaticItemIds?.includes(id))return {startMinor:session.startMinor,pricingMode:'manual'};
  if(!item)return {startMinor:null,pricingMode:'auto'};
  const state=pricingState(item,{policy:config.pricing,...(Object.hasOwn(config.starts||{},id)?{startOverride:config.starts[id]}:{})});
  return {startMinor:session.mode==='on_demand'?state.priceMinor:state.startMinor,pricingMode:state.startMode,priceConflict:state.priceConflict};
}

export const sessionStart=(session,id)=>session.itemStarts?.[id]??session.startMinor;
export function reorderSession(prep,sessionId,id,direction) {
 return {...prep,sessions:prep.sessions.map(s=>{if(s.id!==sessionId)return s;const ids=[...s.itemIds],index=ids.indexOf(id),next=index+direction;if(index<0||next<0||next>=ids.length)return s;[ids[index],ids[next]]=[ids[next],ids[index]];return {...s,itemIds:ids,allocationMode:'manual'};})};
}
export function movePreparedItem(prep,id,targetId) {
 const target=prep.sessions.find(s=>s.id===targetId),source=prep.sessions.find(s=>s.itemIds.includes(id));
 if(source?.outcomes?.[id]==='sold'||source?.outcomes?.[id]==='fixed')throw Error('Clear the after-show outcome before moving this item.');
 if(target&&target.itemIds.length>=200&&!target.itemIds.includes(id))throw Error('A lineup can contain up to 200 items.');
 const held={...prep.held};if(!targetId)held[id]='Removed from prepared lineup';else delete held[id];
 return {...prep,held,sessions:prep.sessions.map(s=>{const itemIds=s.itemIds.filter(v=>v!==id),itemStarts={...s.itemStarts};delete itemStarts[id];if(s.id===targetId){itemIds.push(id);if(source && source.pricingMode!=='auto' && !source.automaticItemIds?.includes(id))itemStarts[id]=sessionStart(source,id);}const cleared={...s.cleared};delete cleared[id];return {...s,itemIds,itemStarts,cleared,allocationMode:'manual',automaticItemIds:[...new Set([...(s.automaticItemIds||[]),...(s.id===targetId && source && (source.pricingMode==='auto'||source.automaticItemIds?.includes(id)) && !Object.hasOwn(source.itemStarts||{},id) ? [id]:[])])].filter(v=>itemIds.includes(v))};})};
}
export function combineSessions(prep,targetId,sourceId) {
 const target=prep.sessions.find(s=>s.id===targetId),source=prep.sessions.find(s=>s.id===sourceId);
 if(!target||!source||targetId===sourceId||target.channel!==source.channel)throw Error('Choose another show on the same channel.');
 const ids=[...new Set([...target.itemIds,...source.itemIds])];if(ids.length>200)throw Error('Combined lineups can contain up to 200 items.');
 const isAutomatic=(s,id)=>!Object.hasOwn(s.itemStarts||{},id)&&(s.pricingMode==='auto'||s.automaticItemIds?.includes(id));
 const automaticItemIds=[...target.itemIds.filter(id=>isAutomatic(target,id)),...source.itemIds.filter(id=>isAutomatic(source,id))];
 const starts=Object.fromEntries([...target.itemIds.filter(id=>!isAutomatic(target,id)).map(id=>[id,sessionStart(target,id)]),...source.itemIds.filter(id=>!isAutomatic(source,id)).map(id=>[id,sessionStart(source,id)])]);
 return {...prep,sessions:prep.sessions.filter(s=>s.id!==sourceId).map(s=>s.id===targetId?{...s,name:'Combined show',nameAutomatic:false,allocationMode:'manual',pricingMode:'manual',automaticItemIds,itemIds:ids,itemStarts:starts}:s)};
}

export function nextSessionId(sessions,channel,now=new Date()) {
 const rows=sessions.filter(s=>s.channel===channel),today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
 const future=rows.filter(s=>s.date&&s.date>=today).sort((a,b)=>`${a.date} ${a.time||'00:00'}`.localeCompare(`${b.date} ${b.time||'00:00'}`));
 return future.find(s=>!s.time||new Date(`${s.date}T${s.time}`)>=now)?.id||future[0]?.id||rows.find(s=>!s.date)?.id||rows[0]?.id||'';
}

export function placePreparedItem(prep,id,targetId,beforeId=null) {
 const target=prep.sessions.find(show=>show.id===targetId);
 if(!target)throw Error('Choose an existing show.');
 if(beforeId===id)return prep;
 if(beforeId!==null&&!target.itemIds.includes(beforeId))throw Error('The drop position changed. Try again.');
 const source=prep.sessions.find(show=>show.itemIds.includes(id));
 const next=source?.id===targetId?prep:movePreparedItem(prep,id,targetId);
 return {...next,sessions:next.sessions.map(show=>{
  if(show.id!==targetId)return show;
  const itemIds=show.itemIds.filter(value=>value!==id),index=beforeId===null?itemIds.length:itemIds.indexOf(beforeId);
  itemIds.splice(index,0,id);
  return {...show,itemIds,allocationMode:'manual'};
 })};
}
