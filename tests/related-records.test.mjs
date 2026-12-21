import test from 'node:test';
import assert from 'node:assert/strict';
import {relatedRecords,projectRelated} from '../dist/core/related-records.js';
import {recordDetails} from '../dist/core/record-details.js';
import {validateManifest} from '../dist/embed/manifest.js';
import {RELATED_RECORD_EXAMPLES} from '../dist/presets/related-record-examples.js';
const source=RELATED_RECORD_EXAMPLES.card;
test('supplied order wins over ranks; repeated targets retain every reason/rank and duplicate index',()=>{
 const before=structuredClone(source),result=projectRelated(source);
 assert.deepEqual(result.rows.map(row=>row.id),['card-2','card-3']);
 assert.deepEqual(result.rows[0].relationships.map(link=>link.rank),[2,0]);
 assert.deepEqual(result.rows[0].relationships.map(link=>link.index),[0,2]);
 assert.equal(result.rows[0].relationships[1].reason,'Additional supplied relationship evidence');
 assert.equal(result.diagnostics.duplicates[0].firstIndex,0);assert.equal(result.counts.relationships,3);
 assert.deepEqual(source,before);assert(Object.isFrozen(result.rows[0].relationships[0]));
});
test('unknown endpoints and self-links are reported separately and never become related targets',()=>{
 const result=projectRelated(source);assert.equal(result.state,'partial');
 assert.deepEqual(result.diagnostics.unknown[0].missingIds,['card-unknown']);assert.equal(result.diagnostics.self[0].targetId,'card-1');
 const malformed={records:[],relationships:[{sourceId:'missing',targetId:'missing'}]};
 const unknown=projectRelated(malformed);assert.deepEqual(unknown.diagnostics.unknown[0].missingIds,['missing']);assert.equal(unknown.diagnostics.self.length,1);assert.equal(unknown.rows.length,0);
});
test('relationships are directed, business cycles are permitted and partial status is scoped to selected source',()=>{
 const reverse=projectRelated(source,'card-2');assert.equal(reverse.state,'ready');assert.deepEqual(reverse.rows.map(row=>row.id),['card-1']);
 assert.equal(reverse.partial,false);assert.equal(reverse.diagnostics.unknown.length,1);
 const empty=projectRelated(source,'card-3');assert.equal(empty.state,'empty');assert.equal(empty.rows.length,0);
});
test('no implicit source selection, name matching or source-ID normalization',()=>{
 assert.equal(projectRelated({...source,sourceId:null}).state,'unselected');
 assert.equal(projectRelated({...source,sourceId:undefined}).rows.length,0);
 assert.throws(()=>projectRelated(source,'CARD-1'));assert.throws(()=>relatedRecords({...source,sourceId:'unknown'}));
 assert.equal(projectRelated(source,null).sourceId,null);
});
test('pair diagnostics are safe for opaque IDs containing separators and prototype names',()=>{
 const records=['a|b','c','a','b|c','constructor'].map(id=>({id,label:id}));
 const result=projectRelated({records,sourceId:'a|b',relationships:[{sourceId:'a|b',targetId:'c'},{sourceId:'a',targetId:'b|c'},{sourceId:'a|b',targetId:'constructor'},{sourceId:'a|b',targetId:'c',rank:-2,reason:''}]});
 assert.equal(result.diagnostics.duplicates.length,1);assert.deepEqual(result.rows.map(row=>row.id),['c','constructor']);assert.equal(result.rows[0].relationships[1].reason,'');
});
test('projection is bounded, deeply copied and rejects malformed public fields/ranks',()=>{
 const normalized=relatedRecords(source);assert(Object.isFrozen(normalized.records[0]));assert(Object.isFrozen(normalized.relationships));
 for(const patch of [{records:[...source.records,source.records[0]]},{records:[{id:'a',label:'A',private:'secret'}]},{relationships:[{sourceId:'card-1',targetId:'card-2',rank:'1'}]},{relationships:[{sourceId:'card-1',targetId:'card-2',rank:Infinity}]},{relationships:Array(2001).fill(source.relationships[0])},{relationships:[{sourceId:'',targetId:'card-1'}]}])assert.throws(()=>relatedRecords({...source,...patch}));
});
test('all unrelated-domain fixtures use the same existing record/addon roundtrip',()=>{
 for(const related of Object.values(RELATED_RECORD_EXAMPLES)){
  const record=recordDetails({fields:[],values:{},related}),manifest=validateManifest({version:1,features:[{id:'related',type:'panel',catalogId:'workspace-panels-3',title:'Supplied related records',text:'',placement:'floating',record}]});
  assert.deepEqual(validateManifest(JSON.stringify(manifest)),manifest);assert.equal(projectRelated(record.related).rows.length,2);
 }
});
