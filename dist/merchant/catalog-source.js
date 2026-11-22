import { unifyInventory } from './legacy/src/unified-inventory.mjs';

/** Independently paged private records and live Shopify catalog. No catalog persistence. */
export function createCatalogSource({client,onChange=()=>{},now=Date.now}) {
  let session,controller,generation=0,disposed=false,local=[],store=[],localMore=false,storeMore=false,cursor=null,currency='USD',seen=new Set(),storeComplete=false,loading=false,refreshPending=false,storeWrites=0;
  let localWarning='',storeWarning='',pendingStore=false,extraPages=false,lastLocal=0,lastStore=0;
  let state={phase:'disconnected',items:[],nextOffset:null,warnings:[],storeLoading:false};
  function publish(phase='ready',warnings=[localWarning,storeWarning].filter(Boolean)) {
    state=Object.freeze({phase,items:unifyInventory(local,store,currency,{allowSkuMatch:storeComplete}),nextOffset:localMore?local.length:null,extraPages,storeMore,storeLoading:loading&&pendingStore,warnings});onChange(state);
  }
  const call=(path,options={})=>client.call(path,{...session,signal:controller.signal,...options});
  async function load(kind='refresh',force=false) {
    if(!session||disposed)return;if(loading){if(kind==='refresh')refreshPending=true;return;}loading=true;
    const actor=generation,append=kind==='local'||kind==='store',storeRevision=storeWrites;
    if(!append){if(kind!=='local-refresh'){storeComplete=false;seen=new Set();}extraPages=false;}else extraPages=true;pendingStore=kind==='refresh'||kind==='store'||kind==='store-refresh';
    publish('loading');
    const jobs=[];
    if(kind!=='store-refresh'&&kind!=='store')jobs.push(call(`/organizer?offset=${append?local.length:0}`,{cache:force?'reload':'default'}).then(data=>{
      if(actor!==generation)return;
      if(!Array.isArray(data.items)||data.items.length>50||data.items.some(i=>i.workspace_id!==session.workspaceId))throw Error('Saved inventory failed validation.');
      if(data.hasMore&&!data.items.length)throw Error('Inventory paging did not advance.');
      const previous=new Map(local.map(i=>[i.id,i]));const fresh=data.items.map(i=>Number.isSafeInteger(i.version)&&Number.isSafeInteger(previous.get(i.id)?.version)&&previous.get(i.id).version>i.version?previous.get(i.id):i);local=[...new Map([...(append?local:[]),...fresh].map(i=>[i.id,i])).values()];localMore=!!data.hasMore;lastLocal=now();localWarning='';publish('loading');
    }).catch(()=>{if(actor===generation)localWarning='Saved inventory could not refresh. Refresh to retry.';}));
    if(pendingStore)jobs.push(call('/connectors/shopify',{method:'POST',body:{operation:'list',input:{after:append?cursor:null}}}).then(data=>{
      if(actor!==generation)return;
      if(storeRevision!==storeWrites){refreshPending=true;pendingStore=false;return;}if(!Array.isArray(data.items)||data.items.length>20||!data.shop?.currencyCode)throw Error('Shopify returned invalid inventory.');
      const next=data.pageInfo?.endCursor;if(data.pageInfo?.hasNextPage&&(!next||seen.has(next)))throw Error('Shopify paging did not advance.');
      if(next)seen.add(next);cursor=next;storeMore=!!data.pageInfo?.hasNextPage;storeComplete=!storeMore;currency=data.shop.currencyCode;
      store=[...new Map([...(append?store:[]),...data.items].map(i=>[i.id,i])).values()];storeWarning='';lastStore=now();pendingStore=false;publish('loading');
    }).catch(()=>{if(actor!==generation)return;store=[];pendingStore=false;storeMore=false;storeComplete=false;storeWarning='Shopify is unavailable. Saved items are shown; stored prices and stock may be out of date. Refresh to reconnect.';}));
    await Promise.allSettled(jobs);if(actor!==generation||disposed)return;loading=false;pendingStore=false;publish('ready');if(refreshPending){refreshPending=false;return load();}
  }
  return Object.freeze({get state(){return state;},connect(value){generation++;controller?.abort();session={...value};local=[];store=[];localMore=storeMore=extraPages=false;cursor=null;seen=new Set();storeComplete=false;loading=refreshPending=pendingStore=false;localWarning=storeWarning='';controller=new AbortController();publish('ready');return load();},
    refresh:()=>load('refresh',true),refreshLocal:()=>load('local-refresh',true),refreshStore:()=>load('store-refresh'),revalidate(){if(!extraPages&&now()-lastStore>=30000)return load('store-refresh');},more:()=>load('local'),moreStore:()=>load('store'),
    replaceStore(variant,storeCurrency){storeWrites++;if(loading)refreshPending=true;store=store.map(old=>old.id===variant.id?variant:old);if(storeCurrency)currency=storeCurrency;publish(loading?'loading':'ready',state.warnings);},
    remove(id){local=local.filter(item=>item.id!==id);publish(loading?'loading':'ready');},
    replace(item){if(local.some(old=>old.id===item.id&&Number(old.version)>Number(item.version)))return;if(loading)refreshPending=true;local=local.map(old=>old.id===item.id?{...old,...item}:old);publish(loading?'loading':'ready',state.warnings);},
    disconnect(){generation++;controller?.abort();session=null;local=[];store=[];loading=refreshPending=pendingStore=false;localMore=storeMore=extraPages=false;localWarning=storeWarning='';publish('disconnected');},
    dispose(){this.disconnect();disposed=true;},
  });
}
