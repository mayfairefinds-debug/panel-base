import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile,readdir} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createBaseServer,isBaseAsset} from '../apps/panel-base/serve.mjs';
import {createMerchantServer} from '../apps/merchant-corner/serve.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
async function listen(server){server.listen(0,'127.0.0.1');await once(server,'listening');return `http://127.0.0.1:${server.address().port}`;}
const close=server=>new Promise(resolve=>server.close(resolve));

test('Panel Base runs without Merchant routes, configuration or private assets',async()=>{
 const server=createBaseServer(),origin=await listen(server);
 try{
  const page=await fetch(origin+'/');assert.equal(page.status,200);assert((await page.text()).includes('Base / Workspace'));
  for(const path of ['/merchant.html','/merchant/config.js','/merchant/workspace.js','/merchant-checks.html','/browser-proof-checks.js','/api/merchant/auth/session','/.local/merchant-session.key','/supabase/config.toml']){
   const response=await fetch(origin+path);assert.equal(response.status,404,path);assert.equal(response.headers.get('set-cookie'),null);
  }
  const module=await fetch(origin+'/components/workspace.js',{method:'HEAD'});assert.equal(module.status,200);assert.equal(await module.text(),'');assert(module.headers.get('content-type').includes('javascript'));assert.equal(module.headers.get('cache-control'),'no-store');
  assert.equal((await fetch(origin+'/index.html',{method:'POST'})).status,405);
  assert.notEqual((await fetch(origin+'/core/..%2f..%2fAGENTS.md')).status,200);
 }finally{await close(server);}
});

test('Merchant has its own entry, retains its API/session origin and consumes shared kit assets',async()=>{
 let providerCalls=0;const server=createMerchantServer({config:{url:'https://fixture.supabase.co',key:'fixture-public'},authSessionStore:{read:async()=>[],write:async()=>{}},fetchImpl:async()=>{providerCalls++;throw Error('Unexpected provider request');}}),origin=await listen(server);
 try{
  for(const path of ['/','/index.html','/merchant.html']){const response=await fetch(origin+path);assert.equal(response.status,200);assert((await response.text()).includes('Merchant’s Square'));assert(response.headers.get('content-security-policy').includes('wss://fixture.supabase.co'));}
  for(const path of ['/app.js','/startup.js','/library.html','/notes.html','/api/local-recognition'])assert.equal((await fetch(origin+path)).status,404,path);
  assert.equal(await (await fetch(origin+'/components/workspace.js')).text(),await readFile(resolve(root,'dist/components/workspace.js'),'utf8')); assert.equal((await fetch(origin+'/merchant/startup.js')).status,200);
  assert.equal((await fetch(origin+'/api/merchant/items?view=queue&offset=0',{headers:{'X-Mayfaire':'1'}})).status,401);
  const session=await fetch(origin+'/api/merchant/auth/session',{method:'POST',headers:{Origin:origin,'X-Mayfaire':'1','Content-Type':'application/json'},body:'{}'});
  assert.equal(session.status,200);assert.deepEqual(await session.json(),{session:null});assert.equal(session.headers.get('cache-control'),'no-store');assert.equal(providerCalls,0);
 }finally{await close(server);}
});

test('Base program and reusable kit cannot transitively import Merchant application code',async()=>{
 const seen=new Set();
 async function visit(file){
  if(seen.has(file))return;seen.add(file);const path=relative(root,file).replaceAll('\\','/');
  assert(!/^(dist\/merchant\/|server\/merchant\/|apps\/merchant-corner\/|supabase\/)/.test(path),`Base imports Merchant code: ${path}`);
  const source=await readFile(file,'utf8');
  const imports=[...source.matchAll(/\b(?:import|export)\s+(?:[^;'"\n]*?\sfrom\s*)?['"](\.[^'"]+)['"]|\bimport\s*\(\s*['"](\.[^'"]+)['"]/g)];
  for(const match of imports){const target=resolve(dirname(file),(match[1]||match[2]).split('?')[0]);if(/\.(?:js|mjs)$/.test(target))await visit(target);}
 }
 await visit(resolve(root,'serve.mjs'));
 for(const file of await readdir(resolve(root,'dist')))if(file.endsWith('.js')&&isBaseAsset('/'+file))await visit(resolve(root,'dist',file));
 for(const folder of ['core','platform','atoms','display','charts','components','effects','presets']){
  for(const file of await readdir(resolve(root,'dist',folder)))if(file.endsWith('.js'))await visit(resolve(root,'dist',folder,file));
 }
 assert(seen.size>100,'Base dependency guard did not inspect the shared modules');
});
