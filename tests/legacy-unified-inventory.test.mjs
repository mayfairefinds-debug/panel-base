import test from 'node:test';
import assert from 'node:assert/strict';
import {unifyInventory,loadUnifiedInventory} from '../dist/merchant/legacy/src/unified-inventory.mjs';
const variant=(id,sku,price='45.00')=>({id,title:'Default Title',sku,price,inventoryQuantity:1,product:{id:'product-'+id,title:'Store title',status:'ACTIVE'}});
test('fast loading exposes saved items before store and photo requests finish',async()=>{
 let finishStore,finishPhotos;const updates=[],paths=[];
 const api=path=>{paths.push(path);if(path.includes('photos=1'))return new Promise(resolve=>{finishPhotos=resolve;});if(path.startsWith('/organizer'))return Promise.resolve({items:[{id:'local',title:'Saved title',inventory_photos:[{id:'photo'}]}],hasMore:false});return new Promise(resolve=>{finishStore=resolve;});};
 const pending=loadUnifiedInventory(api,{fast:true,onProgress:value=>updates.push(value)});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(updates[0].items[0].id,'local');assert.ok(paths.includes('/organizer?offset=0&fast=1'));
 finishPhotos({items:[{id:'local',title:'Stale title',main_image_url:'photo-url'}]});
 finishStore({items:[],pageInfo:{hasNextPage:false}});
 const result=await pending;assert.equal(result.items[0].title,'Saved title');assert.equal(result.items[0].main_image_url,'photo-url');
});
test('one linked item appears once, with store price/stock and private intake details preserved',()=>{
 const local={id:'local',shopify_variant_gid:'v1',title:'Old title',approved_price_minor:4000,intake_cost_minor:200,inspection_results:{size:'7'}};
 const rows=unifyInventory([local],[variant('v1','SKU')]);assert.equal(rows.length,1);assert.equal(rows[0].approved_price_minor,4500);assert.equal(rows[0].intake_cost_minor,200);assert.equal(rows[0].inspection_results.size,'7');assert.equal(local.approved_price_minor,4000);
});
test('Shopify-created items join the same list and unknown costs remain unknown',()=>{
 const rows=unifyInventory([],[variant('v1','SKU')]);assert.equal(rows.length,1);assert.equal(rows[0].storeOnly,true);assert.equal(rows[0].intake_cost_minor,null);assert.equal(rows[0].id,'shopify:v1');
});
test('unique reference matches do not silently repair a broken saved mapping',()=>{
 const rows=unifyInventory([{id:'local',shopify_variant_gid:'old',sku:'SKU'}],[variant('new','SKU')]);assert.equal(rows.length,1);assert.equal(rows[0].storeMatch,'sku');assert.match(rows[0].shopify_sync_warning,/needs repair/);
});
test('ambiguous SKUs are not collapsed and archived store products stay out',()=>{
 const rows=unifyInventory([{id:'local',sku:'DUP'}],[variant('v1','DUP'),variant('v2','DUP'),{...variant('v3','OTHER'),product:{status:'ARCHIVED'}}]);assert.equal(rows.length,3);
});
test('unified loading follows both sources and still works when the store is unavailable',async()=>{
 const api=async(path)=>{if(path.startsWith('/organizer'))return {items:[{id:'local'}],hasMore:false};throw Error('Offline');};
 const result=await loadUnifiedInventory(api);assert.equal(result.items.length,1);assert.equal(result.warnings.length,1);
});
