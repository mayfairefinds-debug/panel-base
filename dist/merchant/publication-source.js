/** Explicit approval jobs: cancellable preparation, then one provider dispatch, never automatic retry. */
export function createPublicationSource({client,onChange=()=>{},onReviewed=()=>{},onPublished=()=>{},delay=1000}){
 let scope,generation=0,disposed=false;const jobs=new Map();
 const active=job=>job&&['queued','preparing','publishing'].includes(job.phase);
 const publish=()=>onChange([...jobs.values()].map(({controller,...job})=>({...job})));
 const wait=signal=>{signal.throwIfAborted();return new Promise((resolve,reject)=>{const abort=()=>{clearTimeout(timer);reject(new DOMException('Cancelled','AbortError'));};const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},delay);signal.addEventListener('abort',abort,{once:true});});};
 function disconnect(){generation++;for(const job of jobs.values())job.controller.abort();jobs.clear();scope=null;publish();}
 async function approve(item,changes){
  if(!scope||disposed||active(jobs.get(item.id)))return;
  const actor=generation,ownScope={...scope},snapshot=structuredClone(item),proposal=changes?structuredClone(changes):null,controller=new AbortController();
  const job={id:item.id,title:item.listing_title||item.title||'Inventory item',phase:'queued',message:'Preparing to publish…',controller};jobs.set(item.id,job);publish();
  const current=()=>actor===generation&&!disposed&&jobs.get(job.id)===job;
  const call=(path,options)=>client.call(path,{...ownScope,signal:controller.signal,...options});
  try{
   await wait(controller.signal);if(!current()||controller.signal.aborted)return;
   job.phase='preparing';job.message='Checking price and destinations…';publish();
   let reviewed=snapshot;
   if(proposal){const result=await call(`/items/${item.id}`,{method:'PATCH',body:{...proposal,version:snapshot.version}});if(!current())return;controller.signal.throwIfAborted();if(!result.item||result.item.id!==item.id||result.item.workspace_id!==ownScope.workspaceId||!Number.isSafeInteger(result.item.version)||result.item.version<=snapshot.version)throw Error('The saved review could not be confirmed. Refresh the item.');reviewed=result.item;onReviewed(reviewed);}
   const preview=await call('/marketplaces/publication-preview',{method:'POST',body:{item_id:item.id,expected_version:reviewed.version}});
   if(!current())return;controller.signal.throwIfAborted();if(!preview.channels?.length||!preview.plan)throw Error('No publishing destination is selected.');
   job.phase='publishing';job.message='Publishing to '+preview.channels.map(c=>c.name).join(', ')+'…';publish();
   const result=await call('/marketplaces/publish',{method:'POST',body:{item_id:item.id,expected_version:reviewed.version,expected_plan:JSON.stringify(preview.plan)}});
   if(!current())return;if(result.status!=='published')throw Error('Publication has not been confirmed. Refresh the item before trying again.');
   const names=Array.isArray(result.destinations)?result.destinations.map(d=>d.name||d.id).filter(Boolean):[];
   job.phase='done';job.message=names.length?'Published to '+names.join(', ')+'.':'Publication confirmed.';
   if(result.skippedDestinations?.length)job.message+=' Not sent to '+result.skippedDestinations.map(d=>`${d.name||d.id} (${String(d.reason||'unavailable').replaceAll('_',' ')})`).join(', ')+'.';
   try{onPublished(item.id,result);}catch{job.message='Publication confirmed. Refresh the queue to update its display.';}publish();
  }catch(error){if(!current())return;if(controller.signal.aborted&&job.phase!=='publishing'){job.phase='cancelled';job.message='Publication cancelled.';}else{const sent=job.phase==='publishing';job.phase='error';job.message=(error.message||'Publication could not finish.')+(sent?' Refresh this item before trying again.':'');}publish();}
 }
 return Object.freeze({connect(value){disconnect();scope={...value};},disconnect,approve,isActive:id=>active(jobs.get(id)),cancel(id){const job=jobs.get(id);if(job&&['queued','preparing'].includes(job.phase))job.controller.abort();},dismiss(id){if(!active(jobs.get(id))){jobs.delete(id);publish();}},dispose(){disconnect();disposed=true;}});
}
