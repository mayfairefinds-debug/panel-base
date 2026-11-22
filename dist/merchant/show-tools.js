import {preparationSettings,showOfferCleared,whatnotShowLink} from './legacy/src/show-preparations.mjs';
import {localSchedule} from './legacy/src/local-schedule.mjs';

/** Scope mutations to the selected channel; the same stock can be planned on another. */
export function changeShowChannel(config,action){
 const prep=config.preparations,other=prep.sessions.filter(s=>s.channel!==config.channel);
 const local={...prep,sessions:prep.sessions.filter(s=>s.channel===config.channel),held:prep.heldChannel===config.channel?prep.held:{},heldChannel:config.channel};
 const next=action(local);
 return {...config,preparations:preparationSettings({...next,sessions:[...other,...next.sessions]})};
}
export function runningOrderCsv(show,now=Date.now()){
 if(!show.rows.length)throw Error('Add items before exporting a running order.');
 if(['past','invalid'].includes(localSchedule(show.date,show.time,now).status))throw Error('Update the local show date/time before exporting.');
 if(show.rows.some(r=>r.checks.blockers.length||r.checks.weightNeeded))throw Error('Resolve item checks before exporting.');
 if(show.channel==='whatnot'&&show.itemIds.some(id=>!showOfferCleared(show,id,now)))throw Error('Check competing offers before exporting. Checks expire after four hours.');
 const rows=[['Order','SKU','Title','Category','Start USD','Shopify/BIN USD','Size','Weight g'],...show.rows.map(({item,startMinor},i)=>[i+1,item.sku||'',item.listing_title||item.title||'',item.product_type||item.category||'',(startMinor/100).toFixed(2),item.approved_price_minor==null?'':(item.approved_price_minor/100).toFixed(2),item.inspection_results?.size||'',item.inspection_results?.weight_g||item.weight_grams||''])];
 return '\uFEFF'+rows.map(row=>row.map(value=>'"'+String(value).replace(/^[=+@\t\r-]/,m=>"'"+m).replaceAll('"','""')+'"').join(',')).join('\r\n');
}

/** Snapshot an explicitly selected connected event into a personal plan, once per event. */
export function planForWhatnotShow(config,show){
 if(!show||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(show.id||'')||!['scheduled','live','stopped'].includes(show.status)||typeof show.title!=='string'||!show.title.trim())throw Error('Choose an available Whatnot show.');
 const remoteId=show.id.toLowerCase(),existing=config.preparations.sessions.find(s=>s.channel==='whatnot'&&s.whatnotShowId===remoteId);
 if(existing)return {config:{...config,channel:'whatnot'},id:existing.id};
 if(config.preparations.sessions.length>=20)throw Error('You can prepare up to twenty shows.');
 let date='',time='';
 if(show.scheduledStartAt){const start=new Date(show.scheduledStartAt);if(!Number.isFinite(start.getTime()))throw Error('This Whatnot show has an invalid schedule.');date=`${start.getFullYear()}-${String(start.getMonth()+1).padStart(2,'0')}-${String(start.getDate()).padStart(2,'0')}`;time=`${String(start.getHours()).padStart(2,'0')}:${String(start.getMinutes()).padStart(2,'0')}`;}
 const id='whatnot-'+remoteId;
 if(config.preparations.sessions.some(s=>s.id===id))throw Error('A saved plan already uses this show reference.');
 const session={id,whatnotShowId:remoteId,name:show.title.trim().slice(0,100),channel:'whatnot',date,time,showLink:whatnotShowLink(show.url),startMinor:100,pricingMode:'auto',allocationMode:'manual',itemIds:[],itemStarts:{}};
 return {id,config:{...config,channel:'whatnot',preparations:preparationSettings({...config.preparations,sessions:[...config.preparations.sessions,session]})}};
}
