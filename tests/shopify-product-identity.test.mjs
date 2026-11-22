import test from 'node:test';import assert from 'node:assert/strict';
import {existingShopifyProduct} from '../supabase/functions/_shared/shopify-product-identity.mjs';
const product={id:'product-a',status:'ACTIVE',variants:{nodes:[{id:'variant-a'}]}};
test('a saved Shopify identity resumes by ID even when its recovery tag is gone; tag search cannot cause a replacement',async()=>{
 let tags=0;const found=await existingShopifyProduct({mapping:{shopify_product_gid:product.id,shopify_variant_gid:'variant-a'},readById:async()=>product,readByTag:async()=>{tags++;return [];}});assert.equal(found.id,product.id);assert.equal(tags,0);
});
test('missing, archived and changed saved Shopify identities fail closed without a fallback tag lookup',async()=>{
 let tags=0;for(const remote of [null,{...product,id:'wrong'}, {...product,status:'ARCHIVED'},{...product,variants:{nodes:[]}}])await assert.rejects(existingShopifyProduct({mapping:{shopify_product_gid:product.id,shopify_variant_gid:'variant-a'},readById:async()=>remote,readByTag:async()=>{tags++;return [];}}));assert.equal(tags,0);
});
test('unmapped items recover exactly one tag identity and reject ambiguous results before creating anything',async()=>{
 const call=products=>existingShopifyProduct({readById:async()=>{throw Error('Unexpected ID lookup');},readByTag:async()=>products});assert.equal(await call([]),undefined);assert.equal((await call([product])).id,product.id);await assert.rejects(call([product,{...product,id:'product-b'}]),/Several Shopify products/);
});
