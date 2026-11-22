import archiveWorker,{DOWNLOAD_PATH} from './panel-base-download.mjs';

export const WEBHOOK_PATH='/api/panel-base/delivery/shopify';
export const REISSUE_PATH='/api/panel-base/delivery/reissue';
export const STATUS_PATH='/api/panel-base/delivery/status';
export const LINK_SECONDS=7*24*60*60;
const SHOPS=new Set(['0jtvzy-41.myshopify.com','mayfairefinds.myshopify.com']);
const PRODUCT='8424922153029',VARIANT='46465256161349';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer'};
const answer=(text,status=200)=>new Response(text,{status,headers});
const enc=new TextEncoder();
const id=value=>(typeof value==='string'||Number.isSafeInteger(value))&&/^[1-9]\d{0,23}$/.test(String(value))?String(value):null;
const email=value=>typeof value==='string'&&value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)?value:null;
const secret=value=>typeof value==='string'&&value.length>=32;
const matches=line=>String(line?.product_id)===PRODUCT&&String(line?.variant_id)===VARIANT;
const key=(value,usages)=>crypto.subtle.importKey('raw',enc.encode(value),{name:'HMAC',hash:'SHA-256'},false,usages);
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
function decode(text){if(!/^[A-Za-z0-9_-]+$/.test(text))throw Error('Invalid encoding');return Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));}
export async function signLink(row,signingKey){
 const payload=encode(enc.encode(JSON.stringify({o:row.order_id,e:row.expires_at,n:row.nonce})));
 const signature=await crypto.subtle.sign('HMAC',await key(signingKey,['sign']),enc.encode(payload));
 return `${payload}.${encode(new Uint8Array(signature))}`;
}
export async function verifyLink(token,signingKey,now){
 try{
  if(typeof token!=='string'||token.length>1024)return null;
  const [payload,signature,extra]=token.split('.');if(extra!==undefined)return null;
  if(!await crypto.subtle.verify('HMAC',await key(signingKey,['verify']),decode(signature),enc.encode(payload)))return null;
  const claims=JSON.parse(new TextDecoder().decode(decode(payload)));
  if(!id(claims.o)||!Number.isSafeInteger(claims.e)||claims.e<=now||typeof claims.n!=='string'||!/^[-a-f0-9]{36}$/.test(claims.n))return null;
  return claims;
 }catch{return null;}
}
export async function verifyWebhook(bytes,signature,signingKey){
 try{
  if(!secret(signingKey)||typeof signature!=='string'||!/^[-+/A-Za-z0-9]{43}=$/.test(signature))return false;
  const received=Uint8Array.from(atob(signature),c=>c.charCodeAt(0));
  return await crypto.subtle.verify('HMAC',await key(signingKey,['verify']),received,bytes);
 }catch{return false;}
}
async function limitedBody(request,limit){
 if(Number(request.headers.get('content-length'))>limit)throw Object.assign(Error('Request too large'),{status:413});
 const reader=request.body?.getReader();if(!reader)return new Uint8Array();
 const chunks=[];let length=0;
 while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit){await reader.cancel();throw Object.assign(Error('Request too large'),{status:413});}chunks.push(value);}
 const body=new Uint8Array(length);let at=0;for(const chunk of chunks){body.set(chunk,at);at+=chunk.length;}return body;
}
const getAccess=(env,orderId)=>env.ACCESS.prepare('SELECT * FROM download_access WHERE order_id=?').bind(orderId).first();
async function grant(env,orderId,now){
 await env.ACCESS.prepare('INSERT INTO download_access(order_id,nonce,expires_at,granted_at) VALUES(?,?,?,?) ON CONFLICT(order_id) DO NOTHING').bind(orderId,crypto.randomUUID(),now+LINK_SECONDS,now).run();
 return getAccess(env,orderId);
}
async function revoke(env,orderId,now){
 await env.ACCESS.prepare("INSERT INTO download_access(order_id,revoked,nonce,expires_at,granted_at) VALUES(?,1,?,?,?) ON CONFLICT(order_id) DO UPDATE SET revoked=1,lease_until=0,lease_owner=''").bind(orderId,crypto.randomUUID(),now,now).run();
}
function ready(env){return env.DELIVERY_ENABLED==='1'&&secret(env.SHOPIFY_WEBHOOK_SECRET)&&secret(env.DOWNLOAD_SIGNING_KEY)&&env.ACCESS&&env.RELEASES&&env.DELIVERY_EMAIL;}
async function mail(env,row,recipient,now,ctx){
 if(row.revoked)return answer('Access revoked.');
 if(row.sent_at!==null)return answer('Delivery already accepted.');
 if(row.expires_at<=now)return answer('Link expired. Contact the seller for a replacement.',409);
 const lease=crypto.randomUUID();
 const claim=await env.ACCESS.prepare('UPDATE download_access SET lease_until=?,lease_owner=? WHERE order_id=? AND revoked=0 AND sent_at IS NULL AND lease_until<=?').bind(now+30,lease,row.order_id,now).run();
 if(claim.meta.changes!==1)return answer('Delivery in progress; retry shortly.',503);
 let timer;
 const task=(async()=>{try{
  const current=await getAccess(env,row.order_id);if(current.revoked||current.lease_owner!==lease)return answer('Access revoked.');
  const token=await signLink(current,env.DOWNLOAD_SIGNING_KEY),url=`https://panel-base.site${DOWNLOAD_PATH}?token=${token}`;
  const text=`Thank you for purchasing Panel Base.\n\nDownload your editable starter ZIP:\n${url}\n\nThis personal download link expires in seven days. Keep it private. Reply to request a replacement if needed. Refunded purchases lose download access.\n\nExtract the ZIP and read README.md to get started.`;
  const result=await env.DELIVERY_EMAIL.send({from:{email:'downloads@panel-base.site',name:'Panel Base'},to:recipient,replyTo:'mayfairefinds@gmail.com',subject:'Your Panel Base download',text,html:`<p>Thank you for purchasing Panel Base.</p><p><a href="${url}">Download your Panel Base starter ZIP</a></p><p>This personal link expires in seven days. Keep it private. Reply if you need a replacement.</p><p>Extract the ZIP and read README.md to get started.</p>`});
  if(!result?.messageId)throw Error('Email acceptance not confirmed');
  await env.ACCESS.prepare("UPDATE download_access SET sent_at=?,lease_until=0,lease_owner='' WHERE order_id=? AND lease_owner=? AND revoked=0").bind(now,row.order_id,lease).run();
  return answer('Delivery accepted.');
 }finally{
  await env.ACCESS.prepare("UPDATE download_access SET lease_until=0,lease_owner='' WHERE order_id=? AND lease_owner=?").bind(row.order_id,lease).run();
 }})();
 ctx?.waitUntil(task.catch(()=>{}));
 try{return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Email response timed out')),2800);})]);}finally{clearTimeout(timer);}
}
export function createDelivery({now=()=>Math.floor(Date.now()/1000)}={}){
 return {
  async fetch(request,env,ctx){
   const url=new URL(request.url),time=now();
   if(url.hostname!=='panel-base.site')return answer('Not found',404);
   try{
    if(url.pathname===STATUS_PATH&&request.method==='GET')return Response.json({enabled:env.DELIVERY_ENABLED==='1',webhookConfigured:secret(env.SHOPIFY_WEBHOOK_SECRET),downloadSigningConfigured:secret(env.DOWNLOAD_SIGNING_KEY),databaseConfigured:!!env.ACCESS,emailBindingConfigured:!!env.DELIVERY_EMAIL},{headers});
    if(url.pathname===DOWNLOAD_PATH){
     if(!['GET','HEAD'].includes(request.method))return answer('Use GET or HEAD.',405);
     if(!secret(env.DOWNLOAD_SIGNING_KEY)||!env.ACCESS||env.DELIVERY_ENABLED!=='1')return answer('A verified purchase download link is required.',403);
     const tokens=url.searchParams.getAll('token');if(tokens.length!==1)return answer('A verified purchase download link is required.',403);
     const claims=await verifyLink(tokens[0],env.DOWNLOAD_SIGNING_KEY,time);if(!claims)return answer('Download link invalid or expired. Contact the seller for a replacement.',403);
     const row=await getAccess(env,claims.o);
     if(!row||row.revoked||row.nonce!==claims.n||row.expires_at!==claims.e)return answer('Download access unavailable. Contact the seller.',403);
     const result=await archiveWorker.fetch(request,env);result.headers.set('Referrer-Policy','no-referrer');return result;
    }
    if(url.pathname===WEBHOOK_PATH){
     if(request.method!=='POST')return answer('Use POST.',405);
     if(!secret(env.SHOPIFY_WEBHOOK_SECRET))return answer('Delivery configuration incomplete.',503);
     if(!SHOPS.has(request.headers.get('x-shopify-shop-domain')))return answer('Invalid Shopify delivery.',401);
     const bytes=await limitedBody(request,1048576);
     if(!await verifyWebhook(bytes,request.headers.get('x-shopify-hmac-sha256'),env.SHOPIFY_WEBHOOK_SECRET))return answer('Invalid Shopify delivery.',401);
     let body;try{body=JSON.parse(new TextDecoder().decode(bytes));}catch{return answer('Invalid event JSON.',400);}
     if(!body||typeof body!=='object'||Array.isArray(body))return answer('Invalid event JSON.',400);
     if(body.test===true||request.headers.get('x-shopify-test')==='true')return answer('Test events do not grant production downloads.');
     const topic=request.headers.get('x-shopify-topic');
     if(['orders/cancelled','orders/updated','refunds/create'].includes(topic)){
      if(topic==='orders/updated'&&!body.cancelled_at&&!['refunded','partially_refunded','voided'].includes(body.financial_status))return answer('No access revocation needed.');
      if(!env.ACCESS)return answer('Delivery configuration incomplete.',503);
      const orderId=id(topic==='refunds/create'?body.order_id:body.id);if(!orderId)return answer('Invalid order identity.',400);
      const related=(topic==='refunds/create'?body.refund_line_items?.map(item=>item.line_item):body.line_items)?.some(matches);
      if(related||await getAccess(env,orderId))await revoke(env,orderId,time);
      return answer('Revocation processed.');
     }
     if(topic!=='orders/paid')return answer('Unsupported event.',400);
     if(body.financial_status!=='paid'||body.cancelled_at||!Array.isArray(body.line_items)||!body.line_items.some(line=>matches(line)&&Number.isSafeInteger(line.quantity)&&line.quantity>0))return answer('No eligible paid starter.');
     if(!ready(env))return answer('Delivery configuration incomplete.',503);
     const orderId=id(body.id),recipient=email(body.email)||email(body.contact_email);if(!orderId||!recipient)return answer('Order delivery details missing.',422);
     return await mail(env,await grant(env,orderId,time),recipient,time,ctx);
    }
    if(url.pathname===REISSUE_PATH){
     if(request.method!=='POST')return answer('Use POST.',405);
     const authorization=request.headers.get('authorization')||'';
     if(!secret(env.DELIVERY_ADMIN_SECRET)||!authorization.startsWith('Bearer '))return answer('Operator authorization required.',401);
     // Verify an HMAC of a fixed context instead of comparing secret strings.
     const proof=await crypto.subtle.sign('HMAC',await key(authorization.slice(7),['sign']),enc.encode('panel-base-reissue'));
     if(!await crypto.subtle.verify('HMAC',await key(env.DELIVERY_ADMIN_SECRET,['verify']),proof,enc.encode('panel-base-reissue')))return answer('Operator authorization required.',401);
     if(!ready(env))return answer('Delivery configuration incomplete.',503);
     let body;try{body=JSON.parse(new TextDecoder().decode(await limitedBody(request,4096)));}catch{return answer('Invalid request.',400);}
     const orderId=id(body.orderId),recipient=email(body.email);if(!orderId||!recipient)return answer('Order and verified buyer email required.',400);
     const row=await getAccess(env,orderId);if(!row||row.revoked)return answer('No active paid download for this order.',403);
     const changed=await env.ACCESS.prepare("UPDATE download_access SET nonce=?,expires_at=?,sent_at=NULL WHERE order_id=? AND revoked=0 AND lease_until<=?").bind(crypto.randomUUID(),time+LINK_SECONDS,orderId,time).run();
     if(changed.meta.changes!==1)return answer('Delivery in progress; retry shortly.',503);
     return await mail(env,await getAccess(env,orderId),recipient,time,ctx);
    }
    return answer('Not found',404);
   }catch(error){return answer(error.status===413?'Request too large.':'Delivery temporarily unavailable. Please retry.',error.status===413?413:503);}
  },
 };
}
export default createDelivery();
