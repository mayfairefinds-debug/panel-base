import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHmac} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createDelivery,WEBHOOK_PATH,REISSUE_PATH,STATUS_PATH,LINK_SECONDS,verifyWebhook} from '../deployment/panel-base-delivery.mjs';
const schema=await readFile(new URL('../deployment/panel-base-delivery.sql',import.meta.url),'utf8');
const secret='fixture-webhook-secret-'.repeat(3),signing='fixture-download-signing-'.repeat(3),admin='fixture-admin-'.repeat(4);
const hash='a'.repeat(64),zip=new Uint8Array([80,75,3,4]);
const line={product_id:8424922153029,variant_id:46465256161349,quantity:1};
const paid={id:1001,email:'buyer@example.com',financial_status:'paid',line_items:[line],test:false};
function fixture(){
 const db=new DatabaseSync(':memory:');db.exec(schema);let time=1800000000,sendError=false,releaseHash=hash;const sent=[],reads=[];
 const ACCESS={prepare(sql){let args=[];return {bind(...values){args=values;return this;},async first(){return db.prepare(sql).get(...args)||null;},async run(){const result=db.prepare(sql).run(...args);return {success:true,meta:{changes:Number(result.changes)}};}};}};
 const env={ACCESS,SHOPIFY_WEBHOOK_SECRET:secret,DOWNLOAD_SIGNING_KEY:signing,DELIVERY_ADMIN_SECRET:admin,DELIVERY_ENABLED:'1',DELIVERY_EMAIL:{async send(message){if(sendError)throw Error('Email provider unavailable');sent.push(message);return {messageId:'fixture-message'};}},RELEASES:{async get(key){reads.push(key);return key==='latest.json'?{size:500,json:async()=>({product:'Panel Base',version:'0.7.0',contentHash:releaseHash,archives:[{kind:'starter',key:`releases/${releaseHash}/panel-base-starter.zip`,bytes:4,sha256:'b'.repeat(64)}]})}:{size:4,httpEtag:'"fixture"',body:new Response(zip).body};},async head(key){reads.push(key);return {size:4,httpEtag:'"fixture"'};}}};
 const worker=createDelivery({now:()=>time});
 const request=(path,options={})=>worker.fetch(new Request('https://panel-base.site'+path,options),env,{waitUntil(promise){promise.catch(()=>{});}});
 function webhook(body=paid,topic='orders/paid',options={}){
  const raw=JSON.stringify(body),signature=createHmac('sha256',secret).update(raw).digest('base64');
  return request(WEBHOOK_PATH,{method:'POST',headers:{'content-type':'application/json','x-shopify-shop-domain':'0jtvzy-41.myshopify.com','x-shopify-topic':topic,'x-shopify-hmac-sha256':signature,...options.headers},body:options.raw??raw});
 }
 const link=()=>sent.at(-1).text.match(/https:\/\/panel-base\.site\/downloads\/\S+/)[0];
 const download=url=>worker.fetch(new Request(url),env);
 const reissue=(body={orderId:'1001',email:'buyer@example.com'},authorization=`Bearer ${admin}`)=>request(REISSUE_PATH,{method:'POST',headers:{authorization},body:JSON.stringify(body)});
 return {db,env,sent,reads,request,webhook,download,reissue,link,setTime(value){time=value;},advance(seconds){time+=seconds;},failEmail(value){sendError=value;},latest(value){releaseHash=value;}};
}
test('verified paid starter emails only the Shopify buyer and enables their signed download',async()=>{
 const f=fixture(),result=await f.webhook();assert.equal(result.status,200);assert.equal(f.sent.length,1);assert.equal(f.sent[0].to,paid.email);
 const row=f.db.prepare('SELECT * FROM download_access').get();assert.equal(row.expires_at-row.granted_at,LINK_SECONDS);assert.equal(row.sent_at,row.granted_at);
 const response=await f.download(f.link());assert.equal(response.status,200);assert.deepEqual(new Uint8Array(await response.arrayBuffer()),zip);assert.equal(response.headers.get('referrer-policy'),'no-referrer');
 const stored=JSON.stringify(row);assert(!stored.includes(paid.email));assert(!stored.includes('token='));
 const unsigned=await f.request('/downloads/panel-base-starter.zip');assert.equal(unsigned.status,403);
});
test('missing, forged and altered signatures and wrong shops never grant access or send email',async()=>{
 const f=fixture();
 assert.equal((await f.webhook(paid,'orders/paid',{headers:{'x-shopify-hmac-sha256':''}})).status,401);
 assert.equal((await f.webhook(paid,'orders/paid',{raw:JSON.stringify({...paid,email:'attacker@example.com'})})).status,401);
 assert.equal((await f.webhook(paid,'orders/paid',{headers:{'x-shopify-shop-domain':'other.myshopify.com'}})).status,401);
 assert.equal(f.db.prepare('SELECT count(*) n FROM download_access').get().n,0);assert.equal(f.sent.length,0);
 const raw=new TextEncoder().encode('raw unicode: café');const signature=createHmac('sha256',secret).update(raw).digest('base64');assert(await verifyWebhook(raw,signature,secret));assert(!await verifyWebhook(new TextEncoder().encode('changed'),signature,secret));
});
test('unpaid, test, cancelled, wrong-product and wrong-variant orders do not create grants',async()=>{
 const f=fixture();for(const body of [{...paid,financial_status:'pending'},{...paid,test:true},{...paid,cancelled_at:'2026-11-22'},{...paid,line_items:[{...line,product_id:1}]},{...paid,line_items:[{...line,variant_id:1}]},{...paid,line_items:[{...line,quantity:0}]}])assert.equal((await f.webhook(body)).status,200);
 assert.equal(f.sent.length,0);assert.equal(f.db.prepare('SELECT count(*) n FROM download_access').get().n,0);
});
test('duplicate and concurrent payment events produce one access record and one accepted email',async()=>{
 const f=fixture(),results=await Promise.all([f.webhook(),f.webhook(),f.webhook()]);assert(results.some(r=>r.status===200));
 assert.equal((await f.webhook()).status,200);assert.equal(f.sent.length,1);assert.equal(f.db.prepare('SELECT count(*) n FROM download_access').get().n,1);
});
test('failed email returns a retryable response and the next signed delivery recovers without extending access',async()=>{
 const f=fixture();f.failEmail(true);assert.equal((await f.webhook()).status,503);const before=f.db.prepare('SELECT * FROM download_access').get();assert.equal(before.sent_at,null);assert.equal(before.lease_until,0);
 f.advance(60);f.failEmail(false);assert.equal((await f.webhook()).status,200);const after=f.db.prepare('SELECT * FROM download_access').get();assert.equal(after.expires_at,before.expires_at);assert.equal(after.nonce,before.nonce);assert.equal(f.sent.length,1);
});
test('refund revokes an existing link and an old paid-event replay cannot restore it',async()=>{
 const f=fixture();await f.webhook();const link=f.link();assert.equal((await f.download(link)).status,200);
 assert.equal((await f.webhook({order_id:1001,refund_line_items:[{line_item:line}]},'refunds/create')).status,200);
 assert.equal((await f.download(link)).status,403);assert.equal((await f.webhook()).status,200);assert.equal(f.sent.length,1);
});
test('refund or cancellation arriving before payment prevents later delivery; unrelated refunds store nothing',async()=>{
 for(const topic of ['refunds/create','orders/cancelled']){
  const f=fixture(),body=topic==='refunds/create'?{order_id:1001,refund_line_items:[{line_item:line}]}:{id:1001,line_items:[line]};
  await f.webhook(body,topic);await f.webhook();assert.equal(f.sent.length,0);assert.equal(f.db.prepare('SELECT revoked FROM download_access').get().revoked,1);
 }
 const f=fixture();await f.webhook({order_id:777,refund_line_items:[]},'refunds/create');assert.equal(f.db.prepare('SELECT count(*) n FROM download_access').get().n,0);
});
test('expired, tampered and duplicate-token URLs fail before private archive reads',async()=>{
 const f=fixture();await f.webhook();const url=f.link(),bad=new URL(url);bad.searchParams.set('token',bad.searchParams.get('token').slice(0,-3)+'xxx');f.reads.length=0;
 assert.equal((await f.download(bad.href)).status,403);const twice=new URL(url);twice.searchParams.append('token','extra');assert.equal((await f.download(twice.href)).status,403);
 f.advance(LINK_SECONDS);assert.equal((await f.download(url)).status,403);assert.equal(f.reads.length,0);
});
test('only an authorized operator can reissue an existing paid grant; reissue invalidates the old link',async()=>{
 const f=fixture();assert.equal((await f.reissue({},'Bearer invalid')).status,401);assert.equal((await f.reissue({orderId:'1001',email:paid.email})).status,403);
 await f.webhook();const old=f.link();f.advance(LINK_SECONDS+10);assert.equal((await f.reissue()).status,200);assert.equal((await f.download(f.link())).status,200);assert.equal((await f.download(old)).status,403);
 await f.webhook({order_id:1001,refund_line_items:[{line_item:line}]},'refunds/create');assert.equal((await f.reissue()).status,403);
});
test('buyer link follows the current verified R2 release while unconfigured delivery stays closed',async()=>{
 const f=fixture();await f.webhook();f.latest('c'.repeat(64));const response=await f.download(f.link());assert.equal(response.headers.get('x-panel-base-release'),'c'.repeat(64));
 f.env.DELIVERY_ENABLED='0';assert.equal((await f.download(f.link())).status,403);assert.equal((await f.webhook({...paid,id:1002})).status,503);
 delete f.env.SHOPIFY_WEBHOOK_SECRET;assert.equal((await f.webhook()).status,503);const status=await(await f.request(STATUS_PATH)).json();assert.equal(status.webhookConfigured,false);assert(!JSON.stringify(status).includes(signing));
});
test('oversized bodies and unexpected endpoints are rejected before grants or email',async()=>{
 const f=fixture();assert.equal((await f.webhook(paid,'orders/paid',{headers:{'content-length':'2000000'}})).status,413);
 assert.equal((await f.request(WEBHOOK_PATH)).status,405);assert.equal((await f.request('/downloads/latest.json')).status,404);assert.equal(f.sent.length,0);
});
test('an order update records a refund tombstone even when the refund itself omitted line items',async()=>{
 const f=fixture();await f.webhook({...paid,financial_status:'refunded'},'orders/updated');await f.webhook();assert.equal(f.sent.length,0);assert.equal(f.db.prepare('SELECT revoked FROM download_access').get().revoked,1);
});
test('slow email acceptance retains the lease and completes through the Worker lifetime without a second email',async()=>{
 const f=fixture();let finish,count=0;f.env.DELIVERY_EMAIL.send=async()=>{count++;return new Promise(resolve=>finish=resolve);};
 assert.equal((await f.webhook()).status,503);assert.equal((await f.webhook()).status,503);assert.equal(count,1);
 finish({messageId:'late-accepted'});await new Promise(resolve=>setTimeout(resolve,10));assert.equal((await f.webhook()).status,200);assert.equal(count,1);
});
