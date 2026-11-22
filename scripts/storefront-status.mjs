// Read-only public connectivity probe: no cart, purchase, credential or publication.
import {createShopifyStorefront} from '../dist/platform/shopify-storefront.js';
import {STOREFRONT_CONFIG as config} from '../dist/storefront-config.js';
const storefront=createShopifyStorefront(config);
const collectionHandle=process.argv.includes('--mayfaire')?'mayfaire-fire':null;
const results=await Promise.allSettled([storefront.product(config.productId),storefront.catalog({first:1,collectionHandle})]);
const [product,catalog]=results;
console.log(JSON.stringify({
 shop:config.shop,apiVersion:config.apiVersion,collectionHandle,
 product:product.status==='fulfilled'?{reachable:true,published:product.value!==null,variantAvailable:product.value?.variants.nodes.some(v=>v.id===config.variantId&&v.availableForSale)??false}:{reachable:false,message:product.reason.message},
 catalog:catalog.status==='fulfilled'?{reachable:true,returned:catalog.value.nodes.length,hasMore:catalog.value.pageInfo.hasNextPage}:{reachable:false,message:catalog.reason.message},
 deliveryReady:config.deliveryReady,
},null,2));
if(results.some(r=>r.status==='rejected'))process.exitCode=1;
