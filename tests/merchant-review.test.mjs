import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewValues,validatePublish} from '../dist/merchant/legacy/domain.mjs';
import {approvalPlan} from '../supabase/functions/_shared/channel-policy.mjs';
import {validateSalesPlan} from '../supabase/functions/_shared/sales_plan.mjs';
import {createCatalogRefresh} from '../dist/merchant/catalog-refresh.js';
const item={approved_price_minor:2000,intake_cost_minor:100,quantity:1,weight_grams:5,inspection_results:{}};
const channels=[{key:'online_store',connected:true,publicationId:'gid://shopify/Publication/1'},{key:'whatnot',connected:true,publicationId:'gid://shopify/Publication/2'}];
test('manual approval after failed research requires seller pricing and all existing listing checks',()=>{
 const failed={...item,status:'attention',title:'Seller mala',listing_title:'Seller mala',description:'Reviewed description',condition:'Good',suggested_price_minor:null,research_summary:'AI found no usable comparable price.'};
 assert.throws(()=>validatePublish(failed,1),/manual selling price/);
 const reviewed={...failed,...reviewValues({price:'28.00',priceAutomatic:false},failed)};
 assert.doesNotThrow(()=>validatePublish(reviewed,1));
 assert.equal(reviewed.status,'attention');assert.equal(reviewed.research_summary,failed.research_summary);
 assert.throws(()=>validatePublish({...reviewed,...reviewValues({priceAutomatic:true},reviewed)},1),/manual selling price/);
 assert.throws(()=>validatePublish(reviewed,0),/photo/);
 assert.throws(()=>validatePublish({...reviewed,approved_price_minor:100},1),/above the cost/);
 assert.throws(()=>validatePublish({...reviewed,condition:''},1),/condition/);
 for(const status of ['queued','identifying','researching','preparing_listing','published','archived'])assert.throws(()=>validatePublish({...reviewed,status},1),/Wait for AI/);
 const plan={...reviewed,weight_grams:null,inspection_results:{...reviewed.inspection_results,sales_plan:{destinations:['whatnot'],whatnotAuctionPriceMinor:500,whatnotBinPriceMinor:2800}}};
 assert.throws(()=>validateSalesPlan(plan,channels),/weight/);
});
test('explicit item destinations override defaults, survive price edits, and can return to account defaults',()=>{
 assert.deepEqual(approvalPlan(item,channels).destinations,['online_store','whatnot']);
 const edited={...item,...reviewValues({destinations:['whatnot'],auctionAutomatic:false,whatnotAuctionPrice:'4',price:'20',observations:{stamp:'925',magnet:'Not attracted',dimensions:'12 mm'}},item)};
 const plan=approvalPlan(edited,channels,{channels:{[channels[1].publicationId]:{autoPost:false}}});
 assert.deepEqual(plan.destinations,['whatnot']);assert.equal(plan.whatnotAuctionPriceMinor,400);assert.equal(plan.whatnotBinPriceMinor,2000);
 assert.equal(edited.inspection_results.stamp,'925');assert.equal(edited.inspection_results.magnet,'Not attracted');
 const repriced={...edited,...reviewValues({price:'25'},edited)};assert.deepEqual(approvalPlan(repriced,channels).destinations,['whatnot']);
 const reset={...repriced,...reviewValues({publishingDefaults:true},repriced)};assert.deepEqual(approvalPlan(reset,channels).destinations,['online_store','whatnot']);
 assert.throws(()=>validateSalesPlan({...edited,inspection_results:{...edited.inspection_results,sales_plan:plan}},channels.slice(0,1)),/not connected/);
 assert.throws(()=>reviewValues({observations:{magnet:'invented'}},item),/magnet/);
});
test('additional saved Shopify destinations survive unrelated review edits',()=>{
 const extended={...item,inspection_results:{sales_plan:JSON.stringify({destinations:['publication:3'],destinationsExplicit:true})}};
 const edited={...extended,...reviewValues({price:'22'},extended)};
 assert.deepEqual(approvalPlan(edited,channels).destinations,['publication:3']);
});
test('stock cadence reads only visible, idle single-page snapshots and stops on disposal',()=>{
 let tick,cleared=false,reads=0,visible=true,paused=false;
 const source={state:{phase:'ready',warnings:[],extraPages:false},refresh(){reads++;}};
 const cadence=createCatalogRefresh({source,isVisible:()=>visible,isPaused:()=>paused,schedule:(fn,ms)=>{assert.equal(ms,30000);tick=fn;return 7;},cancel:id=>{assert.equal(id,7);cleared=true;}});
 tick();assert.equal(reads,1);
 for(const change of [{phase:'loading'},{phase:'disconnected'},{extraPages:true},{warnings:['unavailable']}]){const old=source.state;source.state={...old,...change};tick();source.state=old;}
 visible=false;tick();visible=true;paused=true;tick();assert.equal(reads,1);paused=false;tick();assert.equal(reads,2);cadence.dispose();assert.equal(cleared,true);
});
