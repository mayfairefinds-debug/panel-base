import {BlobRecordRepository,encodeAttachments,decodeAttachments} from './blob-records.js';
import {validateAsset,validateAssetReference,assetBlobIds} from '../core/assets.js';
import {validateSprite} from '../core/sprites.js';
import {inspectRasterBlob} from './sprite-images.js';

const ASSET_BYTE_LIMIT=70*1024*1024;
const digest=async blob=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(v=>v.toString(16).padStart(2,'0')).join('');
/** Independent asset ownership on the same original record/blob transaction store. */
export class AssetRepository {
 #records;
 #saved=new Set();
 /** Notify same-page listeners (e.g. map tiles following latest art) after a new version is saved. Returns unsubscribe. */
 onSaved(fn){this.#saved.add(fn);return ()=>this.#saved.delete(fn);}
 constructor(options={}){this.#records=new BlobRecordRepository({...options,metadataKey:'asset',validate:validateAsset,attachmentIds:assetBlobIds});}
 async list(){return (await this.#records.list()).map(({record:a,revision})=>({id:a.id,name:a.name,revision,original:a.original,activeVersionId:a.activeVersionId,versions:a.versions.length,folder:a.folder??''}));}
 async load(id){const {record:asset,...rest}=await this.#records.load(id);return {asset,...rest};}
 async importOriginal(blob,{name=blob.name||'Artwork',provenance='',signal}={}){
  signal?.throwIfAborted();const inspected=await inspectRasterBlob(blob);signal?.throwIfAborted();
  const original={blobId:crypto.randomUUID(),mime:inspected.mime,bytes:blob.size,sha256:await digest(blob),sourceName:blob.name||name,provenance,width:inspected.width,height:inspected.height};
  const now=new Date().toISOString(),asset=validateAsset({format:'panelbase-asset',version:1,id:'asset-'+crypto.randomUUID(),name,createdAt:now,updatedAt:now,original,versions:[],activeVersionId:null}),assets=new Map([[original.blobId,blob]]);
  await this.#records.save(asset,assets,{signal});return {asset,revision:1,assets,document:inspected.document};
 }
 async createDocument(document,{signal}={}){
  const d=validateSprite(document),blob=new Blob([JSON.stringify(d)],{type:'application/json'}),now=new Date().toISOString(),asset=validateAsset({format:'panelbase-asset',version:1,id:'asset-'+crypto.randomUUID(),name:d.name,createdAt:now,updatedAt:now,original:{blobId:crypto.randomUUID(),mime:blob.type,bytes:blob.size,sha256:await digest(blob),sourceName:d.name+'.sprite.json',provenance:'User-created sprite document'},versions:[],activeVersionId:null}),assets=new Map([[asset.original.blobId,blob]]);
  await this.#records.save(asset,assets,{signal});return {reference:{assetId:asset.id,versionId:null},asset};
 }
 async document(reference){
  const ref=validateAssetReference(reference),loaded=await this.load(ref.assetId),{asset,assets}=loaded;
  if(ref.versionId!==null){const v=asset.versions.find(v=>v.id===ref.versionId);if(!v)throw Error('Referenced asset version unavailable');return {document:validateSprite(JSON.parse(await assets.get(v.blobId).text())),reference:ref,loaded};}
  const blob=assets.get(asset.original.blobId);
  if(asset.original.mime==='application/json')return {document:validateSprite(JSON.parse(await blob.text())),reference:ref,loaded};
  const image=await inspectRasterBlob(blob);if(!image.document)throw Error('Original retained; pixel editing supports images up to 256 × 256 without resizing');image.document.name=asset.name;return {document:image.document,reference:ref,loaded};
 }
 async saveDocument(document,{reference,expectedRevision,signal}={}){
  const ref=validateAssetReference(reference),d=validateSprite(document),loaded=await this.load(ref.assetId);signal?.throwIfAborted();
  // Metadata-only changes (rename, folder) bump the revision but are not a content conflict.
  if(loaded.asset.activeVersionId!==ref.versionId||(expectedRevision!==undefined&&loaded.revision<expectedRevision))throw Object.assign(Error('Asset has a newer saved version; draft retained. Open the saved version or save a separate copy.'),{name:'ConflictError'});
  const documentBlob=new Blob([JSON.stringify(d)],{type:'application/json'}),sha256=await digest(documentBlob),blobId=crypto.randomUUID(),versionId=crypto.randomUUID(),now=new Date().toISOString(),asset=validateAsset({...loaded.asset,updatedAt:now,activeVersionId:versionId,versions:[...loaded.asset.versions,{id:versionId,parentId:ref.versionId,blobId,kind:'sprite',sha256,createdAt:now}]});
  loaded.assets.set(blobId,documentBlob);if([...loaded.assets.values()].reduce((n,b)=>n+b.size,0)>ASSET_BYTE_LIMIT)throw Error('Asset exceeds the complete-backup byte bound');await this.#records.save(asset,loaded.assets,{expectedRevision:loaded.revision,signal});const result={reference:{assetId:asset.id,versionId},asset,storageRevision:loaded.revision+1};for(const fn of this.#saved)try{fn(result.reference);}catch(e){console.error(e);}return result;
 }
 async setFolder(id,folder,{expectedRevision,signal}={}){const {asset,assets}=await this.load(id);const next={...asset,updatedAt:new Date().toISOString()};const clean=String(folder??'').trim().replace(/\/+/g,'/').replace(/^\/|\/$/g,'');if(clean)next.folder=clean;else delete next.folder;return this.#records.save(validateAsset(next),assets,{expectedRevision,signal});}
 async rename(id,name,{expectedRevision,signal}={}){const {asset,assets}=await this.load(id);return this.#records.save(validateAsset({...asset,name,updatedAt:new Date().toISOString()}),assets,{expectedRevision,signal});}
 async backup(ids){
  const records=[];let bytes=0;for(const id of new Set(ids)){const {asset,assets}=await this.load(id);bytes+=[...assets.values()].reduce((n,b)=>n+b.size,0);if(bytes>ASSET_BYTE_LIMIT)throw Error('Complete asset backup exceeds its byte bound');records.push({asset,attachments:await encodeAttachments(assets)});}
  const text=JSON.stringify({format:'panelbase-asset-backup',version:1,records});if(text.length>100e6)throw Error('Asset backup exceeds 100 MB');return text;
 }
 async importBackup(text,{signal}={}){
  if(typeof text!=='string'||text.length>100e6)throw Error('Asset backup exceeds 100 MB');const input=JSON.parse(text);
  if(input.format!=='panelbase-asset-backup'||input.version!==1||!Array.isArray(input.records)||input.records.length>1000)throw Error('Invalid asset backup');
  const staged=[],ids=new Set();let bytes=0;
  for(const v of input.records){const asset=validateAsset(v.asset),assets=decodeAttachments(v.attachments);bytes+=[...assets.values()].reduce((n,b)=>n+b.size,0);if(bytes>ASSET_BYTE_LIMIT)throw Error('Complete asset backup exceeds its byte bound');if(ids.has(asset.id))throw Error('Duplicate asset identity in backup');ids.add(asset.id);const owned=new Set(assetBlobIds(asset));if([...assets.keys()].some(id=>!owned.has(id)))throw Error('Backup contains unreferenced asset bytes');for(const id of owned)if(!assets.has(id))throw Error('Backup is missing asset bytes');if(assets.get(asset.original.blobId).size!==asset.original.bytes||await digest(assets.get(asset.original.blobId))!==asset.original.sha256)throw Error('Original asset hash mismatch');for(const version of asset.versions){const blob=assets.get(version.blobId);if(await digest(blob)!==version.sha256)throw Error('Derived asset hash mismatch');validateSprite(JSON.parse(await blob.text()));}staged.push({asset,assets});}
  // Validate the complete bundle first. Each record retains the existing atomic CAS transaction.
  const existing=new Set((await this.list()).map(a=>a.id));if(staged.some(v=>existing.has(v.asset.id)))throw Error('Asset ID already exists; no asset replaced');
  await this.#records.saveMany(staged.map(({asset,assets})=>({value:asset,assets,expectedRevision:0})),{signal});return staged.map(v=>v.asset.id);
 }
 dispose(){return this.#records.dispose();}
}
