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

test('documentation entry points inherit the root contract and route to existing files',async()=>{
 const {readFile,lstat}=await import('node:fs/promises');
 const {resolve,dirname,relative,isAbsolute}=await import('node:path');
 const {fileURLToPath}=await import('node:url');
 const root=fileURLToPath(new URL('../',import.meta.url));
 const owners=['PANELBASE.md','AGENTS.md','README.md','docs/START-HERE.md','docs/ARCHITECTURE.md','docs/SYSTEMS.md','docs/USE-CASE-DEVELOPMENT.md','docs/LAYERED-KIT.md','docs/CREATING-ATOMS.md','docs/BUILDING-TOOLS.md','docs/ATOM-CAPABILITIES.md','docs/FEATURE-CONTRACT.md','docs/UNIVERSAL-EMBED.md','docs/VERIFICATION.md',
  ...["PROGRAMS","PANELS-FLYOUTS","PANEL-OWNERSHIP","PANEL-GROUPS","PANEL-SETTINGS","ATOMS","KIT-API","COMPONENTS","CONNECTORS","RECORD-DETAILS","COLLECTIONS","INPUT-INFORMATION","INFORMATION","PLATFORM-SITES","MARKETPLACE-ARCHITECTURE","MERCHANTS-SQUARE","SHOPIFY-THEME","DISTRIBUTION","COLLECTION-BUILDER","COLLECTION-COMPLETION","LIST-MATCHING","RECORD-COMPARISON","RELATED-RECORDS","IMAGE-INSPECTION","PUBLIC-SHARING","HOVER-PANELS","ATOM-API","PERIPHERALS","NOTE-WIDGET","PROGRAM-NOTES","MAYFAIRE-FIRE","STOREFRONT","PUBLISHING","SEO","WORKSPACE-CONNECTIONS","INVENTORY","QUEUE","SHOWS","ITEM-VIEWER","MONETIZATION","PROFILE-COMMUNICATIONS","CACHE-AND-SESSION-SECURITY","PERSISTENT-LOGIN","MERCHANT-BILLING","PAID-DOWNLOADS","DOWNLOAD-LINK","SHOPIFY-PRODUCT","WORKFLOW-MIGRATION","COMPOSABLE-WORKSPACE-DIRECTION","PANEL-BASE-UNIVERSAL-EMBED-PLAN","DEVELOPMENT-PULSE","CAPABILITY-QUEUE"].map(name=>'docs/'+name+'.md')];
 const primary=await readFile(resolve(root,owners[0]),'utf8');
 assert(Buffer.byteLength(primary)<=8192,'Root contract must remain concise; move detailed rules into their owning contract');
 for(const heading of ['Universal contract','Configuration families','Documentation authority'])assert(primary.includes('## '+heading),'Missing root section: '+heading);
 for(const path of owners){
  const file=resolve(root,path),source=await readFile(file,'utf8');
  const links=[...source.matchAll(/\[[^\]\n]+\]\((?:<([^>\n]+)>|([^\s)]+))\)/g)].map(m=>m[1]||m[2]);
  const local=links.filter(link=>!/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(link)).map(link=>resolve(dirname(file),decodeURIComponent(link.split('#')[0])));
  if(path!=='PANELBASE.md')assert(local.includes(resolve(root,'PANELBASE.md')),path+' lacks root contract link');
  // Validate only the inherited root routing table and first paragraph of subordinate owners.
  const routing=path==='PANELBASE.md'?source:source.split('\n').slice(0,4).join('\n');
  for(const match of routing.matchAll(/\[[^\]\n]+\]\((?:<([^>\n]+)>|([^\s)]+))\)/g)){
   const link=match[1]||match[2];if(/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(link))continue;
   const target=resolve(dirname(file),decodeURIComponent(link.split('#')[0])),rel=relative(root,target);
   assert(rel&&!rel.startsWith('..')&&!isAbsolute(rel),path+' routes outside repository: '+link);
   assert((await lstat(target)).isFile(),path+' routes to nonregular file: '+link);
  }
 }
 assert(Buffer.byteLength(await readFile(resolve(root,'AGENTS.md'),'utf8'))<=8192,'Keep mandatory development instructions concise');
});
