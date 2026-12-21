import test from 'node:test';
import assert from 'node:assert/strict';
import { compareReference } from '../dist/core/reference-comparison.js';
import { recordDetails, recordDate } from '../dist/core/record-details.js';
import { RECORD_EXAMPLES } from '../dist/presets/record-examples.js';
import { validateManifest } from '../dist/embed/manifest.js';
import { EXTENSIONS } from '../dist/extensions.js';
const amount = (value,currency='USD',unit='item') => ({value,currency,unit});
test('comparison keeps signed difference and fractional ratio without inferred favorability', () => {
  assert.deepEqual(compareReference(amount(24),amount(30)),{available:true,reason:'',difference:-6,ratio:-.2});
  assert.equal(compareReference(amount(0),amount(30)).ratio,-1);
  assert.equal(compareReference(amount(0),amount(0)).difference,0);
  assert.equal(compareReference(amount(10),amount(0)).ratio,null);
  assert.equal(compareReference(amount(10),amount(-5)).ratio,null);
  assert(Object.isFrozen(compareReference(amount(12),amount(15))));
});
test('invalid, missing, overflow and incompatible quantities never become comparisons', () => {
  for(const value of [null,undefined,'0','',false,NaN,Infinity,-Infinity]) assert.equal(compareReference(amount(value),amount(10)).available,false);
  for(const other of [amount(30,'EUR'),amount(30,'USD','kg'),{value:30},{value:30,currency:42},amount(-Number.MAX_VALUE)]) assert.equal(compareReference(amount(Number.MAX_VALUE),other).available,false);
  assert.equal(compareReference({value:4,unit:'W'},{value:8,unit:'W'}).ratio,-.5);
  assert.equal(compareReference({value:4},{value:8}).available,false);
  assert.equal(compareReference(amount(Number.MAX_VALUE),amount(Number.MIN_VALUE)).available,false);
});
test('record input is bounded, copied and idempotent across independent examples', () => {
  for(const example of RECORD_EXAMPLES) {
    const source=structuredClone(example.record),normalized=recordDetails(source);
    assert.deepEqual(recordDetails(normalized),normalized);
    source.values[source.fields[0].key]='changed';assert.notEqual(normalized.values[source.fields[0].key],'changed');
    assert.equal(normalized.history.rows[1].value,null);
  }
  assert.equal(EXTENSIONS.filter(entry=>entry.id==='reference-comparison').length,1);
  const source=structuredClone(RECORD_EXAMPLES[0].record);source.values.quantity='0';source.comparison.observed.value=false;
  assert.equal(recordDetails(source).values.quantity,null);assert.equal(recordDetails(source).comparison.observed.value,null);
});
test('record input rejects unsafe evidence, unknown fields, ambiguous dates and unbounded data', () => {
  const original=RECORD_EXAMPLES[0].record;
  for(const patch of [{asOf:'2026-11-27'},{secrets:'not-public'},{fields:Array(25).fill(original.fields[0])},{fields:[original.fields[0],original.fields[0]]},{events:[{label:'Bad',start:'2026-11-27T12:00:00',timeZone:'UTC',status:'scheduled'}]},{events:[{label:'Bad',start:null,timeZone:'invalid/zone',status:'unknown'}]},{history:{...original.history,rows:[{date:'2026-11-02T12:00:00Z',value:1},{date:'2026-11-01T12:00:00Z',value:1}]}},{assessment:{...original.assessment,url:'javascript:alert(1)'}},{assessment:{...original.assessment,url:'https://user:password@fixture.example'}}]) assert.throws(()=>recordDetails({...original,...patch}));
  for(const value of [null,'','2026-02-30T12:00:00Z','2026-13-01T12:00:00Z','2026-11-27T12:00:00','not a date']) assert.equal(recordDate(value),null);
  assert.equal(recordDate('2026-11-27T12:00:00-05:00'),'2026-11-27T12:00:00-05:00');
});
test('addon v1 accepts optional recipe data and preserves earlier text-only manifests', () => {
  const base={version:1,features:[{id:'information',type:'flyout',catalogId:'workspace-panels-3',title:'Sample',text:'Public sample',placement:'right'}]};
  assert(!('record' in validateManifest(base).features[0]));
  for(const example of RECORD_EXAMPLES) {
    const value=validateManifest({...base,features:[{...base.features[0],record:example.record}]});
    assert.deepEqual(validateManifest(JSON.stringify(value)),value);
  }
  assert.throws(()=>validateManifest({...base,features:[{...base.features[0],record:{html:'<script>'}}]}));
});
