/** Non-exportable origin-local key. Contains no session token or inventory data. */
export function createBrowserProof({database=()=>indexedDB,crypto=globalThis.crypto,name='merchant-browser-proof-v1'}={}){
 let pending;
 async function keys(){if(pending)return pending;pending=(async()=>{
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
  const db=await new Promise((resolve,reject)=>{const request=database().open(name,1);request.onupgradeneeded=()=>request.result.createObjectStore('keys');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('Browser key storage is unavailable.'));request.onblocked=()=>reject(Error('Close other app tabs and retry sign-in.'));});
  try{return await new Promise((resolve,reject)=>{const tx=db.transaction('keys','readwrite'),store=tx.objectStore('keys'),read=store.get('browser');let value;read.onsuccess=()=>{value=read.result||pair;if(!read.result)store.put(pair,'browser');};tx.oncomplete=()=>resolve(value);tx.onerror=tx.onabort=()=>reject(Error('Browser key storage is unavailable.'));});}finally{db.close();}
 })().catch(error=>{pending=null;throw error;});return pending;}
 return Object.freeze({async publicKey(){return crypto.subtle.exportKey('jwk',(await keys()).publicKey);},async sign(challenge,origin,action){
  const parsed=JSON.parse(challenge.payload);if(parsed.length!==4||parsed[0]!=='merchant-browser-proof-v1'||parsed[1]!==origin||parsed[2]!==action||parsed[3]!==challenge.id)throw Error('Invalid browser challenge.');
  const bytes=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},(await keys()).privateKey,new TextEncoder().encode(challenge.payload)));let raw='';for(const byte of bytes)raw+=String.fromCharCode(byte);return {id:challenge.id,signature:btoa(raw).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')};
 }});
}
