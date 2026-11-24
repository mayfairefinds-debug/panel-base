import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareCloudflare,deployCloudflare,createCloudflareBundle} from '../scripts/cloudflare-release.mjs';
import worker from '../deployment/panel-base-worker.mjs';
import {verifyLive} from '../scripts/verify-live-base.mjs';

test('Cloudflare release derives the complete public manifest from the verified local release',async()=>{
 const bundle=await prepareCloudflare();
 assert.equal(bundle.release.publicFiles,Object.keys(bundle.files).length-1,'Public count excludes the release marker');
 assert.equal(Object.keys(bundle.manifest).length,Object.keys(bundle.files).length,'Every release asset is in the deployment manifest');
 assert(bundle.files['/core/atom-capabilities.js']);
 assert(bundle.files['/platform/atom-capability-adapters.js']);
 assert(bundle.files['/core/product-seo.js']);
 assert(bundle.files['/components/panel-group-tabs.js']);assert(bundle.files['/components/panel-header-tabs.js']);
 assert(bundle.files['/platform/shopify-storefront.js']);assert(bundle.files['/purchase.js']);
 assert.equal(bundle.config.hostname,'panel-base.site');
 const marker=JSON.parse(Buffer.from(bundle.files['/_base-release.json'].base64,'base64'));
 assert.equal(marker.contentHash,bundle.receipt.contentHash);
 for(const [path,asset]of Object.entries(bundle.files)){
  assert(!/merchant|supabase|\.local|session|\.env|server\//.test(path),path);
  assert.match(asset.hash,/^[a-f0-9]{32}$/);assert.equal(asset.bytes,Buffer.from(asset.base64,'base64').length);
 }
 assert.equal(bundle.metadata.observability.traces.enabled,true);
 assert.equal(bundle.metadata.assets.config.not_found_handling,'none');
 assert(!JSON.stringify(bundle).includes('CLOUDFLARE_API_TOKEN'));
});

test('publishing waits for every requested asset and never publishes on upload failure',async()=>{
 const bundle=await prepareCloudflare(),paths=Object.keys(bundle.files).slice(0,2),buckets=paths.map(path=>[bundle.files[path].hash]),calls=[];
 const request=async options=>{
  calls.push(options);
  if(options.method==='POST')return{result:{jwt:'fixture-upload-token',buckets}};
  const metadata=JSON.parse(await options.body.get('metadata').text());
  assert.equal(metadata.assets.jwt,'fixture-completion-token');assert.equal(metadata.assets.config.html_handling,'none');
  assert.equal(await options.body.get('worker.mjs').text(),bundle.worker);
  return{success:true,result:{id:'fixture-worker-version'}};
 };
 let count=0;
 const fetchImpl=async(url,options)=>{
  assert(url.endsWith('/workers/assets/upload?base64=true'));
  assert.equal(options.headers.Authorization,'Bearer fixture-upload-token');
  const hash=buckets[count][0],file=Object.values(bundle.files).find(file=>file.hash===hash);
  assert.equal(await options.body.get(hash).text(),file.base64);count++;
  assert.equal(options.body.get(hash).type,file.contentType,'Asset uploads retain browser-required MIME types');
  return Response.json({success:true,result:count===2?{jwt:'fixture-completion-token'}:{}},{status:count===2?201:202});
 };
 const result=await deployCloudflare(bundle,{request,fetchImpl});
 assert.equal(count,2);assert.equal(calls.length,2);assert.equal(result.contentHash,bundle.release.contentHash);
 calls.length=0;
 await assert.rejects(deployCloudflare(bundle,{request,fetchImpl:async()=>Response.json({success:false},{status:500})}),/upload failed/);
 assert.equal(calls.length,1,'Failed assets must not replace the live Worker');
 calls.length=0;
 await assert.rejects(deployCloudflare(bundle,{request,fetchImpl:async()=>Response.json({success:true},{status:202})}),/did not confirm/);
 assert.equal(calls.length,1);
});

test('asset identities change when their MIME type changes so provider reuse cannot retain incorrect types',()=>{
 const make=contentType=>createCloudflareBundle({files:{'/app.js':{bytes:1,base64:'eA==',contentType}},release:{contentHash:'fixture'},config:{accountId:'a'.repeat(32),workerName:'fixture'},worker:''});
 assert.notEqual(make('application/javascript').files['/app.js'].hash,make('application/octet-stream').files['/app.js'].hash);
});

test('unchanged assets reuse the session token and the host preserves methods and real missing-file responses',async()=>{
 const bundle=await prepareCloudflare();let metadata;
 await deployCloudflare(bundle,{request:async options=>{
  if(options.method==='POST')return{result:{jwt:'fixture-already-present',buckets:[]}};
  metadata=JSON.parse(await options.body.get('metadata').text());return{success:true,result:{}};
 },fetchImpl:async()=>{throw Error('No asset upload is necessary');}});
 assert.equal(metadata.assets.jwt,'fixture-already-present');
 const seen=[],env={ASSETS:{fetch:async request=>{seen.push(request.url);return new Response(request.url.endsWith('index.html')?'Workspace':'Not found',{status:request.url.endsWith('index.html')?200:404});}}};
 assert.equal((await worker.fetch(new Request('https://panel-base.site/'),env)).status,200);
 assert.equal(seen[0],'https://panel-base.site/index.html');
 assert.equal((await worker.fetch(new Request('https://panel-base.site/missing.js'),env)).status,404);
 assert.equal((await worker.fetch(new Request('https://panel-base.site/',{method:'POST'}),env)).status,405);
 assert.equal((await worker.fetch(new Request('https://panel-base.site/',{method:'HEAD'}),env)).status,200);
});

test('live verification rejects stale release markers, changed asset bytes and missing revalidation headers',async()=>{
 const bundle=await prepareCloudflare();
 const fetchImpl=async url=>{
  const path=new URL(url).pathname==='/'?'/index.html':new URL(url).pathname,file=bundle.files[path];
  if(!file)return new Response('Not found',{status:404});
  return new Response(Buffer.from(file.base64,'base64'),{headers:{'Content-Type':file.contentType,'Cache-Control':'no-cache','X-Panel-Base-Release':bundle.release.contentHash}});
 };
 assert.equal((await verifyLive(bundle,{fetchImpl})).verifiedFiles,Object.keys(bundle.files).length);
 await assert.rejects(verifyLive(bundle,{fetchImpl:async()=>Response.json({contentHash:'stale'})}),/differs/);
 await assert.rejects(verifyLive(bundle,{fetchImpl:async url=>url.endsWith('/app.js')?new Response('changed'):fetchImpl(url)}),/live bytes differ/);
 await assert.rejects(verifyLive(bundle,{fetchImpl:async url=>{const response=await fetchImpl(url);response.headers.delete('Cache-Control');return response;}}),/revalidation policy/);
});
