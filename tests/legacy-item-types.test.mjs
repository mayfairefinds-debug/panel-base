import{test}from'node:test';import assert from'node:assert/strict';
import{typeOptions,pricingDetails,profileDefaults}from'../dist/merchant/legacy/src/item-types.js';import{intakeValues}from'../dist/merchant/legacy/domain.mjs';import{sellerFacts}from'../dist/merchant/legacy/backend/research-inventory-item/seller-facts.mjs';import{preferences}from'../dist/merchant/legacy/preferences.mjs';
import{comparisonIssues}from'../supabase/functions/research-inventory-item/comparison-quality.mjs';
test('item-type configuration bounds custom fields and preserves account profiles',()=>{
 const config=typeOptions({enabled:['ring','ring','unknown'],custom:[{id:'custom_mala',label:' 108 mala ',fields:['beadCount','notAField']}],profiles:{ring:{fields:['metalTest','bad'],defaults:{construction:'Silk',weight:'1',metalTest:'Gold acid: passes 18k'}}}});
 assert.deepEqual(config.enabled,['auto','custom_mala']);assert.equal(config.custom[0].label,'108 mala');assert.deepEqual(config.profiles.ring.fields,['metalTest']);assert.deepEqual(profileDefaults(config,'ring'),{construction:'Silk'});
 assert.ok(typeOptions({enabled:[]}).enabled.length);assert.deepEqual(preferences({intake:{types:config}}).intake.types,config);
});

test('intake starts with Auto and each created tab has a separate small form',()=>{
 const defaults=typeOptions();assert.deepEqual(defaults.enabled,['auto']);assert.deepEqual(defaults.profiles.auto.entryFields,['magnet','metalTest']);
 const saved=typeOptions({custom:[{id:'custom_beads',label:'Beads',fields:[]}],profiles:{auto:{entryFields:['magnet']},custom_beads:{entryFields:['beadCount','notes','notes','unknown']}}});
 assert.deepEqual(saved.profiles.auto.entryFields,['magnet']);assert.deepEqual(saved.profiles.custom_beads.entryFields,['beadCount','notes']);
 assert.deepEqual(typeOptions(saved),saved);assert.equal(typeOptions({lastType:'ring'}).lastType,'auto');
});
test('category details stay with their type and AI receives measurements without public/private confusion',()=>{
 const draft={itemType:'necklace',typeDetails:{ring:{materials:'Gold',metalTest:'Gold acid: passes 18k'},necklace:{length:'100',beadCount:'108',beadSize:'8',construction:'Silk + copper',origin:'seller_made'}},cost:'2',quantity:'1',photoCount:1,bin:'Tray A'};
 const result=intakeValues(draft);assert.equal(result.inspection_results.item_type,'Necklace');assert.equal(result.inspection_results.pricing_details.beadCount,'108');assert.equal(result.inspection_results.pricing_details.metalTest,undefined);assert.equal(result.location_bin,'Tray A');assert.equal(result.inspection_results.pricing_details.origin,'seller_made');
 assert.equal(pricingDetails({itemType:'ring',typeDetails:draft.typeDetails}).metalTest,'Gold acid: passes 18k');
 assert.throws(()=>intakeValues({...draft,typeDetails:{necklace:{beadCount:'108.5'}}}),/beadCount/);
 assert.equal(pricingDetails({itemType:'ring',typeDetails:{ring:{width:'.25'}}}).width,'0.25');
});
test('material test results are explicit reports and negative/uncertain results cannot imply gold',()=>{
 assert.equal(sellerFacts({pricing_details:{metalTest:'Gold acid: passes 10k'}}).goldTest.karat,10);
 for(const metalTest of ['Gold acid: failed','Inconclusive'])assert.equal(sellerFacts({condition_notes:'acid tested 10k gold',pricing_details:{metalTest}}).goldTest,null);
 assert.equal(sellerFacts({condition_notes:'gold acid test failed',pricing_details:{metalTest:'Gold acid: passes 14k'}}).goldTest,null);
 assert.ok(comparisonIssues({title:'Bodhi seed mala',notes:''},{inspection_results:{item_type:'Necklace',pricing_details:{materials:'Mongolian jade'}}}).some(v=>v.includes('Jade')));
 assert.ok(!comparisonIssues({title:'Citrine gemstone',notes:''},{inspection_results:{item_type:'Loose stone',pricing_details:{materials:'Citrine'}}}).some(v=>v.includes('unidentified')));
});

test('antique-store source and selected condition reach intake without changing item age or cost',()=>{
 const result=intakeValues({itemType:'auto',cost:'2.50',quantity:'1',photoCount:1,typeDetails:{auto:{origin:'antique_store',condition:'Good'}}});
 assert.equal(result.inspection_results.pricing_details.origin,'antique_store');
 assert.equal(result.inspection_results.pricing_details.condition,'Good');
 assert.equal(result.intake_cost_minor,250);
});
