import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../deployment/panel-base-download-closed.mjs';
test('closed delivery refuses every method without reading private storage',async()=>{
 const env=new Proxy({},{get(){throw Error('Closed delivery must never access storage');}});
 for(const method of ['GET','HEAD','POST']){
  const response=await worker.fetch(new Request('https://panel-base.site/downloads/panel-base-starter.zip',{method}),env);
  assert.equal(response.status,403);assert.equal(response.headers.get('cache-control'),'no-store');
 }
 assert.equal((await worker.fetch(new Request('https://panel-base.site/downloads/latest.json'),env)).status,404);
});
