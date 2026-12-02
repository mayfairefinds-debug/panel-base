import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateSpine,findSpineRoutes} from '../scripts/spine-check.mjs';
const spine=await readFile(new URL('../docs/SPINE.md',import.meta.url),'utf8');
test('current spine routes resolve',async()=>assert.deepEqual(await validateSpine(spine),[]));
test('duplicate work ID is rejected',async()=>{const row=spine.split('\n').find(l=>l.startsWith('| CTX |'));const errors=await validateSpine(spine.replace(row,row+'\n'+row),{exists:async()=>true});assert.ok(errors.some(e=>e.includes('duplicate work ID')));});
test('broken local route is rejected',async()=>{const errors=await validateSpine(spine.replace('(FEATURE-CONTRACT.md)','(missing-contract.md)'));assert.ok(errors.some(e=>e.includes('missing-contract.md')));});
test('unsubstantiated verified claim is rejected',async()=>{const row=spine.split('\n').find(l=>l.startsWith('| FC |'));const errors=await validateSpine(spine.replace(row,row.split('|').map((cell,i)=>i===3?' Verified ':cell).join('|')),{exists:async()=>true});assert.ok(errors.some(e=>e.includes('lacks revision')));});

const systems=await readFile(new URL('../docs/SYSTEMS.md',import.meta.url),'utf8');
test('exact owner terminology resolves without source scan',()=>{
 assert.ok(findSpineRoutes(spine,systems,'flyin').some(x=>x.kind==='term'&&x.row[1].includes('PANELS-FLYOUTS')));
 assert.ok(findSpineRoutes(spine,systems,'dataset explorer').some(x=>x.row.join(' ').includes('DATASET-EXPLORER-TOOL')));
 assert.ok(findSpineRoutes(spine,systems,'CTX-03').some(x=>x.kind==='work'&&x.row[0]==='CTX'));
 assert.ok(findSpineRoutes(spine,systems,'Scoped read cache').some(x=>x.kind==='system'));
 assert.deepEqual(findSpineRoutes(spine,systems,'unmatched nonsense'),[]);
});
