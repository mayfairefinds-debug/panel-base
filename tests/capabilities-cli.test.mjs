import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {capabilitiesCommand} from '../scripts/capabilities.mjs';
import {resolveCapabilities,capabilityReferences} from '../dist/capability-catalog.js';
import {INSTALLABLE} from '../dist/embed/manifest.js';
const cli=fileURLToPath(new URL('../scripts/capabilities.mjs',import.meta.url));
test('CLI delegates search and host policy to shared functions',()=>{
 assert.deepEqual(capabilitiesCommand(['search','deck builder']),resolveCapabilities('deck builder'));
 assert.deepEqual(capabilitiesCommand(['search','flyout','--host','embed','--limit','2']),resolveCapabilities('flyout',{installable:INSTALLABLE,limit:2}));
 assert.deepEqual(capabilitiesCommand(['inspect','workspace-panels-3','--host','embed']),resolveCapabilities('workspace-panels-3',{installable:INSTALLABLE,limit:1}));
 assert.deepEqual(capabilitiesCommand(['refs','extension-collection-builder']),{references:capabilityReferences(['extension-collection-builder'])});
});
test('CLI rejects unknown IDs, unsupported hosts and invalid or repeated options',()=>{
 for(const args of [['inspect','deck builder'],['search','x','--host','merchant'],['search','x','--limit','0'],['search','x','--layer','invented'],['search','x','--limit','2','--limit','3'],['refs'],['search']])assert.throws(()=>capabilitiesCommand(args));
 assert.equal(capabilitiesCommand(['search','zz-no-such-capability']).status,'no_match');
});
test('CLI process emits JSON on stdout and errors separately',()=>{
 const result=JSON.parse(execFileSync(process.execPath,[cli,'search','missing cards','--limit','1'],{encoding:'utf8'}));
 assert.equal(result.results[0].id,'extension-collection-completion');
 const invalid=spawnSync(process.execPath,[cli,'inspect','not-an-id'],{encoding:'utf8'});
 assert.equal(invalid.status,1);
 assert.equal(invalid.stdout,'');
 assert.match(invalid.stderr,/Unknown canonical capability ID/);
});
