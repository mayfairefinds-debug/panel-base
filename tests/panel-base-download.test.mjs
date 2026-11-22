import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{DOWNLOAD_PATH} from '../deployment/panel-base-download.mjs';
const hash='a'.repeat(64),bytes=new Uint8Array([80,75,3,4]);
const manifest={product:'Panel Base',version:'0.7.0',contentHash:hash,archives:[{kind:'starter',key:`releases/${hash}/panel-base-starter.zip`,bytes:4,sha256:'b'.repeat(64)}]};
function fixture(value=manifest){
 const reads=[];
 const file={size:4,httpEtag:'"fixture"',get body(){return new Response(bytes).body;}};
 return {reads,env:{RELEASES:{async get(key){reads.push(['get',key]);return key==='latest.json'?{size:500,json:async()=>value}:file;},async head(key){reads.push(['head',key]);return file;}}}};
}
const request=(path=DOWNLOAD_PATH,method='GET')=>new Request('https://panel-base.site'+path,{method});
test('download streams the current starter with correct browser download headers',async()=>{
 const {env,reads}=fixture(),response=await worker.fetch(request(),env);
 assert.equal(response.status,200);assert.deepEqual(new Uint8Array(await response.arrayBuffer()),bytes);
 assert.equal(response.headers.get('content-type'),'application/zip');assert.equal(response.headers.get('content-disposition'),'attachment; filename="panel-base-0.7.0-starter.zip"');
 assert.equal(response.headers.get('cache-control'),'no-store');assert.match(response.headers.get('x-robots-tag'),/noindex/);
 assert.deepEqual(reads,[['get','latest.json'],['get',manifest.archives[0].key]]);
});
test('HEAD reads metadata without streaming the ZIP; unrelated routes and methods cannot access objects',async()=>{
 const {env,reads}=fixture(),response=await worker.fetch(request(DOWNLOAD_PATH,'HEAD'),env);
 assert.equal(response.status,200);assert.equal(await response.text(),'');assert.equal(response.headers.get('content-length'),'4');
 assert.equal(reads[1][0],'head');reads.length=0;
 for(const path of ['/downloads/latest.json','/downloads/../latest.json','/merchant.html'])assert.equal((await worker.fetch(request(path),env)).status,404);
 assert.equal((await worker.fetch(request(DOWNLOAD_PATH,'POST'),env)).status,405);assert.equal(reads.length,0);
});
test('malformed pointers and missing archives fail without exposing private keys',async()=>{
 for(const invalid of [{...manifest,contentHash:'../other'},{...manifest,archives:[{...manifest.archives[0],key:'private.json'}]},{...manifest,archives:[]},{...manifest,archives:[{...manifest.archives[0],bytes:5}]}]){
  const {env}=fixture(invalid),response=await worker.fetch(request(),env);assert.equal(response.status,503);assert.doesNotMatch(await response.text(),/private\.json|releases\//);
 }
 const {env}=fixture();env.RELEASES.get=async()=>null;assert.equal((await worker.fetch(request(),env)).status,503);
});
test('the stable URL resolves a newly published pointer on the next request',async()=>{
 const {env,reads}=fixture(),next={...manifest,contentHash:'c'.repeat(64),archives:[{...manifest.archives[0],key:`releases/${'c'.repeat(64)}/panel-base-starter.zip`}]};
 const original=env.RELEASES.get;let current=manifest;
 env.RELEASES.get=async key=>key==='latest.json'?{size:500,json:async()=>current}:original(key);
 assert.equal((await worker.fetch(request(),env)).headers.get('x-panel-base-release'),hash);current=next;
 assert.equal((await worker.fetch(request(),env)).headers.get('x-panel-base-release'),next.contentHash);assert.equal(reads.at(-1)[1],next.archives[0].key);
});
