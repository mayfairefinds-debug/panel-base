import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { validateManifest, installSnippet, MAX_MANIFEST_BYTES, INSTALLABLE } from '../dist/embed/manifest.js';
import { embedFiles, packageEmbed, scopedTokens, scopedRecordStyles } from '../scripts/package-embed.mjs';
import { resolveCapabilities } from '../dist/capability-catalog.js';
import { RECORD_EXAMPLES } from '../dist/presets/record-examples.js';
import { collectionCompletion } from '../dist/core/collection-completion.js';
const example = JSON.parse(await readFile(new URL('../dist/embed/example.json', import.meta.url), 'utf8'));
test('addon owner references validate nested geometry and reject missing/self/circular owners atomically',()=>{
  const feature=(id,owner)=>({...example.features[0],id,...(owner?{owner:{featureId:owner,span:{unit:'ratio',value:.5},depth:90}}:{})});
  const manifest={version:1,features:[feature('nested','child'),feature('child','root'),{...feature('root'),type:'panel',placement:'floating'}]};
  const normalized=validateManifest(manifest);assert.deepEqual(validateManifest(JSON.stringify(normalized)),normalized);assert.equal(normalized.features[0].owner.direction,'outward');
  for(const owner of ['nested','missing'])assert.throws(()=>validateManifest({...manifest,features:[feature('nested',owner),...manifest.features.slice(1)]}));
  assert.throws(()=>validateManifest({...manifest,features:[feature('nested','child'),feature('child','nested')]}));
  assert.throws(()=>validateManifest({...manifest,features:[{...feature('root','child'),type:'panel',placement:'floating'},feature('child')]}));
  assert.throws(()=>validateManifest({...manifest,features:[{...feature('root','child'),owner:{featureId:'child',direction:'auto'}},feature('child')]}));
});
test('public manifest roundtrip copies data and bounds config', () => {
  const config = validateManifest(example);
  assert.deepEqual(validateManifest(JSON.stringify(config)), config);
  config.features[0].text = 'changed'; assert.notEqual(config.features[0].text, example.features[0].text);
  for (const patch of [{version:2}, {theme:'invalid'}, {features:[]}, {features:Array(9).fill(example.features[0])}, {credentials:'secret'}]) assert.throws(() => validateManifest({...example,...patch}));
  for (const patch of [{id:'__proto__'}, {catalogId:'unknown'}, {placement:'bar'}, {title:''}, {text:'x'.repeat(8001)}, {html:'<script>'}, {links:[{label:'Unsafe',url:'javascript:alert(1)'}]}, {links:[{label:'Unsafe',url:'https://secret@example.com'}]}]) assert.throws(() => validateManifest({...example,features:[{...example.features[0],...patch}]}));
  assert.throws(() => validateManifest({...example,features:[example.features[0],example.features[0]]}));
  assert.throws(() => validateManifest(' '.repeat(MAX_MANIFEST_BYTES + 1)));
  assert.throws(() => validateManifest({...example,features:[{...example.features[0],placement:'floating'}]}));
  assert.throws(() => validateManifest(Object.create({version:1})));
});
test('snippet uses HTTPS, escapes HTML attributes, and rejects credentials', () => {
  const snippet=installSnippet({loaderURL:'https://cdn.example/0.7.0/embed/loader.js',manifestURL:'https://site.example/config.json?a=1&b=2'});
  assert.match(snippet, /type="module"/); assert.match(snippet, /&amp;b=2/);
  for (const url of ['http://site.example/a','//site.example/a','javascript:alert(1)','https://user:pass@site.example/a']) assert.throws(() => installSnippet({loaderURL:url,manifestURL:'https://site.example/a'}));
});
test('embed closure is public, deterministic, and derives isolated canonical tokens', async () => {
  const files=await embedFiles();
  for (const path of files.keys()) assert(!/(merchant|supabase|app\.js|startup|library-demos|server|delivery|\.env)/.test(path),path);
  assert(files.has('components/panels.js')); assert(files.has('components/workspace.js')); assert(files.has('atoms/atoms.css'));
  const canonical=await readFile(new URL('../dist/tokens.css',import.meta.url),'utf8');
  assert.equal(files.get('embed/tokens.css').toString(),scopedTokens(canonical));
  assert.equal(await readFile(new URL('../dist/embed/tokens.css',import.meta.url),'utf8'),scopedTokens(canonical));
  assert(!files.get('embed/tokens.css').toString().includes(':root'));
  const styles=scopedRecordStyles(await readFile(new URL('../dist/library.css',import.meta.url),'utf8'));
  assert.equal(files.get('embed/record.css').toString(),styles);
  assert.equal(await readFile(new URL('../dist/embed/record.css',import.meta.url),'utf8'),styles);
  assert(styles.includes('@scope ([data-record-details])'));
  assert(!styles.includes('@import'));
  assert(!files.has('library.css')); 
  const root=await mkdtemp(join(tmpdir(),'embed-package-'));
  try {
    const first=await packageEmbed({output:root}),bytes=await readFile(first.zip),second=await packageEmbed({output:root});
    assert.deepEqual(first,second); assert.deepEqual(bytes,await readFile(second.zip));
    const manifest=JSON.parse(await readFile(join(root,first.version,'checksums.json'),'utf8'));
    assert.equal(manifest.files.length,files.size);
    for(const entry of manifest.files) assert.equal(entry.sha256,createHash('sha256').update(await readFile(join(root,first.version,entry.path))).digest('hex'));
    assert(!files.has('embed/example-private.json'));
  } finally { await rm(root,{recursive:true,force:true}); }
});

