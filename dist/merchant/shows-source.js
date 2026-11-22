import {showPreferences} from './legacy/src/show-plan.mjs';
import {loadUnifiedInventory} from './legacy/src/unified-inventory.mjs';
import {localSchedule} from './legacy/src/local-schedule.mjs';

/** Account-scoped planning only; the original catalog loader uses Base's connector. */
export function createShowsSource({client,onChange=()=>{},saveDelay=600,isVisible=()=>true,sharedInventory=false,refreshInventory}){
 let session,controller,generation=0,disposed=false,timer,saving,pendingAttempt;
 let state={phase:'disconnected',config:null,version:null,items:[],inventoryLoading:false,warnings:[],dirty:false,saving:false,error:'',saved:false};
 function publish(patch){state={...state,...patch};onChange(state);}
 const call=(path,options={})=>client.call(path,{...session,signal:controller.signal,...options});
 function disconnect(){generation++;controller?.abort();clearTimeout(timer);session=null;saving=null;pendingAttempt=null;state={phase:'disconnected',config:null,version:null,items:[],inventoryLoading:false,warnings:[],dirty:false,saving:false,error:'',saved:false};onChange(state);}
 async function loadInventory(){
  if(sharedInventory){await refreshInventory?.();return;}
  if(!session||state.inventoryLoading)return;const actor=generation,scope={...session},signal=controller.signal;let pages=0;
  publish({inventoryLoading:true,warnings:[]});
  const api=(path,options={})=>{
   if(++pages>200)throw Error('Inventory page limit reached.');
   const request={...scope,...options,signal:options.signal?AbortSignal.any([signal,options.signal]):signal};
   if(path==='/shopify-inventory')return client.call('/connectors/shopify',{...request,body:{operation:'list',input:{after:options.body.after}}});
   return client.call(path,request);
  };
  try{const data=await loadUnifiedInventory(api,{fast:true});if(actor!==generation||disposed)return;
   const items=data.items.map(i=>i.status==='published'&&!i.storeLink?{...i,shopify_sync_warning:i.shopify_sync_warning||'Shopify stock and listing are unverified. Refresh the store connection.'}:i);
   publish({items,warnings:data.warnings,inventoryLoading:false});
  }catch(error){if(actor===generation&&!disposed)publish({inventoryLoading:false,warnings:[error.message]});}
 }
 async function save(){
  clearTimeout(timer);if(saving)return saving;if(!session||state.phase!=='ready'||!state.dirty)return;
  const actor=generation,scope={...session},signal=controller.signal;
  saving=Promise.resolve().then(async()=>{
   publish({saving:true,error:''});
   try{
    while(state.dirty&&actor===generation){
     if(!pendingAttempt)pendingAttempt={shows:structuredClone(state.config),version:state.version,requestId:crypto.randomUUID()};
     const attempt=pendingAttempt;
     const result=await client.call('/shows',{...scope,signal,method:'PUT',body:attempt});
     if(actor!==generation||disposed)return;
     if(!Number.isSafeInteger(result.version)||result.version<=attempt.version||JSON.stringify(showPreferences(result.shows))!==JSON.stringify(attempt.shows))throw Error('The server did not retain the complete show plan. Your draft is kept.');
     pendingAttempt=null;publish({version:result.version,dirty:JSON.stringify(state.config)!==JSON.stringify(attempt.shows),saved:true});
    }
   }catch(error){if(actor===generation&&!disposed)publish({error:error.message+' Your show draft is kept.',saved:false});}
   finally{if(actor===generation&&!disposed){saving=null;publish({saving:false});}}
  });return saving;
 }
 function edit(value){
  if(!session||state.phase!=='ready')return;
  const config=showPreferences(value);
  if(config.preparations.sessions.some(s=>localSchedule(s.date,s.time).status==='invalid'))throw Error('Use a valid local show date and time.');
  publish({config,dirty:true,saved:false});clearTimeout(timer);if(!state.error)timer=setTimeout(save,saveDelay);
 }
 async function reload(){
  if(!session||state.saving)return;const actor=generation;clearTimeout(timer);pendingAttempt=null;publish({phase:'loading',error:''});
  try{const data=await call('/shows');if(actor!==generation||disposed)return;if(!Number.isSafeInteger(data.version)||data.version<0)throw Error('Invalid show revision.');
   publish({phase:'ready',config:showPreferences(data.shows),version:data.version,dirty:false,saved:false});
  }catch(error){if(actor===generation&&!disposed)publish({phase:'error',error:error.message});}
 }
 function setInventory(next){if(!sharedInventory||!session)return;publish({items:next.items.map(i=>next.storeLoading&&(i.storeLink||i.status==='published')?{...i,shopify_sync_warning:'Shopify stock is refreshing. Wait for the current check.'}:i.status==='published'&&!i.storeLink?{...i,shopify_sync_warning:i.shopify_sync_warning||'Shopify listing and stock are unverified.'}:i),inventoryLoading:next.phase==='loading',warnings:[...(next.warnings||[]),...(next.nextOffset!=null||next.storeMore?['More inventory pages are available in Inventory. Load them before automatic grouping.']:[])]});}
 return Object.freeze({setInventory,get state(){return state;},async connect(scope){disconnect();session={...scope};controller=new AbortController();await Promise.allSettled([reload(),...(!sharedInventory&&isVisible()?[loadInventory()]:[])]);},edit,save,reload,refreshInventory:loadInventory,disconnect,dispose(){disconnect();disposed=true;}});
}
