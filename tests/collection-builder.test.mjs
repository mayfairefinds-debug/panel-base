import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionBuilder,evaluateCollection,editCollection,refreshCollectionSource} from '../dist/core/collection-builder.js';
import {History} from '../dist/core/collections.js';
import {recordDetails} from '../dist/core/record-details.js';
import {validateManifest} from '../dist/embed/manifest.js';
import {COLLECTION_BUILDER_EXAMPLES} from '../dist/presets/collection-builder-examples.js';
const source=COLLECTION_BUILDER_EXAMPLES.card;
test('same-scope refresh retains exact missing identities, configuration and unknown values without mutating source',()=>{
 const before=structuredClone(source),next=refreshCollectionSource(source,{items:source.items.filter(item=>item.id!=='card-1'),sourceRevision:'next'});
 assert.deepEqual(source,before);assert.equal(next.sourceRevision,'next');assert.deepEqual(next.constraints,collectionBuilder(source).constraints);
 assert.equal(next.items.find(item=>item.id==='card-1').available,false);
 const report=evaluateCollection(next);assert.deepEqual(report.entries,source.entries);assert.deepEqual(report.unavailableIds,['card-1']);assert.equal(report.totals[0].value,null);assert.equal(report.canApply,false);
 assert.throws(()=>editCollection(next,next.entries,{type:'add',id:'card-1'}));
 assert.equal(editCollection(next,next.entries,{type:'remove',id:'card-1'}).length,0);
 const returned=refreshCollectionSource(next,{items:source.items,sourceRevision:'restored'});assert.deepEqual(evaluateCollection(returned).unavailableIds,[]);
 assert.throws(()=>refreshCollectionSource(source,{items:[source.items[0],source.items[0]],sourceRevision:'bad'}));
 assert.throws(()=>collectionBuilder({...source,items:[{...source.items[0],available:'unknown'}]}));
});
test('full drafts still allow increasing an existing ID while rejecting a 201st row',()=>{
 const items=Array.from({length:201},(_,index)=>({id:`id-${index}`,label:`Item ${index}`})),entries=items.slice(0,200).map(item=>({id:item.id,quantity:1}));
 const input={items,entries},next=editCollection(input,entries,{type:'add',id:'id-0'});
 assert.equal(next.length,200);assert.equal(next[0].quantity,2);
 assert.throws(()=>editCollection(input,entries,{type:'add',id:'id-200'}));
});
test('explicit measure projection never reads inherited object properties',()=>{
 const input={items:[{id:'opaque"<id>',label:'Original label',values:{}}],measures:[{key:'constructor',label:'Explicit measure'}],entries:[{id:'opaque"<id>',quantity:1}]};
 const result=evaluateCollection(input);assert.equal(result.totals[0].value,null);assert.deepEqual(result.totals[0].missingIds,['opaque"<id>']);
});
test('exact source-ID edits combine quantities, preserve first order and use explicit remove/move',()=>{
 const config=collectionBuilder(source),before=structuredClone(source);
 let entries=editCollection(config,config.entries,{type:'add',id:'card-2'});
 entries=editCollection(config,entries,{type:'add',id:'card-1',quantity:2});
 assert.deepEqual(entries,[{id:'card-1',quantity:3},{id:'card-2',quantity:1}]);
 entries=editCollection(config,entries,{type:'move',id:'card-2',beforeId:'card-1'});assert.equal(entries[0].id,'card-2');
 entries=editCollection(config,entries,{type:'quantity',id:'card-2',quantity:5});assert.equal(entries[0].quantity,5);
 entries=editCollection(config,entries,{type:'remove',id:'card-1'});assert.deepEqual(entries,[{id:'card-2',quantity:5}]);
 assert.deepEqual(source,before);assert(Object.isFrozen(config.items[0].values.cost));assert(Object.isFrozen(entries[0]));
 for(const action of [{type:'add',id:'CARD-1'},{type:'quantity',id:'card-1',quantity:0},{type:'move',id:'card-1',beforeId:'unknown'},{type:'remove',id:'card-2'}])assert.throws(()=>editCollection(config,config.entries,action));
});
test('totals preserve zero, missing values and separate units/currencies without conversion',()=>{
 const config={items:[
  {id:'a',label:'A',values:{cost:{value:0,currency:'USD'},mass:{value:1,unit:'kg'}}},
  {id:'b',label:'B',values:{cost:{value:3,currency:'EUR'},mass:{value:20,unit:'g'}}},
  {id:'c',label:'C',values:{cost:{value:null,currency:'USD'},mass:{value:null,unit:'g'}}},
 ],measures:[{key:'cost',label:'Cost'},{key:'mass',label:'Mass'}],entries:[{id:'a',quantity:2},{id:'b',quantity:1},{id:'c',quantity:1}]};
 const result=evaluateCollection(config);assert.equal(result.units,4);assert.equal(result.unique,3);
 assert.deepEqual(result.totals.map(total=>[total.key,total.unit,total.currency,total.value,total.knownValue]),[['cost',null,'USD',null,0],['cost',null,'EUR',3,3],['mass','kg',null,2,2],['mass','g',null,null,20]]);
 assert.deepEqual(result.totals[0].missingIds,['c']);assert.equal(evaluateCollection({...config,entries:[]}).totals[0].value,0);
});
test('advisory/blocking constraints report violations or unknowns without changing a draft',()=>{
 const over=[{id:'card-1',quantity:7}],report=evaluateCollection(source,over);
 assert.equal(report.canApply,false);assert.equal(report.constraints.filter(rule=>rule.state==='fail').length,2);assert.deepEqual(over,[{id:'card-1',quantity:7}]);
 const missing=COLLECTION_BUILDER_EXAMPLES.jewelry,entries=[{id:'jewelry-2',quantity:1}];
 assert.equal(evaluateCollection(missing,entries).constraints[0].state,'unknown');assert.equal(evaluateCollection(missing,entries).canApply,true);
 assert.equal(evaluateCollection({...missing,constraints:missing.constraints.map(rule=>({...rule,mode:'block'}))},entries).canApply,false);
 const counts={...source,constraints:[{id:'required',label:'Required ID',metric:'item',itemId:'card-2',min:1},{id:'unique',label:'Unique count',metric:'unique',max:0}]};assert.equal(evaluateCollection(counts).constraints[0].actual,0);assert(evaluateCollection(counts).constraints.every(rule=>rule.state==='fail'));
});
test('unknown dimensions and overflow cannot establish measure constraint compliance',()=>{
 const input={items:[{id:'a',label:'A'}],measures:[{key:'cost',label:'Cost'}],entries:[{id:'a',quantity:1}],constraints:[{id:'budget',label:'Budget',metric:'measure',key:'cost',currency:'USD',max:9,mode:'block'}]};
 assert.equal(evaluateCollection(input).constraints[0].state,'unknown');
 const huge={...input,items:[{id:'a',label:'A',values:{cost:{value:Number.MAX_VALUE,currency:'USD'}}}],entries:[{id:'a',quantity:2}]};
 const result=evaluateCollection(huge);assert.equal(result.totals[0].overflow,true);assert.equal(result.totals[0].value,null);assert.equal(result.constraints[0].state,'unknown');
});
test('bounds reject unsafe quantities and malformed projections; existing History keeps recoverable drafts',()=>{
 for(const patch of [{items:[...source.items,source.items[0]]},{entries:[{id:'missing',quantity:1}]},{entries:[{id:'card-1',quantity:1.5}]},{items:[{id:'a',label:'A',values:{private:'secret'}}]},{constraints:[{id:'x',label:'X',metric:'units',min:4,max:2}]},{constraints:[{id:'x',label:'X',metric:'measure',key:'private',max:5}]}])assert.throws(()=>collectionBuilder({...source,...patch}));
 assert.throws(()=>editCollection(source,[{id:'card-1',quantity:Number.MAX_SAFE_INTEGER}],{type:'add',id:'card-2'}),RangeError);
 const history=new History(source.entries);history.commit(editCollection(source,history.value,{type:'add',id:'card-2'}));assert.equal(history.undo().length,1);assert.equal(history.redo().length,2);
});
test('all configured examples use the existing record/addon public JSON contract',()=>{
 for(const builder of Object.values(COLLECTION_BUILDER_EXAMPLES)){
  const record=recordDetails({fields:[],values:{},builder}),manifest=validateManifest({version:1,features:[{id:'builder',type:'panel',catalogId:'workspace-panels-3',title:'Collection',text:'',placement:'floating',record}]});
  assert.deepEqual(validateManifest(JSON.stringify(manifest)),manifest);assert.equal(evaluateCollection(record.builder).units,1);
 }
});
