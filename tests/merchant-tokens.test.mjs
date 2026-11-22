import {createIntakeSource} from '../dist/merchant/intake-source.js';
import {newDraft} from '../dist/merchant/legacy/src/drafts.js';
import {preferences} from '../dist/merchant/legacy/preferences.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { researchTokenQuote, tokenPack, tokenEconomics } from '../dist/merchant/token-policy.js';

test('each item token includes one successful rerun; the third successful run starts another token', () => {
  assert.deepEqual([0,1,2,3,4].map(successfulRuns => researchTokenQuote({successfulRuns}).tokens), [1,0,1,0,1]);
  assert.equal(researchTokenQuote({successfulRuns:1}).freeRerun, true);
  assert.equal(researchTokenQuote({unlimited:true}).tokens, 0);
  assert.equal(researchTokenQuote({pending:true}).pending, true);
  assert.throws(() => researchTokenQuote({successfulRuns:-1}));
});
test('packs use integer minor units and remain inactive unless explicitly enabled', () => {
  assert.deepEqual(tokenPack({id:'fixture',tokens:20}), {id:'fixture',tokens:20,priceMinor:1000,currency:'USD',active:false});
  assert.throws(() => tokenPack({id:'fixture',tokens:1,priceMinor:49}));
  assert.throws(() => tokenPack({id:'fixture',tokens:1.5}));
});
test('earned usage increases service cost without pretending it produces payment revenue', () => {
  const paid = tokenEconomics({paidTokens:100,costPerItem:.05});
  const rewards = tokenEconomics({paidTokens:100,earnedTokens:100,costPerItem:.05});
  assert.equal(paid.gross,50);assert.equal(rewards.gross,50);
  assert.equal(rewards.serviceCost,10);assert.equal(paid.contribution-rewards.contribution,5);
  assert.throws(() => tokenEconomics({paidTokens:1,costPerItem:-1}));
});

test('a denied initial token quote keeps capture editable and does not create or upload an item',async()=>{
 const writes=[],source=createIntakeSource({beforeResearch:async()=>false,drafts:{newDraft,readDraft:async()=>null,writeDraft:async()=>{}},client:{async call(path,options={}){if(options.method)writes.push(path);return {preferences:preferences({defaults:{cost:'1',quantity:'1'}})};}}});
 await source.connect({userId:'a9600000-0000-0000-0000-000000000001',workspaceId:'b9600000-0000-0000-0000-000000000001',accessToken:'fixture'});
 await source.addPhotos([{id:crypto.randomUUID(),original:'fixture-original',ai:'fixture-ai'}],source.state.draft.id);const id=source.state.draft.id;
 await source.send();assert.equal(source.state.phase,'ready');assert.equal(source.state.draft.id,id);assert.equal(source.state.draft.frozen,false);assert.equal(writes.length,0);
 source.edit({notes:'Still editable without tokens'});assert.equal(source.state.draft.notes,'Still editable without tokens');source.dispose();
});
