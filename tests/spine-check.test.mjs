import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateSpine} from '../scripts/spine-check.mjs';
const spine=await readFile(new URL('../docs/SPINE.md',import.meta.url),'utf8');
test('current spine routes resolve',async()=>assert.deepEqual(await validateSpine(spine),[]));
test('duplicate work ID is rejected',async()=>{const row=spine.split('\n').find(l=>l.startsWith('| CTX |'));const errors=await validateSpine(spine.replace(row,row+'\n'+row),{exists:async()=>true});assert.ok(errors.some(e=>e.includes('duplicate work ID')));});
test('broken local route is rejected',async()=>{const errors=await validateSpine(spine.replace('(FEATURE-CONTRACT.md)','(missing-contract.md)'));assert.ok(errors.some(e=>e.includes('missing-contract.md')));});
test('unsubstantiated verified claim is rejected',async()=>{const row=spine.split('\n').find(l=>l.startsWith('| FC |'));const errors=await validateSpine(spine.replace(row,row.replace('| Planned |','| Verified |')),{exists:async()=>true});assert.ok(errors.some(e=>e.includes('lacks revision')));});
