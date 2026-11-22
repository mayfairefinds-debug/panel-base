import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {canonicalShop,verifyOAuthCallback,verifyShopifyWebhook,exchangeShopifyToken,purchaseState,purchaseName,confirmationURL,readLimitedBody} from '../supabase/functions/_shared/shopify-app.mjs';
import {shopifyOAuth} from '../server/merchant/shopify-oauth.mjs';
const secret='fixture-platform-secret',now=1763300000000;
function signed(values){const p=new URLSearchParams(values);const text=[...p.entries()].sort(([a],[b])=>a.localeCompare(b,'en')).map(([k,v])=>`${k}=${v}`).join('&');p.set('hmac',createHmac('sha256',secret).update(text).digest('hex'));return p;}
test('Shopify callback signatures bind state, shop and timestamp; duplicate and stale values fail',async()=>{
 const p=signed({shop:'fixture.myshopify.com',state:'fixture-state',timestamp:String(now/1000),code:'fixture-code'});
 assert.equal(await verifyOAuthCallback(p,secret,now),'fixture.myshopify.com');
 p.set('shop','other.myshopify.com');await assert.rejects(verifyOAuthCallback(p,secret,now));
 const dup=signed({shop:'fixture.myshopify.com',timestamp:String(now/1000)});dup.append('shop','fixture.myshopify.com');await assert.rejects(verifyOAuthCallback(dup,secret,now));
 await assert.rejects(verifyOAuthCallback(signed({shop:'fixture.myshopify.com',timestamp:'1'}),secret,now));
 for(const v of ['https://fixture.myshopify.com','fixture.myshopify.com.evil.invalid','localhost','fixture.myshopify.com/path'])assert.throws(()=>canonicalShop(v));
});
test('provider delivery checks the exact original bytes, not reserialized JSON',async()=>{
 const raw=Buffer.from('{ "status": "ACTIVE" }'),headers=new Headers({'x-shopify-hmac-sha256':createHmac('sha256',secret).update(raw).digest('base64')});
 assert.equal(await verifyShopifyWebhook(raw,headers,secret),true);
 assert.equal(await verifyShopifyWebhook(Buffer.from('{"status":"ACTIVE"}'),headers,secret),false);
 assert.equal(await verifyShopifyWebhook(raw,new Headers(),secret),false);
});
test('OAuth requests expiring tokens and bounds token lifetime without exposing provider errors',async()=>{
 let sent;const credential=await exchangeShopifyToken({shop:'fixture.myshopify.com',clientId:'fixture-app',clientSecret:secret,code:'fixture-code',now,
 fetch:async(url,opts)=>{sent={url,opts};return Response.json({access_token:'fixture-access',refresh_token:'fixture-refresh',expires_in:3600,refresh_token_expires_in:7776000});}});
 assert.equal(JSON.parse(sent.opts.body).expiring,1);assert.equal(sent.opts.redirect,'error');assert.equal(credential.expiresAt,now+3600000);
 await assert.rejects(exchangeShopifyToken({shop:'fixture.myshopify.com',fetch:async()=>Response.json({access_token:'unbounded'})}));
});
test('payment confirmation requires matching pack, exact price, currency and non-test charge',()=>{
 const p={id:'fixture',tokens:10,price_minor:500};const node={id:'gid://shopify/AppPurchaseOneTime/960',name:purchaseName(p),status:'ACTIVE',test:false,price:{amount:'5.00',currencyCode:'USD'}};
 assert.equal(purchaseState(node,p),'active');
 for(const changed of [{test:true},{price:{amount:'4.99',currencyCode:'USD'}},{name:'other'},{status:'UNKNOWN'}])assert.throws(()=>purchaseState({...node,...changed},p));
 assert.equal(purchaseState({...node,test:true},p,{allowTest:true}),'active');
 assert.throws(()=>confirmationURL('https://fixture.myshopify.com.evil.invalid/approve','fixture.myshopify.com'));
});
test('OAuth handoff is browser/tenant bound, single-use and rechecks permission before saving',async()=>{
 const saved=[],headers={};let authorized=true;
 const oauth=shopifyOAuth({clientId:'fixture-app',clientSecret:secret,now:()=>now,authorize:async()=>{if(!authorized)throw Error('revoked');},save:async(s,body)=>saved.push({s,body}),fetch:async()=>Response.json({access_token:'fixture-access',refresh_token:'fixture-refresh',expires_in:3600,refresh_token_expires_in:7776000})});
 const origin='https://merchant.example',session={userId:'fixture-user',workspaceId:'fixture-business',accessToken:'fixture-bearer'},res={setHeader:(k,v)=>headers[k]=v,writeHead:(s,h)=>{headers.status=s;Object.assign(headers,h);},end(){}};
 const start=await oauth.start({session,domain:'fixture.myshopify.com',version:2,origin,res});
 assert.equal(start.authorizationUrl.includes('fixture-bearer'),false);assert.match(headers['Set-Cookie'],/HttpOnly; SameSite=Lax/);
 const cookie=headers['Set-Cookie'].split(';')[0],state=new URL(start.authorizationUrl).searchParams.get('state');
 const url=new URL(origin+'/api/merchant/connections/shopify/callback');url.search=signed({shop:'fixture.myshopify.com',state,timestamp:String(now/1000),code:'fixture-code'}).toString();
 await assert.rejects(oauth.callback({headers:{cookie:'wrong'}},res,{url,origin}));assert.equal(saved.length,0);
 const raced=await Promise.allSettled([oauth.callback({headers:{cookie}},res,{url,origin}),oauth.callback({headers:{cookie}},res,{url,origin})]);assert.equal(raced.filter(r=>r.status==='fulfilled').length,1);assert.equal(saved.length,1);assert.equal(saved[0].s.workspaceId,'fixture-business');assert.equal(saved[0].body.expected_version,2);
 assert.equal(headers.status,303);await assert.rejects(oauth.callback({headers:{cookie}},res,{url,origin}));
 const retry=await oauth.start({session,domain:'fixture.myshopify.com',version:2,origin,res});const otherState=new URL(retry.authorizationUrl).searchParams.get('state'),otherCookie=headers['Set-Cookie'].split(';')[0];url.search=signed({shop:'fixture.myshopify.com',state:otherState,timestamp:String(now/1000),code:'fixture-code'}).toString();authorized=false;
 await assert.rejects(oauth.callback({headers:{cookie:otherCookie}},res,{url,origin}));assert.equal(saved.length,1);
});

test('provider bodies are bounded before signature parsing, including streamed bodies',async()=>{
 const small=new Request('https://fixture.invalid',{method:'POST',body:'fixture'});assert.equal(new TextDecoder().decode(await readLimitedBody(small,10)),'fixture');
 const large=new Request('https://fixture.invalid',{method:'POST',body:'too-long'});await assert.rejects(readLimitedBody(large,3),e=>e.status===413);
 const declared=new Request('https://fixture.invalid',{method:'POST',body:'x',headers:{'Content-Length':'100'}});await assert.rejects(readLimitedBody(declared,10),e=>e.status===413);
});