test('public embed source has no durable data store or business data transport', async () => {
  for (const name of ['loader','runtime','host','manifest']) {
    const source=await readFile(new URL(`../dist/embed/${name}.js`,import.meta.url),'utf8');
    assert(!/localStorage|sessionStorage|indexedDB|sendBeacon|document\.cookie/.test(source));
  }
});

test('discovery to existing public configuration preserves capability and host boundaries',()=>{
 const housing=resolveCapabilities('workspace-panels-3',{installable:INSTALLABLE}).results[0];
 const completion=resolveCapabilities('missing cards',{installable:INSTALLABLE}).results[0];
 assert.equal(housing.hostAdmission,'listed');
 assert(housing.installTypes.includes('flyout'));
 assert.equal(completion.id,'extension-collection-completion');
 assert.equal(completion.hostAdmission,'not_listed');
 assert(completion.references.some(ref=>ref.path==='docs/COLLECTION-COMPLETION.md'));
 // A composed record dependency is not a separately installable public factory.
 const sample=RECORD_EXAMPLES.find(item=>item.id==='card');
 const source=structuredClone(example);
 source.features[0].catalogId=housing.id;
 source.features[0].record={fields:sample.record.fields,values:sample.record.values,completion:sample.record.completion};
 const before=structuredClone(source);
 const config=validateManifest(source);
 assert.deepEqual(source,before);
 assert.deepEqual(validateManifest(JSON.stringify(config)),config);
 const result=collectionCompletion(config.features[0].record.completion);
 assert.equal(result.completed,2);
 assert.equal(result.total,3);
 assert.deepEqual(result.missing.map(item=>item.id),['sample-card-002']);
 assert.deepEqual(result.unrelated.map(item=>item.id),['sample-card-unrelated']);
 const other=structuredClone(source);
 other.features[0].record.completion={label:'Equipment coverage',targets:['tool-a','tool-b'],present:['tool-a']};
 assert.equal(collectionCompletion(validateManifest(other).features[0].record.completion).ratio,.5);
 const unsupported=structuredClone(source);
 unsupported.features[0].catalogId=completion.id;
 assert.throws(()=>validateManifest(unsupported),/not installable/);
 const invalid=structuredClone(source);
 invalid.features[0].record.completion={label:'Invalid quantity',mode:'quantity',targets:[{id:'a',quantity:-1}],present:[]};
 assert.throws(()=>validateManifest(invalid),/Quantities/);
 assert.equal(collectionCompletion(config.features[0].record.completion).completed,2);
});
