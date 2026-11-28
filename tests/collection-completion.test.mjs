import test from 'node:test';
import assert from 'node:assert/strict';
import { collectionCompletion } from '../dist/core/collection-completion.js';
import { recordDetails } from '../dist/core/record-details.js';
import { RECORD_EXAMPLES } from '../dist/presets/record-examples.js';
import { validateManifest } from '../dist/embed/manifest.js';
import { EXTENSIONS } from '../dist/extensions.js';
const quantity = (id,quantity) => ({id,quantity});
test('default unique-ID completion uses exact identity and counts duplicates once', () => {
  const result=collectionCompletion({targets:['a','b','a','A',' a'],present:['a','a','c','__proto__']});
  assert.equal(result.mode,'unique');assert.equal(result.total,4);assert.equal(result.completed,1);assert.equal(result.ratio,.25);
  assert.deepEqual(result.missing,[quantity('b',1),quantity('A',1),quantity(' a',1)]);
  assert.deepEqual(result.unrelated,[quantity('c',1),quantity('__proto__',1)]);
  assert.deepEqual(result.duplicates,{targets:['a'],present:['a']});assert.deepEqual(result.surplus,[]);
});
test('quantity mode aggregates duplicate IDs and caps each target independently', () => {
  const result=collectionCompletion({mode:'quantity',targets:[quantity('a',2),quantity('b',4),quantity('a',1)],present:[quantity('a',7),quantity('b',1),quantity('b',1),quantity('c',5)]});
  assert.equal(result.total,7);assert.equal(result.completed,5);assert.equal(result.ratio,5/7);
  assert.deepEqual(result.missing,[quantity('b',2)]);assert.deepEqual(result.surplus,[quantity('a',4)]);assert.deepEqual(result.unrelated,[quantity('c',5)]);
  assert.deepEqual(result.duplicates,{targets:['a'],present:['b']});
  assert.equal(collectionCompletion({mode:'quantity',targets:[quantity('a',1),quantity('b',1)],present:[quantity('a',100)]}).ratio,.5);
  assert.equal(collectionCompletion({targets:['a'],present:['a','a','other']}).ratio,1);
});
test('undefined or zero-unit targets have no percentage; unrelated entries remain visible', () => {
  assert.equal(collectionCompletion().ratio,null);assert.equal(collectionCompletion().state,'empty');
  const result=collectionCompletion({mode:'quantity',targets:[quantity('not-needed',0)],present:[quantity('extra',2),quantity('nothing',0)]});
  assert.equal(result.ratio,null);assert.equal(result.total,0);assert.equal(result.completed,0);assert.deepEqual(result.unrelated,[quantity('extra',2)]);
  assert.equal(collectionCompletion({targets:['a'],present:[]}).ratio,0);
});
test('input validation prevents coercion, ambiguous quantities and unsafe arithmetic', () => {
  for(const patch of [{mode:'unknown'},{targets:null},{targets:['']},{targets:[' ']},{targets:[1]},{targets:['x'.repeat(201)]},{targets:Array(10001).fill('a')},{targets:[{id:'a',quantity:1}]}]) assert.throws(()=>collectionCompletion(patch));
  for(const value of [undefined,null,'2',false,-1,1.5,Infinity,NaN,Number.MAX_SAFE_INTEGER+1]) assert.throws(()=>collectionCompletion({mode:'quantity',targets:[quantity('a',value)]}));
  assert.throws(()=>collectionCompletion({mode:'quantity',targets:[{id:'a',quantity:1,private:'not part of this input'}]}));
  assert.throws(()=>collectionCompletion({mode:'quantity',targets:[quantity('a',Number.MAX_SAFE_INTEGER),quantity('a',1)]}),RangeError);
  assert.throws(()=>collectionCompletion({mode:'quantity',targets:[quantity('a',Number.MAX_SAFE_INTEGER),quantity('b',1)]}),RangeError);
});
test('results are defensive, deeply frozen and preserve source order', () => {
  const targets=['b','a'],present=['a','z'];const result=collectionCompletion({targets,present});targets[0]='changed';present.push('b');
  assert.deepEqual(result.missing,[quantity('b',1)]);assert.equal(result.ratio,.5);
  assert(Object.isFrozen(result));assert(Object.isFrozen(result.matched));assert(Object.isFrozen(result.matched[0]));assert(Object.isFrozen(result.duplicates.targets));
  assert.throws(()=>result.missing[0].quantity=10);
});
test('existing record/addon mechanisms roundtrip both modes and no-target examples', () => {
  const expected=[2/3,.8,null];
  for(const [index,example] of RECORD_EXAMPLES.entries()) {
    const normalized=recordDetails(example.record);assert.deepEqual(recordDetails(normalized),normalized);
    assert.equal(collectionCompletion(normalized.completion).ratio,expected[index]);
    const config=validateManifest({version:1,features:[{id:'example',type:'flyout',catalogId:'workspace-panels-3',title:example.title,text:'Sample',placement:'right',record:example.record}]});
    assert.deepEqual(validateManifest(JSON.stringify(config)),config);
  }
  assert.equal(EXTENSIONS.filter(entry=>entry.id==='collection-completion').length,1);
  assert.throws(()=>recordDetails({...RECORD_EXAMPLES[0].record,completion:{label:'Invalid',targets:['a'],present:['a'],private:true}}));
});
