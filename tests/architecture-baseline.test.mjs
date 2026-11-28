import test from 'node:test';
import assert from 'node:assert/strict';
import {entryCandidate,entryChanges,baselineExpansion,catalogIssues,inspectArchitecture,identityIssues,policyChanges} from '../scripts/check-architecture.mjs';

test('new entry candidates fail without banning reusable layer modules',()=>{
 const baseline=['dist/index.html','dist/embed/loader.js','themes/base/templates/product.json'];
 const paths=[...baseline,'dist/pokemon.html','dist/core/hidden.html','dist/new-app.js','supabase/functions/new/index.ts','dist/core/reusable.js','dist/components/reusable.js'];
 assert.deepEqual(entryChanges(paths,baseline),{added:['dist/core/hidden.html','dist/new-app.js','dist/pokemon.html','supabase/functions/new/index.ts'],removed:[]});
 assert.deepEqual(entryChanges(baseline.slice(1),baseline).removed,['dist/index.html']);
 assert.equal(entryCandidate('tests/fixture.html'),false);
 assert.equal(entryCandidate('dist/components/reusable.js'),false);
});
test('baseline expansion is distinct from reduction',()=>{
 assert.deepEqual(baselineExpansion(['a','b'],['a','c','c']),['c']);
 assert.deepEqual(baselineExpansion(['a','b'],['a']),[]);
});
test('catalog identities and source references reject duplicates and missing paths',()=>{
 const entries=[{id:'a',source:'core/a.js'}];
 assert.deepEqual(catalogIssues(entries,['dist/core/a.js'],['a']),[]);
 assert.equal(catalogIssues([...entries,...entries],['dist/core/a.js'],['a']).length,1);
 assert.equal(catalogIssues(entries,[],['a','b']).length,2);
 assert.equal(catalogIssues([{id:'x',source:'../secret.js'}],['dist/../secret.js'],[]).length,1);
});
test('checkout matches candidate baseline and canonical catalog',async()=>{
 assert.deepEqual(await inspectArchitecture(),{added:[],removed:[],issues:[]});
});

test('frozen identities detect ID removal and reassignment even when count is unchanged',()=>{
 const old=[{id:'a',name:'A'},{id:'b',name:'B'}];
 assert.deepEqual(identityIssues(old,old),[]);
 assert.deepEqual(identityIssues([{id:'a',name:'B'},{id:'c',name:'A'}],old),['Changed capability identity: a','Missing frozen capability: b']);
 assert.deepEqual(identityIssues([...old,{id:'c',name:'C'}],old),[]);
});
test('independent policy comparison rejects growth and identity edits',()=>{
 const old={version:1,sourceCommit:'pinned',paths:['a','b'],identities:[{id:'a',name:'A'}]};
 assert.deepEqual(policyChanges(old,{...old,paths:['a']}),[]);
 assert.deepEqual(policyChanges(old,{...old,paths:['a','c'],identities:[]}),['Expanded entry baseline: c','Frozen identity changed: a']);
});
