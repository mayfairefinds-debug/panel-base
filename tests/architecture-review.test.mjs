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

test('reviewer CLI checks real committed candidates from a separate clean trusted checkout', async () => {
 const {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,rmSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const {join,dirname}=await import('node:path');
 const {fileURLToPath}=await import('node:url');
 const {execFileSync,spawnSync}=await import('node:child_process');
 const fixture=mkdtempSync(join(tmpdir(),'panel-base-review-'));
 const trustedDir=join(fixture,'trusted'),candidateDir=join(fixture,'candidate');
 const original=fileURLToPath(new URL('../',import.meta.url));
 // Isolated local Git configuration; no remotes, hooks, credentials or user checkout writes.
 const env={...process.env,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:join(fixture,'empty-config')};
 for(const key of Object.keys(env))if(/^GIT_(?:DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|CONFIG_COUNT|CONFIG_KEY_\d+|CONFIG_VALUE_\d+|CONFIG_PARAMETERS)$/.test(key))delete env[key];
 writeFileSync(env.GIT_CONFIG_GLOBAL,'');
 const git=(dir,...args)=>execFileSync('git',['-c','core.hooksPath='+join(fixture,'no-hooks'),'-c','commit.gpgsign=false',...args],{cwd:dir,env,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const write=(dir,path,data)=>{const dest=join(dir,path);mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,data);};
 const commit=(message)=>{git(candidateDir,'add','-A');git(candidateDir,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m',message);return git(candidateDir,'rev-parse','HEAD');};
 try{
  mkdirSync(trustedDir);
  git(trustedDir,'init','-q');
  for(const path of ['scripts/review-architecture.mjs','scripts/check-architecture.mjs','dist/capability-catalog.js','dist/checklist.js','dist/extensions.js']){
   const dest=join(trustedDir,path);mkdirSync(dirname(dest),{recursive:true});copyFileSync(join(original,path),dest);
  }
  write(trustedDir,'package.json',JSON.stringify({type:'module'}));
  const baseline={version:1,sourceCommit:'synthetic fixture',paths:['dist/capability-catalog.js','dist/checklist.js','dist/extensions.js'],identities:[]};
  write(trustedDir,'tests/architecture-baseline.json',JSON.stringify(baseline));
  write(trustedDir,'dist/core/existing.js','export const value = 1;\n');
  write(trustedDir,'tests/example.test.mjs','// synthetic evidence path\n');
  git(trustedDir,'add','-A');git(trustedDir,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','Trusted fixture');
  const trusted=git(trustedDir,'rev-parse','HEAD');
  git(trustedDir,'worktree','add','--detach',candidateDir,trusted);
  function review(candidate,evidencePath){
   const result=spawnSync(process.execPath,[join(trustedDir,'scripts/review-architecture.mjs'),trusted,candidate,...(evidencePath?[evidencePath]:[])],{cwd:trustedDir,env,encoding:'utf8',timeout:15000});
   assert.ifError(result.error);
   assert(result.stdout.trim(),result.stderr);
   return {status:result.status,report:JSON.parse(result.stdout)};
  }
  write(candidateDir,'dist/core/existing.js','export const value = 2;\n');
  const ordinary=commit('Ordinary existing module correction');
  const clean=review(ordinary);assert.equal(clean.status,0);assert.deepEqual(clean.report.violations,[]);
  write(candidateDir,'dist/core/new.js','export const newValue = 1;\n');
  const extension=commit('New reusable source');
  const missing=review(extension);assert.equal(missing.status,1);assert.deepEqual(missing.report.reuseTargets,['dist/core/new.js']);assert(missing.report.reuseIssues.length);
  const receipt=join(fixture,'receipt.json');
  writeFileSync(receipt,JSON.stringify({trusted,candidate:extension,decisions:[{paths:['dist/core/new.js'],classification:'new',requirement:'Fixture requirement',query:'fixture query',rationale:'Fixture rationale',gap:'Fixture gap',consideredIds:[],inspectedPaths:['dist/core/existing.js'],testPaths:['tests/example.test.mjs']}]}));
  const evidenced=review(extension,receipt);assert.equal(evidenced.status,1);assert.deepEqual(evidenced.report.reuseIssues,[]);
  write(candidateDir,'dist/unapproved.html','<!doctype html>\n');
  write(candidateDir,'tests/architecture-baseline.json',JSON.stringify({...baseline,paths:[...baseline.paths,'dist/unapproved.html']}));
  write(candidateDir,'scripts/review-architecture.mjs','throw Error("Candidate must never execute");\n');
  write(candidateDir,'dist/core/existing.js','document.body.append(document.createElement("div"));\n');
  const attack=commit('Candidate attempts to bless entry and replace reviewer');
  const blocked=review(attack);assert.equal(blocked.status,1);assert(blocked.report.violations.includes('Expanded entry baseline: dist/unapproved.html'));assert(blocked.report.review.includes('scripts/review-architecture.mjs'));assert(blocked.report.mountCandidates.includes('dist/core/existing.js'));
  assert.equal(git(trustedDir,'status','--porcelain'),'');
  write(trustedDir,'untracked.txt','dirty reviewer');
  const dirty=spawnSync(process.execPath,[join(trustedDir,'scripts/review-architecture.mjs'),trusted,ordinary],{cwd:trustedDir,env,encoding:'utf8',timeout:15000});
  assert.ifError(dirty.error);assert.notEqual(dirty.status,0);assert.match(dirty.stderr,/must be clean/);
 }finally{rmSync(fixture,{recursive:true,force:true});}
});

test('documentation routing owners require independent review',()=>{
 const paths=['docs/SYSTEMS.md','docs/LAYERED-KIT.md','docs/ATOM-CAPABILITIES.md','docs/VERIFICATION.md','docs/STATUS.md'];
 assert.deepEqual(reviewPolicy(old,old,paths).review,paths.slice(0,4).sort());
});
