import test from 'node:test';
import assert from 'node:assert/strict';
import { listMatching, matchList } from '../dist/core/list-matching.js';
import { recordDetails } from '../dist/core/record-details.js';
import { validateManifest } from '../dist/embed/manifest.js';
import { LIST_MATCHING_EXAMPLES } from '../dist/presets/list-matching-examples.js';
const catalog = {fields:[{key:'name', caseSensitive:false}, {key:'edition'}], items:[
  {id:'A', values:{name:'Shared', edition:'One'}},
  {id:'B', values:{name:'Shared', edition:'Two'}},
  {id:'Exact', values:{name:'A', edition:'Three'}},
]};
test('source identity precedes configured field matches; ambiguity never enters totals', () => {
  const result = matchList({...catalog, text:'2\tA\nShared\nSha\nMissing\nA'});
  assert.deepEqual(result.totals, [{id:'A',quantity:3}]);
  assert.deepEqual(result.ambiguous[0].candidateIds, ['A','B']);
  assert.deepEqual(result.unmatched.map(row => row.suggestionIds), [['A','B'],[]]);
  assert.equal(result.confirmed[0].method,'source-id'); assert.equal(result.ready,false);
});
test('explicit field tuples use AND and configured case semantics; explicit missing IDs cannot fall back', () => {
  const result = matchList({...catalog, entries:[{values:{name:'shared', edition:'Two'},quantity:4}, {values:{edition:'two'}}, {sourceId:'Shared'}]});
  assert.deepEqual(result.totals,[{id:'B',quantity:4}]); assert.equal(result.unmatched.length,2);
  assert.deepEqual(result.unmatched[1].suggestionIds,[]);
  assert.equal(matchList({...catalog,entries:[{sourceId:'a'}]}).confirmed.length,0);
});
test('text grammar keeps numeric names intact, blank line numbers and invalid lines visible', () => {
  const result = matchList({...catalog,text:'\n0\tA\n2x A\n-1\tB\n1.5\tB\n9007199254740992\tA\n2\tA\textra\n3\tB'});
  assert.deepEqual(result.invalid.map(row => row.line),[2,4,5,6,7]);
  assert.equal(result.unmatched[0].line,3); assert.equal(result.confirmed[0].line,8);
  assert.equal(matchList({...catalog,text:''}).ready,true);
});
test('bounded, immutable public projection rejects unknown fields, duplicate IDs and unsafe quantities', () => {
  const input = {...catalog,entries:[{sourceId:'A',quantity:2}]}, before=structuredClone(input);
  const config=listMatching(input), result=matchList(input); assert.deepEqual(input,before);
  assert(Object.isFrozen(config.items[0].values)); assert(Object.isFrozen(result.totals[0]));
  for (const extra of [{fields:[{key:'name',caseSensitive:'yes'}]}, {items:[...catalog.items,catalog.items[0]]}, {entries:[{values:{private:'secret'}}]}, {entries:[{sourceId:'A',quantity:0}]}, {entries:[{sourceId:'A',query:'A'}]}, {text:'x'.repeat(16001)}, {text:'\n'.repeat(200)}]) assert.throws(()=>matchList({...catalog,...extra}));
  assert.throws(()=>matchList({...catalog,entries:[{sourceId:'A',quantity:Number.MAX_SAFE_INTEGER},{sourceId:'A'}]}),RangeError);
});
test('three-domain configurations pass the existing record and addon contracts', () => {
  for (const matching of Object.values(LIST_MATCHING_EXAMPLES)) {
    const record=recordDetails({fields:[],values:{},matching});
    assert.equal(matchList(record.matching).ambiguous.length,1);
    const manifest={version:1,features:[{id:'match',catalogId:'workspace-panels-3',type:'panel',placement:'floating',title:'Match',text:'',record}]};
    assert.deepEqual(validateManifest(JSON.parse(JSON.stringify(manifest))).features[0].record.matching, matching);
  }
});
