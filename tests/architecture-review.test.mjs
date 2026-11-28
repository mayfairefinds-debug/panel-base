import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewPolicy,reviewCommits,reuseTargets,reuseIssues,mountCandidates,assertTrustedCheckout,committedTreeEntries} from '../scripts/review-architecture.mjs';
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

test('reuse review detects new reusable sources and registry edits, not ordinary existing source fixes',()=>{
 assert.deepEqual(reuseTargets(['dist/core/new.js','tests/new.test.mjs','dist/merchant/new.js'],['dist/core/existing.js','dist/extensions.js']),['dist/core/new.js','dist/extensions.js']);
 assert.deepEqual(reuseTargets([],['dist/core/existing.js']),[]);
});
test('reuse evidence is revision-bound and checks existing references and complete coverage',()=>{
 const targets=['dist/core/new.js'];
 const context={trusted:'base',candidate:'head',knownIds:['existing'],baseFiles:['dist/core/old.js'],candidateFiles:['tests/new.test.mjs',...targets]};
 const decision={paths:targets,classification:'new',requirement:'Calculate supplied values',query:'value calculation',rationale:'Existing owner has incompatible input',gap:'No compatible contract',consideredIds:['existing'],inspectedPaths:['dist/core/old.js'],testPaths:['tests/new.test.mjs']};
 const receipt={trusted:'base',candidate:'head',decisions:[decision]};
 assert.deepEqual(reuseIssues(targets,receipt,context),[]);
 assert(reuseIssues(targets,{...receipt,candidate:'wrong'},context).length);
 assert(reuseIssues(targets,{...receipt,decisions:[{...decision,consideredIds:['invented']}]},context).length);
 assert(reuseIssues(targets,{...receipt,decisions:[{...decision,gap:''}]},context).length);
 assert(reuseIssues(targets,{...receipt,decisions:[{...decision,classification:'compose',consideredIds:[]}]},context).length);
 assert(reuseIssues(targets,{...receipt,decisions:[{...decision,testPaths:['tests/missing.test.mjs']}]},context).length);
 assert(reuseIssues(targets,{...receipt,decisions:[]},context).length);
});

test('changed mount sites are review candidates even in existing files',()=>{
 const diff=['+++ b/dist/core/existing.js','+const x = new PanelWorkspace(root);','+++ b/dist/app.js','+document.body.append(panel);','+++ b/dist/components/panels.js','+customElements.define("new-panel",NewPanel);','+++ b/dist/core/format.js','+export const formatValue = v => String(v);','+++ b/tests/demo.test.mjs','+document.body.append(node);'].join('\n');
 assert.deepEqual(mountCandidates(diff),['dist/app.js','dist/components/panels.js','dist/core/existing.js']);
});
test('mount scan does not confuse removed lines with added operations',()=>{
 assert.deepEqual(mountCandidates('+++ b/dist/app.js\n-document.body.append(node);\n+node.remove();'),[]);
});

test('reviewer checkout must be the exact trusted revision and clean',()=>{
 assert.doesNotThrow(()=>assertTrustedCheckout('trusted','trusted',''));
 assert.throws(()=>assertTrustedCheckout('trusted','candidate',''),/HEAD must equal/);
 assert.throws(()=>assertTrustedCheckout('trusted','trusted',' M scripts/review-architecture.mjs'),/must be clean/);
 assert.throws(()=>assertTrustedCheckout('trusted','trusted','?? evidence.json'),/must be clean/);
});
test('committed tree parser retains file modes and unusual path characters',()=>{
 const hash='a'.repeat(40);
 const raw='100644 blob '+hash+'\tdist/app.js\0'+'120000 blob '+hash+'\tdist/odd name.js\0';
 assert.deepEqual(committedTreeEntries(raw),[{mode:'100644',type:'blob',path:'dist/app.js'},{mode:'120000',type:'blob',path:'dist/odd name.js'}]);
 assert.throws(()=>committedTreeEntries('bad record\0'),/Malformed/);
});
