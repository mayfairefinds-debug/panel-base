import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Guard against registering a new panel with the workspace controller but
// forgetting to attach it to the DOM, which makes menu actions appear inert.
// Browser interaction acceptance is still a separate check.
test('Merchant atom lab is both owned and mounted before Tools can open it',async()=>{
 const source=await readFile(new URL('../dist/merchant/workspace.js',import.meta.url),'utf8');
 assert.match(source,/const capabilityPanel\s*=\s*element\('base-panel'/);
 assert.match(source,/businessPanels\s*=\s*\[[^\]]*capabilityPanel\]/);
 const mounts=[...source.matchAll(/\broot\.append\(([^;]+)\);/g)].map(match=>match[1]);
 assert(mounts.some(args=>/\bcapabilityPanel\b/.test(args)),'The lab panel must be attached to root before interaction');
 assert.match(source,/tool\('Atom capability lab',\s*\(\)\s*=>\s*\{open\(capabilityPanel\)/);
});
