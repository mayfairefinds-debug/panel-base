/** AES-GCM envelope. Keys remain in Edge secrets; the database holds ciphertext only. */
const encoder=new TextEncoder(),decoder=new TextDecoder();
const bytes=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const base64=value=>btoa(String.fromCharCode(...new Uint8Array(value)));
function context(version,{workspaceId,provider,externalId}){
 if(!workspaceId||!provider||!externalId)throw new Error('Credential context required');
 return encoder.encode(JSON.stringify(['merchant-connection',version,workspaceId,provider,externalId]));
}
async function key(keys,version){
 const raw=bytes(keys[version]||'');if(raw.length!==32)throw new Error('Connector encryption is not configured');
 return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}
export async function sealCredential(value,scope,keys,version='1'){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(version,scope)},await key(keys,version),encoder.encode(JSON.stringify(value)));
 return {version,iv:base64(iv),ciphertext:base64(ciphertext)};
}
export async function openCredential(envelope,scope,keys){
 if(!envelope||typeof envelope.version!=='string'||typeof envelope.iv!=='string'||typeof envelope.ciphertext!=='string')throw new Error('Invalid encrypted credential');
 const iv=bytes(envelope.iv);if(iv.length!==12)throw new Error('Invalid encrypted credential');
 return JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:context(envelope.version,scope)},await key(keys,envelope.version),bytes(envelope.ciphertext))));
}
export function shopDomain(value){
 const shop=String(value||'').trim().toLowerCase();
 if(!/^[a-z0-9][a-z0-9-]{0,62}\.myshopify\.com$/.test(shop))throw new Error('Enter the exact store.myshopify.com domain without a URL or path');
 return shop;
}
export function verifiedSessionId(req){
 // Only call after Auth.getUser has verified this same bearer token.
 try{const token=req.headers.get('authorization').match(/^Bearer\s+([^\s]+)$/i)[1],payload=token.split('.')[1];
 const claims=JSON.parse(decoder.decode(bytes(payload.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(payload.length/4)*4,'='))));
 if(!/^[0-9a-f-]{36}$/i.test(claims.session_id))throw Error();return claims.session_id;
 }catch{throw new Response('Sign in again.',{status:401});}
}
