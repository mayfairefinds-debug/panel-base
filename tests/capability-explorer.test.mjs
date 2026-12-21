import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { capabilityCatalog,filterCapabilities,resolveCapabilities,capabilityReferences,BRIDGE_EXAMPLES } from '../dist/capability-catalog.js';
import { CHECKLIST } from '../dist/checklist.js';
import { EXTENSIONS } from '../dist/extensions.js';
import {INSTALLABLE} from '../dist/embed/manifest.js';
import {isBaseAsset} from '../apps/panel-base/serve.mjs';

test('Capability Explorer reflects every real catalog entry without inventing remote access',()=>{
 const all=capabilityCatalog();
 assert.equal(CHECKLIST.length,194);
 assert.equal(all.length,CHECKLIST.length+EXTENSIONS.length);
 assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 assert(all.every(x=>x.remoteControl==='not_connected'&&x.availability==='component'));
 assert(all.every(x=>typeof x.source==='string'&&x.source.length>0));
 assert.equal(BRIDGE_EXAMPLES.length,3);
});
test('Capability Explorer searches and filters without mutating the kit catalog',()=>{
 const all=capabilityCatalog();
 assert.equal(filterCapabilities(all,{layer:'charts'}).length,36);
 assert(filterCapabilities(all,{query:'flyout'}).length>0);
 assert(filterCapabilities(all,{query:'zz-no-such-atom'}).length===0);
 assert.equal(filterCapabilities(all,{query:'chart',layer:'ui'}).every(x=>x.layer==='ui'),true);
 assert.equal(all.length,CHECKLIST.length+EXTENSIONS.length);
});
test('Explorer is a served PanelBase page with its own scripts and no Merchant dependency',async()=>{
 const html=await readFile(new URL('../dist/capability-explorer.html',import.meta.url),'utf8');
 const js=await readFile(new URL('../dist/capability-explorer.js',import.meta.url),'utf8');
 const library=await readFile(new URL('../dist/library.html',import.meta.url),'utf8');
 assert(isBaseAsset('/capability-explorer.html'));
 assert(isBaseAsset('/capability-explorer.js'));
 assert(isBaseAsset('/capability-explorer.css'));
 assert.match(html,/capability-explorer\.js/);
 assert.match(html,/capability-explorer\.css/);
 assert.match(library,/href="capability-explorer\.html"/);
 assert.match(js,/filterCapabilities\(/);
 assert.doesNotMatch(js,/fetch\(|merchant\/|MCP.*connect\(/i);
});

test('discovery resolves exact IDs and domain terminology without inventing capabilities',()=>{
 const all=capabilityCatalog();
 assert.equal(filterCapabilities(all,{query:'extension-collection-builder'})[0].id,'extension-collection-builder');
 assert.equal(resolveCapabilities('deck builder').results[0].id,'extension-collection-builder');
 assert.equal(resolveCapabilities('compare cards').results[0].id,'extension-record-comparison');
 assert.equal(resolveCapabilities('flyout inside flyout').results[0].id,'extension-panel-owned-flyouts');
 assert.equal(resolveCapabilities('zz-never-implemented').status,'no_match');
 assert.equal(resolveCapabilities('extension-collection-builder').status,'exact_id');
 assert.equal(resolveCapabilities('deck builder').results[0].hostAdmission,'not_evaluated');
 assert.equal(resolveCapabilities('deck builder',{installable:INSTALLABLE}).results[0].hostAdmission,'not_listed');
 assert.deepEqual(resolveCapabilities('workspace-panels-3',{installable:INSTALLABLE}).results[0].installTypes,['panel','flyout']);
 assert.throws(()=>resolveCapabilities(''),/Invalid discovery/);
});
test('capability references include existing owning contracts',async()=>{
 for(const id of ['extension-collection-builder','extension-record-comparison','extension-panel-owned-flyouts','extension-related-records']){
  const refs=capabilityReferences([id]);
  assert(refs.length>4);
  for(const ref of refs)await readFile(new URL('../'+ref.path,import.meta.url));
 }
 assert(capabilityReferences(['extension-collection-builder']).some(ref=>ref.path==='docs/COLLECTION-BUILDER.md'));
});
