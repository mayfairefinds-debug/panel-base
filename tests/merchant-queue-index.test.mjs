import test from 'node:test';
import assert from 'node:assert/strict';
import {createQueueIndex} from '../dist/merchant/queue-index.js';
import {queueSection,queueApproval} from '../dist/merchant/queue-model.js';
const item={id:'item-a',version:4,status:'ready_for_review',title:'Earrings'};
test('queue confirmation fences stale list pages; a later explicit server revision may re-enter channel review',()=>{
 const index=createQueueIndex();assert.equal(index.page([item,item]).length,1);assert.deepEqual(index.published(item.id),[]);
 assert.deepEqual(index.page([item]),[]);assert.deepEqual(index.apply({...item,version:3}),[]);
 const next={...item,version:6,shopify_product_gid:'product-a',inspection_results:{channel_reapproval:{pending:true}}};
 assert.equal(index.apply(next).length,1);assert.equal(queueSection(index.items()[0]),'channels');index.clear();assert.equal(index.page([item]).length,1);
});
test('queue retains newer acknowledged edits across older pages and removes archived identities without losing fences',()=>{
 const index=createQueueIndex();index.page([item]);index.apply({...item,version:7,title:'Saved'});index.page([item]);assert.equal(index.items()[0].title,'Saved');
 index.remove(item.id);assert.deepEqual(index.page([item],{append:true}),[]);index.apply({...item,version:8,status:'archived'});assert.deepEqual(index.page([{...item,version:7}],{append:true}),[]);
});
test('existing Shopify identities never become new-item approvals; title similarity does not merge separate items',()=>{
 const index=createQueueIndex();assert.equal(index.page([item,{...item,id:'item-b'}]).length,2);
 assert.equal(queueSection(item),'review');assert.equal(queueSection({...item,title:'Unidentified item'}),'identify');
 assert.equal(queueSection({...item,shopify_variant_gid:'variant-a'}),'channels');assert.equal(queueApproval({...item,shopify_variant_gid:'variant-a'}).allowed,false);
 assert.deepEqual(queueApproval({...item,inspection_results:{channel_reapproval:{pending:true}}}),{label:'Approve channels',allowed:true});
});
