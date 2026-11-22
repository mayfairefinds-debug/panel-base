import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createUniqueCart} from '../dist/mayfaire-fire/cart.js';
import {createMayfaireServer,isMayfaireAsset} from '../apps/mayfaire-fire/serve.mjs';
import {createBaseServer} from '../apps/panel-base/serve.mjs';
import {prepareMayfaire} from '../scripts/prepare-mayfaire-fire.mjs';
const piece=(id,variantId=id)=>({product:{id:`gid://shopify/Product/${id}`,title:`Piece ${id}`},variant:{id:`gid://shopify/ProductVariant/${variantId}`,availableForSale:true,requiresShipping:true,price:{amount:'24.00',currencyCode:'USD'}}});
test('unique carts hold different pieces once each, reject duplicate product options and preserve copied prices',()=>{
 const cart=createUniqueCart(),a=piece(1),b=piece(2);assert(cart.add(a.product,a.variant));assert(cart.add(b.product,b.variant));
 assert.equal(cart.size,2);assert.equal(cart.add(a.product,{...a.variant,id:'gid://shopify/ProductVariant/99'}),false);assert.equal(cart.size,2);
 const snapshot=cart.snapshot();snapshot[0].price.amount='0.00';assert.equal(cart.snapshot()[0].price.amount,'24.00');
 assert(cart.remove(a.product.id));assert.equal(cart.size,1);cart.clear();assert.equal(cart.size,0);
 assert.equal(createUniqueCart().size,0,'a new page owns an empty cart');
});
test('unique carts reject unavailable/digital pieces, malformed prices, mixed currencies and excessive lines',()=>{
 const cart=createUniqueCart({limit:1}),a=piece(1),b=piece(2);
 assert.throws(()=>cart.add(a.product,{...a.variant,availableForSale:false}),/not available/);
 assert.throws(()=>cart.add(a.product,{...a.variant,requiresShipping:false}),/not available/);
 assert.throws(()=>cart.add(a.product,{...a.variant,price:{amount:'NaN',currencyCode:'USD'}}),/price/);
 cart.add(a.product,a.variant);assert.throws(()=>cart.add(b.product,b.variant),/up to 1/);
 const mixed=createUniqueCart();mixed.add(a.product,a.variant);assert.throws(()=>mixed.add(b.product,{...b.variant,price:{amount:'4',currencyCode:'EUR'}}),/currency/);
});
test('Mayfaire deployment is a deterministic public package with a separate target and original story',async()=>{
 const outputRoot=await mkdtemp(join(tmpdir(),'mayfaire-release-'));
 try{
  const first=await prepareMayfaire({outputRoot}),second=await prepareMayfaire({outputRoot});
  assert.equal(first.release.contentHash,second.release.contentHash);assert.equal(first.config.hostname,'mayfairefire.store');
  assert.equal(first.config.workerName,'mayfaire-fire-site');assert(first.files['/index.html']);assert(first.files['/mayfaire-fire/story.js']);assert(first.files['/_mayfaire-release.json']);assert(!first.files['/_base-release.json']);
  for(const path of Object.keys(first.files))assert(!/merchant|supabase|\.local|\.env|server\//.test(path),path);
  assert(!first.files['/app.js']);assert(!first.files['/library.html']);
  assert.equal(Buffer.from(first.files['/components/workspace.js'].base64,'base64').toString(),await readFile(new URL('../dist/components/workspace.js',import.meta.url),'utf8'));
  assert(first.metadata.observability.traces.enabled);assert.match(Buffer.from(first.files['/mayfaire-fire/story.js'].base64,'base64').toString(),/beeswax, lanolin, jojoba oil/);
 }finally{await rm(outputRoot,{recursive:true,force:true});}
});
test('Mayfaire has an isolated public entry and shares kit bytes without serving owner tools or private files',async()=>{
 const server=createMayfaireServer();server.listen(0,'127.0.0.1');await once(server,'listening');const origin=`http://127.0.0.1:${server.address().port}`;
 try{
  const response=await fetch(origin+'/');assert.equal(response.status,200);assert((await response.text()).includes('MayFaire Fire — From the Earth'));
  for(const path of ['/merchant.html','/merchant/config.js','/merchant/workspace.js','/index.js','/app.js','/purchase.js','/library.html','/.env','/server/merchant/router.mjs','/api/merchant/items','/api/local-recognition'])assert.equal((await fetch(origin+path)).status,404,path);
  const module=await fetch(origin+'/components/workspace.js');assert.equal(await module.text(),await readFile(new URL('../dist/components/workspace.js',import.meta.url),'utf8'));
  assert.equal((await fetch(origin+'/mayfaire-fire/shop.js')).status,200);assert(!isMayfaireAsset('/mayfaire-fire/../../server/config.js'));
 }finally{await new Promise(resolve=>server.close(resolve));}
 const base=createBaseServer();base.listen(0,'127.0.0.1');await once(base,'listening');
 try{assert.equal((await fetch(`http://127.0.0.1:${base.address().port}/mayfaire-fire.html`)).status,404);}finally{await new Promise(resolve=>base.close(resolve));}
});
