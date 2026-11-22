import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inventoryDraft,inventoryPatch} from '../dist/merchant/legacy/src/inventory-edit.mjs';

test('inventory edits require measured weight and preserve unchanged purchase cost',()=>{
  const baseline=inventoryDraft({weight_grams:12,intake_cost_minor:250,inspection_results:{size:'7'}});
  assert.deepEqual(inventoryPatch({...baseline,location:'Tray A'},baseline),{weight:'12',location:'Tray A'});
  for(const weight of ['', '0','-2','invalid weight','1000001'])assert.throws(()=>inventoryPatch({...baseline,weight},baseline));
  assert.throws(()=>inventoryPatch({...baseline,cost:''},baseline),/purchase cost/);
  assert.equal(inventoryPatch({...baseline,cost:'0'},baseline).cost,'0');
});
