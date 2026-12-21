import test from 'node:test';
import assert from 'node:assert/strict';
import {createShopifyStorefront} from '../dist/platform/shopify-storefront.js';
import {STOREFRONT_CONFIG} from '../dist/storefront-config.js';
const productId='gid://shopify/Product/1',variantId='gid://shopify/ProductVariant/2';
const reply=data=>new Response(JSON.stringify({data}),{headers:{'Content-Type':'application/json'}});
const cart=()=>({cartCreate:{cart:{checkoutUrl:'https://fixture.myshopify.com/checkouts/example',totalQuantity:1,lines:{nodes:[{quantity:1,merchandise:{id:variantId}}]}},userErrors:[],warnings:[]}});
function client(fetcher,extra={}){return createShopifyStorefront({shop:'fixture.myshopify.com',fetcher,...extra});}

test('public storefront reads omit credentials and preserve explicit catalog paging and product identity',async()=>{
 const calls=[];const api=client(async(url,options)=>{calls.push({url,options,body:JSON.parse(options.body)});return reply(calls.length===1?{product:null}:{products:{nodes:[],pageInfo:{hasNextPage:false,endCursor:null}}});});
 assert.equal(await api.product(productId),null);
 assert.deepEqual(await api.catalog({first:3,after:'page-cursor'}),{nodes:[],pageInfo:{hasNextPage:false,endCursor:null}});
 assert.equal(calls[0].url,'https://fixture.myshopify.com/api/2026-10/graphql.json');
 assert.equal(calls[0].options.credentials,'omit');assert.equal(calls[0].options.referrerPolicy,'no-referrer');
 assert.deepEqual(calls[0].options.headers,{'Content-Type':'application/json'});
 assert.deepEqual(calls[0].body.variables,{id:productId});assert.deepEqual(calls[1].body.variables,{first:3,after:'page-cursor'});
 await assert.rejects(api.catalog({first:21}),TypeError);await assert.rejects(api.product('1'),TypeError);
});
test('checkout creates exactly one explicit variant and returns only an approved provider URL',async()=>{
 let variables;const api=client(async(url,options)=>{variables=JSON.parse(options.body).variables;return reply(cart());});
 assert.equal(await api.checkout(variantId),'https://fixture.myshopify.com/checkouts/example');
 assert.deepEqual(variables,{input:{lines:[{merchandiseId:variantId,quantity:1}]}});
});
test('collection paging never falls back to the full resale catalog',async()=>{
 let variables;const api=client(async(url,options)=>{variables=JSON.parse(options.body).variables;assert.match(JSON.parse(options.body).query,/collection\(handle:/);return reply({collection:null});});
 assert.deepEqual(await api.catalog({collectionHandle:'mayfaire-fire'}),{nodes:[],pageInfo:{hasNextPage:false,endCursor:null}});
 assert.deepEqual(variables,{handle:'mayfaire-fire',first:12,after:null});
 await assert.rejects(api.catalog({collectionHandle:'../all'}),TypeError);
});
test('multi-item checkout verifies every distinct quantity-one line and refuses a partial or altered provider cart',async()=>{
 const second='gid://shopify/ProductVariant/3';let variables;
 const data=cart();data.cartCreate.cart.totalQuantity=2;data.cartCreate.cart.lines.nodes.push({quantity:1,merchandise:{id:second}});
 const api=client(async(url,options)=>{variables=JSON.parse(options.body).variables;return reply(data);});
 assert.equal(await api.checkout([variantId,second]),'https://fixture.myshopify.com/checkouts/example');
 assert.deepEqual(variables.input.lines,[{merchandiseId:variantId,quantity:1},{merchandiseId:second,quantity:1}]);
 data.cartCreate.cart.lines.nodes[1].merchandise.id=variantId;await assert.rejects(api.checkout([variantId,second]),{code:'cart'});
 await assert.rejects(api.checkout([variantId,variantId]),TypeError);await assert.rejects(api.checkout([]),TypeError);
});
test('cart warnings, partial lines, errors and unapproved redirect targets never become checkout links',async()=>{
 for(const mutate of [
  d=>d.cartCreate.userErrors.push({message:'fixture refusal'}),
  d=>d.cartCreate.warnings.push({code:'MERCHANDISE_NOT_ENOUGH_STOCK'}),
  d=>d.cartCreate.cart.totalQuantity=0,
  d=>d.cartCreate.cart.lines.nodes[0].merchandise.id='gid://shopify/ProductVariant/3',
  d=>d.cartCreate.cart.lines.nodes.push(d.cartCreate.cart.lines.nodes[0]),
  d=>d.cartCreate.cart.checkoutUrl='https://attacker.example/checkouts/example',
  d=>d.cartCreate.cart.checkoutUrl='http://fixture.myshopify.com/checkouts/example',
  d=>d.cartCreate.cart.checkoutUrl='https://fixture.myshopify.com.example/checkouts/example',
  d=>d.cartCreate.cart.checkoutUrl='https://fixture.myshopify.com/products/example',
  d=>d.cartCreate.cart.checkoutUrl='https://user:pass@fixture.myshopify.com/checkouts/example',
 ]){
  const data=cart();mutate(data);await assert.rejects(client(async()=>reply(data)).checkout(variantId),{name:'StorefrontError'});
 }
});
test('provider errors and timeouts have bounded safe errors, while cancellation prevents stale completion',async()=>{
 await assert.rejects(client(async()=>reply({product:{id:'gid://shopify/Product/99',variants:{nodes:[]}}})).product(productId),{code:'provider'});
 for(const response of [new Response('failure',{status:500}),new Response('{"errors":[{"message":"private provider details"}]}'),new Response('invalid json')]){
  await assert.rejects(client(async()=>response).product(productId),error=>error.name==='StorefrontError'&&!error.message.includes('private provider details'));
 }
 const controller=new AbortController();controller.abort();let called=false;
 await assert.rejects(client(async()=>{called=true;return reply({product:null});}).product(productId,{signal:controller.signal}),{name:'AbortError'});assert.equal(called,false);
 let release;const pending=client(async()=>{await new Promise(resolve=>release=resolve);return reply({product:null});});
 const abort=new AbortController(),job=pending.product(productId,{signal:abort.signal});abort.abort();release();await assert.rejects(job,{name:'AbortError'});
 const timed=client(async(url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true})),{timeoutMs:10});
 // Keep Node alive while its unreferenced AbortSignal timeout expires.
 const keepAlive=setTimeout(()=>{},1000);try{await assert.rejects(timed.product(productId),{code:'timeout'});}finally{clearTimeout(keepAlive);}
});
test('configuration accepts explicit store checkout hosts and rejects malformed ownership targets',async()=>{
 assert.throws(()=>createShopifyStorefront({shop:'https://fixture.myshopify.com'}),TypeError);
 assert.throws(()=>createShopifyStorefront({shop:'fixture.myshopify.com',checkoutHosts:['attacker.example/path']}),TypeError);
 const data=cart();data.cartCreate.cart.checkoutUrl='https://shop.example/checkouts/example';
 assert.equal(await client(async()=>reply(data),{checkoutHosts:['shop.example']}).checkout(variantId),'https://shop.example/checkouts/example');
});
test('Panel Base checkout accepts the store custom domain and rejects lookalike hosts',async()=>{
 const data=cart();
 const api=createShopifyStorefront({...STOREFRONT_CONFIG,fetcher:async()=>reply(data)});
 data.cartCreate.cart.checkoutUrl='https://mayfairefinds.store/checkouts/example';
 assert.equal(await api.checkout(variantId),data.cartCreate.cart.checkoutUrl);
 data.cartCreate.cart.checkoutUrl='https://mayfairefinds.store.attacker.example/checkouts/example';
 await assert.rejects(api.checkout(variantId),{name:'StorefrontError'});
});
