import test from 'node:test';import assert from 'node:assert/strict';
import {queueConfidence,needsIdentification} from '../dist/merchant/queue-model.js';
test('queue confidence uses the newest recorded AI result, excluding fixed metadata and invalid scores',()=>{
 const research_results=[{field_name:'seller_evidence',confidence:1,created_at:'2026-11-15'},{field_name:'size_reading',confidence:.9},{field_name:'identification_evidence',confidence:.4,created_at:'2026-11-13'},{field_name:'active_asking_price',confidence:'0.8',created_at:'2026-11-14'}];
 assert.equal(queueConfidence({research_results}),.8);assert.equal(queueConfidence({research_results:[{field_name:'listing_evidence',confidence:1}]}),null);
 for(const confidence of [null,undefined,'invalid',2,-1])assert.equal(queueConfidence({research_results:[{field_name:'identification_evidence',confidence}]}),null);
 assert.equal(queueConfidence({research_results:[{field_name:'identification_evidence',confidence:0}]}),0);
});
test('the identification section matches an explicit unidentified title rather than all failed research',()=>{
 assert(needsIdentification({title:'Unidentified item',status:'attention'}));assert(needsIdentification({listing_title:' unidentified '}));
 assert(!needsIdentification({title:'Silver brooch',status:'attention'}));assert(!needsIdentification({title:'Unidentified artist painting',status:'ready_for_review'}));
});
