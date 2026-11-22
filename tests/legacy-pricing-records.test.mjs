import test from 'node:test';
import assert from 'node:assert/strict';
import { recordChanges, pricingJourney } from '../dist/merchant/legacy/src/pricing-records.mjs';
test('approval comparison retains the AI and listing prices from the approval snapshot',()=>{
 const result=pricingJourney({approval:{snapshot:{suggested_price_minor:4000,approved_price_minor:4500}},research:{snapshot:{suggested_price_minor:9900}},outcomes:[{currency_code:'USD',status:'paid',sale_total_minor:5200,refund_total_minor:0,quantity:1}],currency:'USD'});
 assert.equal(result.ai,4000);assert.equal(result.listed,4500);assert.equal(result.soldTotal,5200);
});
test('no sales or approval stays unknown, and a baseline cannot masquerade as an approval',()=>{
 const result=pricingJourney({outcomes:[],currency:'USD'});
 assert.equal(result.listed,null);assert.equal(result.soldTotal,null);assert.equal(result.ai,null);
});
test('refunds reduce receipts; cancelled/refunded lines and other currencies are not mixed',()=>{
 const row={currency_code:'USD',status:'partially_refunded',sale_total_minor:5200,refund_total_minor:1200,quantity:1};
 const result=pricingJourney({currency:'USD',outcomes:[row,{...row,status:'cancelled'},{...row,status:'refunded'},{...row,currency_code:'EUR'}]});
 assert.equal(result.soldTotal,4000);assert.equal(result.soldQuantity,1);assert.equal(result.otherCurrencies,true);
});
test('field corrections preserve zero cost and show size/material changes without mutating snapshots',()=>{
 const older={snapshot:{intake_cost_minor:0,inspection_results:{size:'US 8',pricing_details:{materials:'Unknown'}}}};
 const newer={snapshot:{intake_cost_minor:200,inspection_results:{size:'US 7.5',pricing_details:{materials:'Tested 10k'}}}};
 const changes=recordChanges(newer,older);
 assert.deepEqual(changes.map(c=>c.key),['Purchase cost','Size','Pricing details']);assert.equal(changes[0].before,0);
 assert.equal(older.snapshot.inspection_results.size,'US 8');
});

test('an unknown AI price at approval is not replaced by a later research price',()=>{
 assert.equal(pricingJourney({approval:{snapshot:{suggested_price_minor:null}},research:{snapshot:{suggested_price_minor:9900}},currency:'USD'}).ai,null);
});
