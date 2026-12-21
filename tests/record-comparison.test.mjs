import test from 'node:test';
import assert from 'node:assert/strict';
import {recordComparison,compareRecords} from '../dist/core/record-comparison.js';
import {recordDetails,recordDate} from '../dist/core/record-details.js';
import {validateManifest} from '../dist/embed/manifest.js';
import {RECORD_COMPARISON_EXAMPLES} from '../dist/presets/record-comparison-examples.js';
const source=RECORD_COMPARISON_EXAMPLES.card;
const pair=(left,right,caseSensitive=true)=>({fields:[{id:'value',label:'Value',caseSensitive}],records:[{id:'a',label:'A',mapping:{value:'one'},values:{one:left}},{id:'b',label:'B',mapping:{value:'two'},values:{two:right}}]});
test('explicit maps preserve field order and report all four states without mutating sources',()=>{
 const before=structuredClone(source),result=compareRecords(source);
 assert.deepEqual(result.counts,{equal:4,different:2,missing:1,incompatible:1});
 assert.deepEqual(result.rows.map(row=>row.id),source.fields.map(field=>field.id));
 assert.equal(result.rows[0].left.sourceKey,'source_name');assert.equal(result.rows[0].right.sourceKey,'other_name');
 assert.equal(result.rows[2].numeric.difference,-2);assert.equal(result.rows[3].numeric,null);
 assert.deepEqual(source,before);assert(Object.isFrozen(result.rows[0].left.sample));
});
test('strict primitive equality preserves empty text, whitespace, false, zero and optional case folding',()=>{
 for(const [left,right,option,expected]of [
  [{type:'text',value:''},{type:'text',value:''},true,'equal'],
  [{type:'text',value:' x'},{type:'text',value:'x'},false,'different'],
  [{type:'text',value:'Case'},{type:'text',value:'case'},true,'different'],
  [{type:'text',value:'Case'},{type:'text',value:'case'},false,'equal'],
  [{type:'boolean',value:false},{type:'boolean',value:false},true,'equal'],
  [{type:'number',value:0},{type:'number',value:-0},true,'equal'],
  [{type:'text',value:'0'},{type:'number',value:0},true,'incompatible'],
 ])assert.equal(compareRecords(pair(left,right,option)).rows[0].state,expected);
});
test('dates reuse the existing strict timestamp validator and compare explicit offsets by instant',()=>{
 assert.equal(compareRecords(pair({type:'date',value:'2026-11-27T12:00:00Z'},{type:'date',value:'2026-11-27T07:00:00-05:00'})).rows[0].state,'equal');
 assert.equal(recordDate('2026-11-27T12:00:00Z'),'2026-11-27T12:00:00Z');
 for(const value of ['2026-02-30T12:00:00Z','2026-11-27T12:00:00','not a date'])assert.throws(()=>recordComparison(pair({type:'date',value},{type:'date',value:null})));
});
test('unknown mappings/nulls never establish equality, including self-comparison and empty sources',()=>{
 const empty={fields:[{id:'missing',label:'Missing'}],records:[{id:'a',label:'A',mapping:{missing:'absent'},values:{}}]};
 const result=compareRecords(empty);assert.equal(result.rows[0].state,'missing');assert.deepEqual(result.rows[0].missingSides,['left','right']);
 assert.equal(compareRecords(pair({type:'text',value:null},{type:'text',value:null})).rows[0].state,'missing');
 assert.deepEqual(compareRecords({...empty,records:[]}).selectedIds,[null,null]);
 assert.equal(compareRecords(source,[source.records[0].id,source.records[0].id]).counts.missing,1);
});
test('dimensions remain exact and numeric deltas retain the existing reference contract',()=>{
 for(const right of [{type:'number',value:1,currency:'EUR'},{type:'number',value:1,unit:'USD'}]){
  const row=compareRecords(pair({type:'number',value:1,currency:'USD'},right)).rows[0];assert.equal(row.state,'incompatible');assert.equal(row.numeric,null);
 }
 const unitless=compareRecords(pair({type:'number',value:2},{type:'number',value:1})).rows[0];assert.equal(unitless.state,'different');assert.equal(unitless.numeric.available,false);
 const overflow=compareRecords(pair({type:'number',value:Number.MAX_VALUE,unit:'W'},{type:'number',value:-Number.MAX_VALUE,unit:'W'})).rows[0];assert.equal(overflow.state,'different');assert.equal(overflow.numeric.available,false);
});
test('projection reads only own mapped keys and rejects malformed/unknown/unsafe configuration',()=>{
 const own={fields:[{id:'constructor',label:'Literal own key'}],records:[{id:'a',label:'A',mapping:{constructor:'constructor'},values:{}}]};
 assert.equal(compareRecords(own).rows[0].state,'missing');
 for(const patch of [{selectedIds:['unknown','unknown']},{differencesOnly:'yes'},{fields:Array(41).fill(source.fields[0])},{records:[...source.records,source.records[0]]},{images:[{id:'x',label:'X',url:'http://private.test/x'}]}])assert.throws(()=>recordComparison({...source,...patch}));
 assert.throws(()=>recordComparison(pair({type:'number',value:'2'},{type:'number',value:2})));
 assert.throws(()=>recordComparison({...source,records:[{id:'private',label:'Public projection',values:{unmapped:{type:'text',value:'secret'}}}]}));
 assert.throws(()=>compareRecords(source,['unknown',source.records[0].id]));
});
test('three unrelated configurations use the existing record/addon roundtrip and original contracts',()=>{
 for(const config of Object.values(RECORD_COMPARISON_EXAMPLES)){
  const record=recordDetails({fields:[],values:{},recordComparison:config});
  const manifest=validateManifest({version:1,features:[{id:'comparison',type:'panel',catalogId:'workspace-panels-3',title:'Compare',text:'',placement:'floating',record}]});
  assert.deepEqual(validateManifest(JSON.stringify(manifest)),manifest);
  assert(Object.isFrozen(record.recordComparison.records[0].mapping));
 }
});
