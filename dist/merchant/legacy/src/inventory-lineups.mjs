import {showPreferences} from './show-plan.mjs';
import {preparationSettings} from './show-preparations.mjs';
import {pricingState} from './pricing-policy.mjs';

// Explicitly curated membership is never rebuilt from a price policy.
export function completeLineups(items,raw) {
 const config=showPreferences(raw),prep=config.preparations,channel=config.channel;
 const live=items.filter(i=>i.status!=='archived'&&Number(i.shopify_available_quantity??i.quantity)>0);
 const sessions=prep.sessions.filter(s=>s.channel!==channel||s.allocationMode!=='auto').map(s=>structuredClone(s));
 const allocated=new Set(sessions.filter(s=>s.channel===channel).flatMap(s=>s.itemIds));
 const handmade=new Set([...prep.onDemandIds,...live.filter(i=>i.inspection_results?.pricing_details?.origin==='seller_made').map(i=>i.id)]);
 const groups=new Map();
 for(const item of live) {
   if(allocated.has(item.id))continue;
   const state=pricingState(item,{policy:config.pricing,...(Object.hasOwn(config.starts,item.id)?{startOverride:config.starts[item.id]}:{})});
   const mode=handmade.has(item.id)?'on_demand':'auction';
   const start=mode==='on_demand'?state.priceMinor:state.startMinor;
   const key=mode==='on_demand'?'on-demand':String(start??'unpriced');
   if(!groups.has(key))groups.set(key,{start,mode,ids:[]});
   groups.get(key).ids.push(item.id);
 }
 for(const [key,{start,mode,ids}] of groups) {
   if(ids.length>200)throw Error('Show capacity exceeded. Split this group before saving; no partial lineup was saved.');
   let id=`inventory-${channel}-${key}`;
   while(sessions.some(s=>s.id===id))id+='-auto';
   sessions.push({id,name:mode==='on_demand'?'Handmade · on demand / Buy It Now':'Automatic lineup',nameAutomatic:true,
     channel,mode,allocationMode:'auto',pricingMode:'auto',date:'',time:'',startMinor:start??1,itemIds:ids,itemStarts:{}});
 }
 if(sessions.length>20)throw Error('These groups need more than twenty shows. Combine existing shows before rebuilding.');
 return preparationSettings({...prep,sessions,held:prep.heldChannel===channel?{}:prep.held,onDemandIds:[...handmade]});
}
