import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {isBaseAsset} from '../apps/panel-base/serve.mjs';
const root=new URL('../dist/',import.meta.url);
const read=name=>readFile(new URL(name,root),'utf8');

test('PanelBase main workspace owns separate Library, Capability and Feature panels',async()=>{
 const html=await read('index.html');
 const app=await read('app.js');
 const script=await read('feature-workspace.js');
 const ids=['feature-library','feature-capabilities','feature-host'];
 for(const id of ids){
  assert.match(html,new RegExp('<base-panel id="'+id+'"'));
  assert.match(html,new RegExp('data-open="'+id+'"'));
  assert.match(app,new RegExp("'#"+id+"'"));
 }
 assert.match(app,/mountFeatureWorkspace\(/);
 assert.match(script,/libraryPanel\.append\(root\)/);
 assert.match(script,/capabilityPanel\.append\(capabilityRoot\)/);
 assert.match(script,/featuresPanel\.append\(featureRoot\)/);
 assert.match(script,/demoFor\(original\)/);
 assert.match(script,/extensionDemo\(ext\)/);
 assert.match(script,/new FeatureHost\(/);
 assert.match(script,/new AtomCapabilityRegistry\(/);
 assert(isBaseAsset('/feature-workspace.js'));
});
test('PanelBase feature surfaces use app lifecycle and existing panel workspace',async()=>{
 const app=await read('app.js');
 const html=await read('index.html');
 const library=await read('feature-workspace.js');
 assert.match(app,/owner\?\.dispose\(\)/);
 assert.match(app,/for\(const mount of optionalMounts\)mount\.dispose\(\)/);
 assert.match(app,/new PanelWorkspace\(workspace\)/);
 assert.match(library,/host\.dispose\(\)/);
 assert.match(library,/uninstall\(\)/);
 assert.doesNotMatch(html,/iframe[^>]*feature-host-demo/i);
});

test('failure loading optional feature tooling cannot prevent core PanelBase from bootstrapping',async()=>{
 const app=await read('app.js');
 const startup=await read('startup.js');
 assert.doesNotMatch(app,/^import \{mountFeatureWorkspace\}/m);
 assert.match(app,/import\('\.\/feature-workspace\.js\?v=/);
 assert.match(app,/const featureDemand=demandMount\(/);
 assert.match(app,/status\('error',error,!retried\)/);
 assert.match(app,/if\(optionalDisposed\)return/);
 assert.match(app,/owner\?\.dispose\(\)/);
 assert.match(app,/for\(const mount of optionalMounts\)mount\.dispose\(\)/);
 assert.match(startup,/error\?\.message/);
});

test('Music extension demonstration keeps the studio behind explicit activation',async()=>{
 const demo=await read('extension-demos.js');
 assert.doesNotMatch(demo,/^import[^\n]*tools\/music\/studio\.js/m);
 assert.match(demo,/const open=button\('Open Music studio example'/);
 assert.match(demo,/await import\('\.\/tools\/music\/studio\.js'\)/);
 assert.match(demo,/if\(disposed\)return;\s*studio=createStudio\(\)/);
 assert.match(demo,/node\.replaceChildren\(\.\.\.Object\.values\(studio\.sections\)\)/);
});
