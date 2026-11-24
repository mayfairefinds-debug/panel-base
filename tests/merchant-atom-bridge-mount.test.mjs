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

test('capability inspector uses labeled icon controls with hover/focus tooltips and cleans up',async()=>{
 const source=await readFile(new URL('../dist/merchant/atom-bridge-lab.js',import.meta.url),'utf8');
 const css=await readFile(new URL('../dist/merchant/workspace.css',import.meta.url),'utf8');
 assert.match(source,/import \{ element, icon \}/);
 assert.match(source,/import \{ tooltip \}/);
 assert.match(source,/actionButton\.append\(icon\(iconName\)/);
 assert.match(source,/'aria-label':label/);
 assert.match(source,/tooltips\.push\(tooltip\(actionButton,details\)\)/);
 assert.match(source,/for\(const dispose of tooltips\)dispose\(\)/);
 assert.match(source,/group\('Item Viewer'/);
 assert.match(css,/\.merchant-capability-actions/);
 assert.match(css,/\.merchant-capability-result/);
});
