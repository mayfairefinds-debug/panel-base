/** Shared transaction primitive extracted from NotebookRepository.
 * Existing DB/store names and compound-key column names remain unchanged.
 * `bookId` is the historical private key column; API ownership is any record ID.
 */
export class BlobRecordRepository {
 #database;#key;#validate;#ids;
 constructor({name='base-notes-v1',indexedDB=globalThis.indexedDB,metadataKey,validate,attachmentIds}){
  if(!['book','asset'].includes(metadataKey)||typeof validate!=='function'||typeof attachmentIds!=='function')throw Error('Explicit blob record contract required');
  this.#key=metadataKey;this.#validate=validate;this.#ids=attachmentIds;
  this.#database=new Promise((resolve,reject)=>{
   if(!indexedDB){reject(Error('Local blob storage is unavailable'));return;}
   const request=indexedDB.open(name,1);
   request.onupgradeneeded=()=>{const db=request.result;db.createObjectStore('books',{keyPath:'id'});db.createObjectStore('assets',{keyPath:['bookId','assetId']});};
   request.onsuccess=()=>{request.result.onversionchange=()=>request.result.close();resolve(request.result);};
   request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('Local blob storage upgrade is blocked by another tab'));
  });this.#database.catch(()=>{});
 }
 async list(){const db=await this.#database;return new Promise((resolve,reject)=>{const r=db.transaction('books').objectStore('books').getAll();r.onsuccess=()=>{try{resolve(r.result.filter(v=>Object.hasOwn(v,this.#key)).map(v=>({record:this.#validate(v[this.#key]),revision:v.revision})));}catch(e){reject(e);}};r.onerror=()=>reject(r.error);});}
 async load(id){
  const db=await this.#database;
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(['books','assets']),read=tx.objectStore('books').get(id),assets=new Map();let envelope,record,failure;
   read.onsuccess=()=>{try{
    envelope=read.result;if(!envelope||!Object.hasOwn(envelope,this.#key))throw Error('Owned blob record not found');record=this.#validate(envelope[this.#key]);
    for(const assetId of new Set(this.#ids(record))){const r=tx.objectStore('assets').get([id,assetId]);r.onsuccess=()=>{if(r.result)assets.set(assetId,r.result.blob);};}
   }catch(e){failure=e;tx.abort();}};
   tx.oncomplete=()=>{try{for(const assetId of this.#ids(record))if(!(assets.get(assetId) instanceof Blob))throw Error('An original attachment is missing; this record was not loaded');resolve({record,revision:envelope.revision,assets});}catch(e){reject(e);}};
   tx.onerror=()=>reject(failure||tx.error);tx.onabort=()=>reject(failure||tx.error||Error('Blob record read aborted'));
  });
 }
 async save(value,assets,{expectedRevision=0,signal}={}){return (await this.saveMany([{value,assets,expectedRevision}],{signal}))[0];}
 async saveMany(items,{signal}={}){
  if(!Array.isArray(items)||items.length>1000)throw Error('Invalid record transaction');
  const ids=new Set(),staged=items.map(({value,assets,expectedRevision=0})=>{
   const snapshot=this.#validate(value),attachments=new Map(assets);
   if(ids.has(snapshot.id)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('Unique owners and known revisions required');ids.add(snapshot.id);
   for(const id of this.#ids(snapshot))if(!(attachments.get(id) instanceof Blob))throw Error('Original attachment must be present before saving');
   for(const [id,blob] of attachments)if(typeof id!=='string'||!id||!(blob instanceof Blob))throw Error('Invalid attachment identity or bytes');
   return {snapshot,attachments,expectedRevision};
  });
  signal?.throwIfAborted();const db=await this.#database;signal?.throwIfAborted();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(['books','assets'],'readwrite'),store=tx.objectStore('books');let failure;
   const abort=()=>{failure=signal.reason;try{tx.abort();}catch{}};signal?.addEventListener('abort',abort,{once:true});const cleanup=()=>signal?.removeEventListener('abort',abort);
   for(const {snapshot,attachments,expectedRevision} of staged){const read=store.get(snapshot.id);
    read.onsuccess=()=>{
     if(read.result&&!Object.hasOwn(read.result,this.#key)||(read.result?.revision||0)!==expectedRevision){failure=Error('Another tab saved this record. Export your current copy before reopening it; no data was overwritten.');failure.name='ConflictError';tx.abort();return;}
     if(signal?.aborted){abort();return;}
     store.put({id:snapshot.id,[this.#key]:snapshot,revision:expectedRevision+1});
     for(const [assetId,blob] of attachments)tx.objectStore('assets').put({bookId:snapshot.id,assetId,blob});
    };
   }
   tx.oncomplete=()=>{cleanup();resolve(staged.map(v=>v.expectedRevision+1));};tx.onerror=()=>{cleanup();reject(failure||tx.error);};tx.onabort=()=>{cleanup();reject(failure||tx.error||Error('Blob record save aborted'));};
  });
 }
 async dispose(){(await this.#database).close();}
}
export async function encodeAttachments(assets){
 const attachments=[];
 for(const [id,blob] of assets){const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));attachments.push({id,type:blob.type,base64:btoa(binary)});}
 return attachments;
}
export function decodeAttachments(items){
 if(!Array.isArray(items))throw Error('Invalid backup attachments');const assets=new Map();
 for(const item of items){if(typeof item?.id!=='string'||!item.id||assets.has(item.id)||typeof item.base64!=='string'||typeof item.type!=='string')throw Error('Invalid backup attachment');assets.set(item.id,new Blob([Uint8Array.from(atob(item.base64),c=>c.charCodeAt(0))],{type:item.type}));}
 return assets;
}
