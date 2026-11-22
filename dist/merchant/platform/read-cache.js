/** Memory-only, scope-bound read cache. Writes always reach the authorized service. */
export function createReadCache({client,now=Date.now,maxAge=30000,onChange=()=>{},onDenied=()=>{}}){
 let connected=false,actor='',user='',scopeController=new AbortController(),generation=0;const versions=new Map(),entries=new Map(),pending=new Map(),listeners=new Set();let revision=0;
 const allowed=path=>path==='/preferences'||/^\/(?:organizer\?|items(?:\?|\/[a-f0-9-]{36}$))/.test(path);
 function scope(options){return options.workspaceId||'';}
 function clear(){connected=false;generation++;scopeController.abort();scopeController=new AbortController();versions.clear();entries.clear();pending.clear();revision++;for(const fn of listeners)fn({type:'clear'});}
 function invalidate(test=()=>true){revision++;pending.clear();for(const key of entries.keys())if(test(key))entries.delete(key);for(const fn of listeners)fn({type:'invalidate'});}
 function mergeItem(item){if(!item?.id||item.workspace_id!==actor)return;versions.set(item.id,Math.max(versions.get(item.id)||0,Number(item.version)||0));for(const entry of entries.values()){const data=entry.value;if(data.item?.id===item.id&&Number(data.item.version||0)<=Number(item.version||0))data.item={...data.item,...structuredClone(item)};if(Array.isArray(data.items))data.items=data.items.map(old=>old.id===item.id&&Number(old.version||0)<=Number(item.version||0)?{...old,...structuredClone(item)}:old);}for(const fn of listeners)fn({type:'item',item:structuredClone(item)});}
 function validate(value,path){
  if(!/^\/(items|organizer|intake)(?:[/?]|$)/.test(path))return value;
  const rows=value?.item?[value.item]:Array.isArray(value?.items)?value.items:[];
  for(const item of rows){if(item.workspace_id!==actor||typeof item.id!=='string')throw Error('Inventory response failed workspace validation.');if(Number.isSafeInteger(item.version)){if(item.version>(versions.get(item.id)||0))entries.delete('/items/'+item.id);versions.set(item.id,Math.max(versions.get(item.id)||0,item.version));}}
  return value;
 }
 async function call(path,options={}){
  options.signal?.throwIfAborted();const incoming=scope(options);if(path!=='/workspaces'&&(!connected||incoming!==actor||options.userId&&user&&options.userId!==user))throw new DOMException('Cache scope changed','AbortError');
  const method=options.method||'GET';
  if(method!=='GET'||!allowed(path)){
   const own=generation,result=await client.call(path,options).catch(error=>{if(path==='/items/changes'&&[401,403].includes(error.status)){clear();onDenied();}throw error;});if(own!==generation)throw new DOMException('Cache scope changed','AbortError');
   validate(result,path);
   if(method!=='GET'&&path!=='/items/changes'&&!path.endsWith('/seo-preview')){
    if(result?.item)mergeItem(result.item);
    // Query membership and remote stock may change; preserve only acknowledged entity reads.
    if(/^\/(intake|items)/.test(path)){const itemPath=path.match(/^\/items\/[a-f0-9-]{36}/i)?.[0];invalidate(key=>(!path.includes('/photos')&&key.includes('?'))||itemPath&&key===itemPath);}
    if(path==='/marketplaces/publish'){const id=options.body?.item_id;invalidate(key=>key.startsWith('/organizer')||key.startsWith('/items?')||key==='/items/'+id);}
    if(path==='/preferences')invalidate(key=>key==='/preferences');
    if(path==='/connectors/shopify'&&['publish','stock','product','seo','variant','repair'].includes(options.body?.operation))invalidate(key=>key.startsWith('/organizer'));
   }return result;
  }
  const own=generation,stamp=revision,key=path,cached=entries.get(key);
  if(options.cache!=='reload'&&cached&&now()-cached.at<maxAge){onChange({type:'hit',path});return structuredClone(cached.value);}
  // Subscribers share transport, but cancelling one consumer never cancels another.
  let task=pending.get(key);
  if(!task){const {signal,...transport}=options;transport.signal=AbortSignal.any([scopeController.signal,AbortSignal.timeout(20000)]);task=Promise.resolve().then(()=>client.call(path,transport)).catch(error=>{if(own===generation&&[401,403].includes(error.status)){clear();onDenied();}throw error;}).then(value=>{if(own===generation&&stamp===revision)validate(value,path);if(own===generation&&stamp===revision)entries.set(key,{at:now(),value:structuredClone(value)});if(entries.size>200)entries.delete(entries.keys().next().value);return value;}).finally(()=>{if(pending.get(key)===task)pending.delete(key);});pending.set(key,task);}
  const value=await (options.signal?new Promise((resolve,reject)=>{const abort=()=>{options.signal.removeEventListener('abort',abort);reject(options.signal.reason||new DOMException('Cancelled','AbortError'));};options.signal.addEventListener('abort',abort,{once:true});task.then(value=>{options.signal.removeEventListener('abort',abort);resolve(value);},error=>{options.signal.removeEventListener('abort',abort);reject(error);});}):task);options.signal?.throwIfAborted();if(own!==generation)throw new DOMException('Cache scope changed','AbortError');if(stamp!==revision){if(options.revalidationRetry)throw Error('Inventory changed during refresh. Your current view is kept; refresh to check again.');return call(path,{...options,cache:'reload',revalidationRetry:true});}return structuredClone(value);
 }
 return Object.freeze({call,versionOf:id=>versions.get(id)||0,connect(value){clear();actor=scope(value);user=value.userId||'';connected=true;},clear(){clear();actor='';},invalidate,mergeItem,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},dispose(){clear();actor='';listeners.clear();}});
}
