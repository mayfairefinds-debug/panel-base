import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { capabilityCatalog,filterCapabilities,BRIDGE_EXAMPLES } from '../dist/core/capability-catalog.js';
import { CHECKLIST } from '../dist/checklist.js';
import { EXTENSIONS } from '../dist/extensions.js';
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
