import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inventoryView,inInventoryStage,inventoryTitle} from '../dist/merchant/legacy/src/inventory-view.mjs';
import {preferences} from '../dist/merchant/legacy/preferences.mjs';
test('inventory opens on approved items and keeps incomplete AI reviews in a separate view',()=>{
 const rows=[{id:'a',status:'published',listing_title:'Checked earrings'},{id:'b',status:'attention',title:'Unidentified item',inspection_results:{item_type:'Earrings'}},{id:'c',status:'ready_for_review',title:'Ring'},{id:'d',status:'store_draft',title:'Store draft'},{id:'e',status:'archived',title:'Archived'}];
 assert.equal(inventoryView({status:'all'}).stage,'approved');
 assert.deepEqual(rows.filter(i=>inInventoryStage(i)).map(i=>i.id),['a']);
 assert.deepEqual(rows.filter(i=>inInventoryStage(i,'unfinished')).map(i=>i.id),['b','c','d']);
 assert.deepEqual(rows.filter(i=>inInventoryStage(i,'all')).map(i=>i.id),['a','b','c','d']);
 assert.equal(inventoryTitle(rows[0]),'Checked earrings');assert.equal(inventoryTitle(rows[1]),'Earrings: AI review incomplete');
 assert.equal(inventoryTitle({title:'Unidentified item'}),'Awaiting identification');
});
test('explicit unfinished filters and new stage preferences survive normalization',()=>{
 assert.equal(inventoryView({status:'attention'}).stage,'unfinished');
 const saved=preferences({inventory:{view:{stage:'unfinished',status:'all',sort:'title'}}});
 assert.equal(preferences(saved).inventory.view.stage,'unfinished');
 assert.equal(preferences(saved).inventory.view.sort,'title');
});
