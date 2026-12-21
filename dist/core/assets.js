const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
export function validateAssetReference(ref){
 if(!ref||!id(ref.assetId)||!(ref.versionId===null||id(ref.versionId)))throw Error('Invalid stable asset reference');return {assetId:ref.assetId,versionId:ref.versionId};
}
export function validateAsset(value){
 const a=structuredClone(value),o=a?.original;
 if(!a||a.format!=='panelbase-asset'||a.version!==1||!date(a.createdAt)||!date(a.updatedAt)||!id(a.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>200||!o||!id(o.blobId)||!['image/png','image/jpeg','image/webp','application/json'].includes(o.mime)||!Number.isSafeInteger(o.bytes)||o.bytes<1||o.bytes>16*1024*1024||!/^[a-f0-9]{64}$/.test(o.sha256)||typeof o.sourceName!=='string'||o.sourceName.length>1000||typeof o.provenance!=='string'||o.provenance.length>2000||!Array.isArray(a.versions)||a.versions.length>128)throw Error('Invalid asset record');
 if(o.mime.startsWith('image/')&&(!Number.isInteger(o.width)||!Number.isInteger(o.height)||o.width<1||o.height<1||o.width>4096||o.height>4096))throw Error('Invalid original artwork dimensions');
 const ids=new Set(),blobs=new Set([o.blobId]);
 for(const v of a.versions){if(!id(v.id)||ids.has(v.id)||!id(v.blobId)||blobs.has(v.blobId)||v.parentId!==null&&!ids.has(v.parentId)||v.kind!=='sprite'||!date(v.createdAt)||!/^[a-f0-9]{64}$/.test(v.sha256))throw Error('Invalid derived asset lineage');ids.add(v.id);blobs.add(v.blobId);}
 if(a.activeVersionId!==null&&!ids.has(a.activeVersionId))throw Error('Missing derived asset version');
 if(a.folder!==undefined&&(typeof a.folder!=='string'||a.folder.length>120||/[\u0000-\u001f]/.test(a.folder)))throw Error('Invalid asset folder');return a;
}
export const assetBlobIds=a=>[a.original.blobId,...a.versions.map(v=>v.blobId)];
