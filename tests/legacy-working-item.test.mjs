import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workingItemFromSaved,returnNeedsChoice,sameValues,mergePhotoRefresh} from '../dist/merchant/legacy/src/working-item.mjs';
import {OverlayRegistry,orderedPanels,flyoutGeometry} from '../dist/merchant/legacy/src/overlay-registry.mjs';
import {preferences} from '../dist/merchant/legacy/preferences.mjs';
test('returned item restores ordered saved photos and complete intake facts without mutating the source',()=>{
 const data={item:{id:'A',version:4,status:'ready_for_review',title:'Ring',quantity:3,intake_cost_minor:1234,location_bin:'Tray',inspection_results:{item_type:'Ring',weight_g:'2.4',size:'7',magnet:'Not attracted',condition_notes:'Markings',pricing_details:{markings:'925',metalTest:'Inconclusive'}}},photos:[{id:'2',sort_order:1},{id:'1',sort_order:0}]};
 const value=workingItemFromSaved(data);assert.equal(value.id,'A');assert.equal(value.version,4);assert.equal(value.cost,'12.34');assert.equal(value.quantity,'3');assert.equal(value.bin,'Tray');assert.equal(value.itemType,'ring');assert.equal(value.typeDetails.ring.markings,'925');assert.deepEqual(value.photos.map(p=>p.id),['1','2']);assert.equal(data.photos[0].saved,undefined);
 assert.equal(returnNeedsChoice({...value,id:'B'},value),true);assert.equal(returnNeedsChoice(value,value),false);
 assert.equal(returnNeedsChoice({id:'B',photos:[],cost:'4'},value),true);
 for(const status of ['researching','queued','published','archived','draft'])assert.throws(()=>workingItemFromSaved({...data,item:{...data.item,status}}));
});
test('photo refresh preserves edits, item version and related data while replacing only photo state',()=>{
 const current={item:{version:4,title:'Saved'},photos:[],research:['old']};
 const edit={title:'Unsaved title',price:'40',notes:'Detail',description:'Unsaved',weight:'.25'};
 const before=structuredClone(edit);const merged=mergePhotoRefresh(current,{item:{version:5,title:'Server title'},photos:[{id:'new'}],research:['new']});
 assert.deepEqual(edit,before);assert.equal(merged.item,current.item);assert.deepEqual(merged.research,['old']);assert.deepEqual(merged.photos,[{id:'new'}]);
 assert.equal(sameValues(edit,before),true);edit.title='Changed';assert.equal(sameValues(edit,before),false);edit.title=before.title;assert.equal(sameValues(edit,before),true);
});
test('overlay registry enforces single open identity, busy/locked protection, true edge ordering and cleanup',()=>{
 const r=new OverlayRegistry();let changes=0;const unsub=r.subscribe(()=>changes++);
 const clean=r.register('queue',{side:'right',order:2});r.register('recent',{side:'right',order:1});r.register('insight',{side:'bottom',order:0});
 assert.deepEqual(orderedPanels(r.getSnapshot(),'right').map(p=>p.id),['recent','queue']);assert.equal(r.open('queue'),true);r.update('queue',{busy:true});assert.equal(r.open('recent'),false);assert.equal(r.close('queue'),false);r.update('queue',{busy:false,locked:true});assert.equal(r.open('recent'),false);r.update('queue',{locked:false});assert.equal(r.open('recent'),true);assert.equal(r.panels.get('queue').open,false);assert.equal(r.panels.get('recent').open,true);
 r.update('recent',{visible:false});assert.deepEqual(orderedPanels(r.getSnapshot(),'right').map(p=>p.id),['queue']);clean();assert.equal(r.panels.has('queue'),false);assert.ok(changes>5);unsub();assert.equal(r.listeners.size,0);
});
test('overlay preferences validate every registered panel and migrate bottom preferences',()=>{
 const p=preferences({flyoutLayout:{pages:{studio:{'studio-cameras':{side:'bottom',order:3},insight:{visible:false}},intake:{queue:{edge:'bottom',side:'left'}}}}});
 assert.equal(p.flyoutLayout.pages.studio['studio-cameras'].side,'bottom');assert.equal(p.flyoutLayout.pages.studio.insight.visible,false);assert.equal(p.flyoutLayout.pages.intake.queue.side,'bottom');
});

test('flyout overlays stay viewport-bounded without a workspace replacement mode',()=>{
 for(const width of [320,390,768,1100,1440]){
   const layout=flyoutGeometry(width,'left');assert.equal(layout.full,undefined);assert.ok(layout.width<=width-layout.sidebar-48);
   assert.deepEqual(flyoutGeometry(width,'right'),layout);
 }
 assert.deepEqual(orderedPanels([], 'left'),[]);
});
