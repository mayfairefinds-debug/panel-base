import test from 'node:test';import assert from 'node:assert/strict';
import {createReadCache} from '../dist/merchant/platform/read-cache.js';
const W='b7200000-0000-0000-0000-000000000001',I='c7200000-0000-0000-0000-000000000001',scope={workspaceId:W,userId:'user-a',accessToken:'fixture'};
const deferred=()=>{let resolve;return {promise:new Promise(r=>resolve=r),resolve:value=>resolve(value)};};
test('scoped read cache deduplicates concurrent reads, copies data, expires and bypasses cached writes',async()=>{
 let count=0,time=0;const gate=deferred(),client={async call(path,options){count++;if(options.method==='PATCH')return {item:{id:I,workspace_id:W,version:2,title:'Changed'}};return gate.promise;}};
 const cache=createReadCache({client,now:()=>time});cache.connect(scope);const a=cache.call('/items?view=queue&offset=0',scope),b=cache.call('/items?view=queue&offset=0',scope);await Promise.resolve();assert.equal(count,1);gate.resolve({items:[{id:I,workspace_id:W,title:'Original',version:1}]});const [first,second]=await Promise.all([a,b]);first.items[0].title='Mutated';assert.equal(second.items[0].title,'Original');
 await cache.call('/items?view=queue&offset=0',scope);assert.equal(count,1);time=30001;await cache.call('/items?view=queue&offset=0',scope);assert.equal(count,2);
 await cache.call('/items/'+I,{...scope,method:'PATCH',body:{title:'Changed'}});assert.equal(count,3);await cache.call('/items?view=queue&offset=0',scope);assert.equal(count,4);
 cache.clear();await assert.rejects(cache.call('/items?view=queue&offset=0',scope),/scope changed/);cache.dispose();
});
test('cache cancellation is per consumer, but sign-out rejects pending old-scope replies',async()=>{
 const gate=deferred(),cache=createReadCache({client:{call:async()=>gate.promise}});cache.connect(scope);const controller=new AbortController();const a=cache.call('/items/'+I,{...scope,signal:controller.signal}),b=cache.call('/items/'+I,scope);controller.abort();await assert.rejects(a,{name:'AbortError'});gate.resolve({item:{id:I,workspace_id:W,version:1}});assert.equal((await b).item.id,I);
 const late=deferred(),other=createReadCache({client:{call:async()=>late.promise}});other.connect(scope);const pending=other.call('/items/'+I,scope);other.connect({...scope,userId:'user-b',workspaceId:'foreign'});late.resolve({item:{id:I,workspace_id:W}});await assert.rejects(pending,{name:'AbortError'});await assert.rejects(other.call('/items/'+I,scope),{name:'AbortError'});cache.dispose();other.dispose();
});
test('a read invalidated by a completed write cannot populate or return its old snapshot',async()=>{
 const gate=deferred();let reads=0;const cache=createReadCache({client:{async call(path,options){if(options.method==='PATCH')return {item:{id:I,workspace_id:W,version:2,title:'Fresh'}};reads++;return reads===1?gate.promise:{items:[{id:I,workspace_id:W,version:2,title:'Fresh'}]};}}});cache.connect(scope);
 const pending=cache.call('/items?view=queue&offset=0',scope);await Promise.resolve();await cache.call('/items/'+I,{...scope,method:'PATCH',body:{}});gate.resolve({items:[{id:I,workspace_id:W,version:1,title:'Old'}]});assert.equal((await pending).items[0].title,'Fresh');assert.equal(reads,2);cache.dispose();
});
test('denied cache reads clear all prior private entries without trusting cached authorization',async()=>{
 let denied=false,notifications=0;const cache=createReadCache({onDenied:()=>notifications++,client:{async call(){if(denied)throw Object.assign(Error('Revoked'),{status:403});return {item:{id:I,workspace_id:W}};}}});cache.connect(scope);await cache.call('/items/'+I,scope);denied=true;await assert.rejects(cache.call('/items/'+I,{...scope,cache:'reload'}),/Revoked/);assert.equal(notifications,1);await assert.rejects(cache.call('/items/'+I,scope),{name:'AbortError'});cache.dispose();
});

test('a newer list version invalidates cached full-review details',async()=>{
 let version=1,reads=0;const cache=createReadCache({client:{async call(path){if(path.includes('?'))return {items:[{id:I,workspace_id:W,version:2,title:'New'}]};reads++;return {item:{id:I,workspace_id:W,version:version,title:version===1?'Old':'New'}};}}});cache.connect(scope);await cache.call('/items/'+I,scope);version=2;await cache.call('/items?view=queue&offset=0',scope);assert.equal((await cache.call('/items/'+I,scope)).item.version,2);assert.equal(reads,2);cache.dispose();
});

test('continuous invalidation has a bounded read budget instead of a refresh loop',async()=>{
 const gates=[deferred(),deferred()];let reads=0;const cache=createReadCache({client:{call:async()=>gates[reads++].promise}});cache.connect(scope);const pending=cache.call('/items?view=queue&offset=0',scope);await Promise.resolve();cache.invalidate();gates[0].resolve({items:[]});while(reads<2)await Promise.resolve();cache.invalidate();gates[1].resolve({items:[]});await assert.rejects(pending,/changed during refresh/);assert.equal(reads,2);cache.dispose();
});

test('marketplace publication invalidates queue, organizer and item detail, including an older in-flight page',async()=>{
 const gate=deferred();let published=false,queueReads=0;
 const cache=createReadCache({client:{async call(path,options){if(path==='/marketplaces/publish'){published=true;return {status:'published'};}if(path.includes('view=queue')){queueReads++;if(queueReads===1)return gate.promise;}return path==='/items/'+I?{item:{id:I,workspace_id:W,version:published?2:1,status:published?'published':'ready_for_review'}}:{items:published?[]:[{id:I,workspace_id:W,version:1}]};}}});cache.connect(scope);
 await cache.call('/items/'+I,scope);await cache.call('/organizer?offset=0',scope);const pending=cache.call('/items?view=queue&offset=0',scope);await Promise.resolve();
 await cache.call('/marketplaces/publish',{...scope,method:'POST',body:{item_id:I}});gate.resolve({items:[{id:I,workspace_id:W,version:1}]});
 assert.deepEqual((await pending).items,[]);assert.equal(queueReads,2);assert.deepEqual((await cache.call('/organizer?offset=0',scope)).items,[]);assert.equal((await cache.call('/items/'+I,scope)).item.status,'published');cache.dispose();
});
