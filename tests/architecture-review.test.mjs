import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewPolicy,reviewCommits} from '../scripts/review-architecture.mjs';
const old={version:1,sourceCommit:'pinned',paths:['a','b'],identities:[{id:'a',name:'A'}]};
test('review allows ordinary reusable code but flags guardrail edits',()=>{
 assert.deepEqual(reviewPolicy(old,old,['dist/core/new.js']),{review:[],violations:[]});
 assert.deepEqual(reviewPolicy(old,old,['tests/layers.test.mjs','tests/architecture-review.test.mjs','scripts/review-architecture.mjs','package.json']),{review:['package.json','scripts/review-architecture.mjs','tests/architecture-review.test.mjs','tests/layers.test.mjs'],violations:[]});
});
test('review detects baseline expansion and frozen evidence edits',()=>{
 assert.deepEqual(reviewPolicy(old,{...old,paths:['a']},['tests/architecture-baseline.json']),{review:['tests/architecture-baseline.json'],violations:[]});
 assert.deepEqual(reviewPolicy(old,{...old,paths:['a','c'],identities:[]},[]).violations,['Expanded entry baseline: c','Frozen identity evidence changed']);
});
test('review rejects symbolic revisions and option injection',()=>{
 assert.throws(()=>reviewCommits('main','--help'),/exact lowercase commit SHAs/);
});
