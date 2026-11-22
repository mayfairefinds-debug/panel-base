import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {productSEO,validateSEO} from '../dist/core/product-seo.js';
import {publicListing} from '../supabase/functions/_shared/listing-evidence.mjs';
import {validateEdit} from '../supabase/functions/shopify-inventory/validation.mjs';
import {createApp} from '../server/merchant/router.mjs';
import {createShopifyConnector} from '../server/merchant/shopify-connector.mjs';
import {prepareProductSEO} from '../scripts/prepare-product-seo.mjs';

test('product metadata is a bounded plain-text excerpt of the final evidence-filtered listing',()=>{
 const item={listing_title:'Certified 14k gold and jade ring',description:'GIA certified jade. Oval green center and pierced sides.',inspection_results:{condition_notes:'PRIVATE: tray B',pricing_details:{}},condition:'Good'};
 const listing=publicListing(item),seo=productSEO(listing);assert(!/certified|GIA|jade|14k/i.test(seo.title+' '+seo.description));assert(!JSON.stringify(seo).includes('PRIVATE'));assert.match(seo.title,/ring/);
 const next=productSEO({title:'A & B',description:'<p>Dark &amp; light beads.</p><script>not listing text</script>'});assert.equal(next.description,'Dark & light beads.');assert.equal(next.title,'A & B');
 const long=productSEO({title:'Word '.repeat(50),description:'Another word '.repeat(80)});assert(long.title.length<=70&&long.description.length<=160);assert.equal(productSEO({title:'Changed',description:'Updated details.'}).description,'Updated details.');
 assert.deepEqual(validateSEO({title:' Actual title ',description:' A factual summary. '}),{title:'Actual title',description:'A factual summary.'});assert.throws(()=>validateSEO({title:'x'.repeat(71),description:'text'}));
});

test('SEO is its own version-checked Shopify edit and normal product edits leave overrides untouched',()=>{
 const current={updatedAt:'v1',product:{updatedAt:'p1',description:'Existing body',seo:{title:'Custom',description:'Custom summary'}}},versions={productUpdatedAt:'p1',variantUpdatedAt:'v1'};
 assert.deepEqual(validateEdit('seo',{...versions,seoTitle:'A product',seoDescription:'A summary.'},current),{seo:{title:'A product',description:'A summary.'}});
 assert.throws(()=>validateEdit('seo',{...versions,productUpdatedAt:'old',seoTitle:'A',seoDescription:'B'},current),e=>e.status===409);
 const ordinary=validateEdit('product',{...versions,title:'Actual product',description:'Changed body',vendor:'Shop',productType:'Pins'},current);assert(!Object.hasOwn(ordinary,'seo'));assert.equal(current.product.seo.title,'Custom');
});

test('private SEO preview uses unsaved reviewed text with Auth, membership and exact version, without writes',async()=>{
 const W='b5200000-0000-0000-0000-000000000001',U='a5200000-0000-0000-0000-000000000001',I='c5200000-0000-0000-0000-000000000001';let member=true;
 const item={id:I,workspace_id:W,version:4,status:'ready_for_review',title:'Old pin',listing_title:'Old pin',description:'An old description.',approved_price_minor:1500,suggested_price_minor:1500,intake_cost_minor:100,quantity:1,inspection_results:{condition_notes:'PRIVATE tray'},condition:'Good'},calls=[];
 const app=createApp({config:{url:'https://fixture.supabase.co',key:'sb_publishable_fixture'},fetchImpl:async(url,options)=>{calls.push({path:new URL(url).pathname,method:options.method});const p=new URL(url).pathname;return new Response(JSON.stringify(p==='/auth/v1/user'?{id:U}:p==='/rest/v1/workspace_members'?(member?[{workspace_id:W,role:'owner'}]:[]):p==='/rest/v1/inventory_items'?[item]:[]));}});
 app.listen(0,'127.0.0.1');await once(app,'listening');const url=`http://127.0.0.1:${app.address().port}/api/merchant/items/${I}/seo-preview`,headers={Authorization:'Bearer fixture','X-Workspace-ID':W,'X-Mayfaire':'1','Content-Type':'application/json'},body={version:4,review:{title:'New dark pin',description:'A dark pin with an oval center.'}};
 try{
  assert.equal((await fetch(url,{method:'POST',headers:{'X-Mayfaire':'1'},body:'{}'})).status,401);
  const response=await fetch(url,{method:'POST',headers,body:JSON.stringify(body)});assert.equal(response.status,200);const data=await response.json();assert.equal(data.readOnly,true);assert.equal(data.seo.title,'New dark pin');assert.equal(data.seo.description,'A dark pin with an oval center.');assert(!JSON.stringify(data).includes('PRIVATE'));assert.equal(item.description,'An old description.');
  assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({...body,version:3})})).status,409);
  member=false;assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify(body)})).status,403);assert(calls.every(c=>c.method==='GET'));assert(calls.every(c=>!c.path.startsWith('/functions/')));
 }finally{await new Promise(r=>app.close(r));}
});

test('SEO connector binds its own workspace and disallows extra product/price fields',async()=>{
 const calls=[],connector=createShopifyConnector({authorize:async()=>true}),scope={workspaceId:'b5200000-0000-0000-0000-000000000001',request:async(path,options)=>{calls.push(options.body);return{saved:true};}},input={variantId:'gid://shopify/ProductVariant/1',productUpdatedAt:'p1',variantUpdatedAt:'v1',seoTitle:'Actual',seoDescription:'Summary.'};
 await connector.invoke(scope,'seo',input);assert.equal(calls[0].action,'seo');assert.equal(calls[0].workspace_id,scope.workspaceId);assert(!Object.hasOwn(calls[0],'price'));await assert.rejects(connector.invoke(scope,'seo',{...input,price:'1'}),{code:'INVALID_INPUT'});assert.equal(calls.length,1);
});

test('provider preparation preserves every unrelated support file and the existing authentication setting',async()=>{
 const original=await readFile(new URL('../supabase/functions/create-shopify-draft/index.ts',import.meta.url),'utf8'),before=original.replace("import {productSEO} from '../_shared/product-seo.mjs';\n",'').replace('alt: title','alt: String(photo.original_filename ?? title)').replace('          seo: productSEO({...listing,descriptionSuffix:listingDisclaimer}),\n','').replace('import {publicListing,listingDisclaimer}', 'import {publicListing}'),core=await readFile(new URL('../dist/core/product-seo.js',import.meta.url),'utf8');
 const snapshot={slug:'create-shopify-draft',version:17,verify_jwt:false,files:[{name:'functions/create-shopify-draft/index.ts',content:before},{name:'functions/_shared/auth.ts',content:'original authorization'},{name:'functions/_shared/stock.ts',content:'original stock guard'}]};
 const prepared=prepareProductSEO(snapshot,core);assert.equal(prepared.deployment.verify_jwt,false);assert.equal(prepared.review.preserved,2);assert.equal(prepared.deployment.files.find(f=>f.name.endsWith('/auth.ts')).content,'original authorization');assert.equal(prepared.deployment.files.find(f=>f.name.endsWith('/product-seo.mjs')).content,core);assert.equal(snapshot.files[0].content,before);
 assert.throws(()=>prepareProductSEO({...snapshot,files:prepared.deployment.files},core),/already exists/);
});
