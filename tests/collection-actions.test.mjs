import test from 'node:test';
import assert from 'node:assert/strict';
// Minimal DOM plumbing for asynchronous contract tests; actual native interaction is
// covered separately by the existing library/CDP runner, not claimed by this stub.
class TestNode extends EventTarget{
 constructor(tag='text'){super();this.tagName=tag;this.children=[];this.style={setProperty(){}};this.attributes={};this.textContent='';}
 append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}
 setAttribute(key,value){this.attributes[key]=value;}
}
globalThis.Node=TestNode;globalThis.HTMLElement=TestNode;globalThis.customElements={get:()=>true,define(){}};
globalThis.document={createElement:tag=>new TestNode(tag),createTextNode:text=>Object.assign(new TestNode(),{textContent:text})};
const {createCollectionActionPreview:create}=await import('../dist/components/collection-builder.js');
const {collectionBuilder,evaluateCollection}=await import('../dist/core/collection-builder.js');
const {COLLECTION_ACTION_EXAMPLES:examples,createSyntheticCollectionAction:synthetic}=await import('../dist/presets/collection-action-examples.js');
function fixture(index=0){
 const example=examples[index],config=collectionBuilder(example.config);let selection={scopeId:'fixture',collectionId:'collection',revision:0,sourceRevision:config.sourceRevision,entries:evaluateCollection(config).entries,inputValid:true,canApply:true};
 const host=synthetic(example,()=>selection);const view=create(host.action,host.adapters);
 return {view,host,get selection(){return selection;},set selection(value){selection=value;}};
}
const outcome=(request,status='succeeded')=>({previewId:request.previewId,attemptId:request.attemptId,mode:'independent',rows:request.entries.map(row=>({...row,status,retryable:status==='failed',reason:status==='succeeded'?null:{code:'test',message:'Confirmed no effect'},receipt:null}))});
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));

test('same composition executes three unrelated synthetic hosts, with exact calculations and atomic contract',async()=>{
 for(let i=0;i<3;i++){const {view,host}=fixture(i);try{const preview=await view.review();assert.equal(preview.mode,examples[i].mode);if(!i)assert.equal(preview.rows[0].fields[0].value,'280.000');const result=await view.confirm(preview.previewId);assert.deepEqual(result.rows.map(row=>row.status),examples[i].outcomes);assert.equal(view.snapshot().result.cumulativeRows.length,3);assert.equal(host.effects().size,i===1?3:i===2?2:1);}finally{view.dispose();}}
});
test('retry requires fresh review/confirmation, preserves original success and excludes unknown',async()=>{
 const {view,host}=fixture();try{await view.confirm((await view.review()).previewId);assert.throws(()=>view.retry(['equipment-1']));const fresh=await view.retry(['equipment-2','equipment-3']);assert.deepEqual(fresh.rows.map(row=>row.id),['equipment-2','equipment-3']);assert.equal(host.calls.get('equipment-2'),1);await view.confirm(fresh.previewId);assert.equal(host.calls.get('equipment-1'),1);assert.equal(host.calls.get('equipment-2'),2);assert.equal(host.calls.get('equipment-3'),1);assert.ok(view.snapshot().result.cumulativeRows.every(row=>row.status==='succeeded'));assert.throws(()=>view.review());}finally{view.dispose();}
 const f=fixture(2);try{await f.view.confirm((await f.view.review()).previewId);assert.throws(()=>f.view.retry(['workshops-2']));await f.view.reconcile();assert.equal(f.view.snapshot().result.cumulativeRows[1].status,'succeeded');assert.equal(f.host.calls.get('workshops-2'),1);assert.throws(()=>f.view.retry(['workshops-2']));}finally{f.view.dispose();}
});
test('selection, source, scope, invalid input, quantities and action changes invalidate exact reviews',async()=>{
 for(const patch of [{sourceRevision:'changed'},{scopeId:'other'},{collectionId:'other'},{revision:1},{inputValid:false},{canApply:false},{entries:[{id:'equipment-1',quantity:2}]}]){
  const f=fixture();try{const p=await f.view.review();f.selection={...f.selection,...patch};await assert.rejects(f.view.confirm(p.previewId));assert.equal(f.host.calls.size,0);assert.equal(f.view.snapshot().phase,'stale');}finally{f.view.dispose();}
 }
 const f=fixture();try{const p=await f.view.review();f.view.updateAction({...f.host.action,revision:'action-2'});await assert.rejects(f.view.confirm(p.previewId));assert.equal(f.host.calls.size,0);}finally{f.view.dispose();}
});
test('host revalidates authorization/current source despite ready preview',async()=>{
 for(const method of ['revoke','changeSource']){const f=fixture();try{const p=await f.view.review();f.host[method]();await assert.rejects(f.view.confirm(p.previewId));assert.equal(f.host.calls.size,0);assert.ok(f.view.snapshot().result.cumulativeRows.every(row=>row.status==='unknown'));}finally{f.view.dispose();}}
});
test('cancellation before invocation dispatches nothing; after invocation is unknown, never reversal',async()=>{
 const f=fixture();try{const p=await f.view.review(),work=f.view.confirm(p.previewId);f.view.cancel();await assert.rejects(work);assert.equal(f.host.calls.size,0);assert.ok(f.view.snapshot().result.cumulativeRows.every(row=>row.status==='not-dispatched'));}finally{f.view.dispose();}
 const g=fixture();let invoked=0,release;g.view.dispose();g.host.adapters.onApply=()=>{invoked++;return new Promise(resolve=>release=resolve);};const view=create(g.host.action,g.host.adapters);
 try{const p=await view.review(),work=view.confirm(p.previewId);await tick();view.cancel();await assert.rejects(work);assert.equal(invoked,1);assert.ok(view.snapshot().result.cumulativeRows.every(row=>row.status==='unknown'));assert.throws(()=>view.retry(['equipment-1']));release({});await tick();assert.equal(view.snapshot().result.cumulativeRows[0].status,'unknown');}finally{view.dispose();}
});
test('late callbacks after disposal never restore state; instances and snapshots remain independent',async()=>{
 const f=fixture(),other=fixture();f.view.dispose();let release;f.host.adapters.prepare=()=>new Promise(resolve=>release=resolve);const view=create(f.host.action,f.host.adapters),pending=view.review();await tick();view.dispose();await assert.rejects(pending);release({});await tick();assert.throws(()=>view.snapshot());assert.equal(other.view.snapshot().phase,'idle');other.view.dispose();
 const g=fixture();try{const p=await g.view.review();p.rows[0].state='blocked';assert.equal(g.view.snapshot().preview.rows[0].state,'ready');const clone=g.view.snapshot();clone.preview.rows[0].id='other';assert.equal(g.view.snapshot().preview.rows[0].id,'equipment-1');}finally{g.view.dispose();}
});
test('unknown can retry only after authoritative no-effect reconciliation and fresh validation',async()=>{
 const f=fixture();f.view.dispose();let request;f.host.adapters.onApply=input=>{request=input;throw Error('Lost response');};f.host.adapters.reconcile=()=>outcome(request,'failed');const view=create(f.host.action,f.host.adapters);
 try{await assert.rejects(view.confirm((await view.review()).previewId));assert.throws(()=>view.retry(['equipment-1']));await view.reconcile();const p=await view.retry(['equipment-1']);assert.deepEqual(p.rows.map(row=>row.id),['equipment-1']);}finally{view.dispose();}
});
test('malformed/partial execution envelopes never imply safe retry; atomic mixed results retain success fences',async()=>{
 for(const change of [result=>({...result,rows:result.rows.slice(1)}),result=>({...result,attemptId:'wrong'}),result=>({...result,rows:result.rows.map(row=>({...row,quantity:2}))}),result=>({...result,rows:result.rows.map(row=>({...row,status:'unknown',retryable:true}))})]){
  const f=fixture();f.view.dispose();f.host.adapters.onApply=request=>change(outcome(request));const view=create(f.host.action,f.host.adapters);try{await assert.rejects(view.confirm((await view.review()).previewId));assert.ok(view.snapshot().result.cumulativeRows.every(row=>row.status==='unknown'));}finally{view.dispose();}
 }
 const f=fixture(1);f.view.dispose();f.host.adapters.onApply=request=>{const result=outcome(request);result.mode='atomic';result.rows[1]={...result.rows[1],status:'failed',retryable:true,reason:{code:'bad',message:'Contradictory atomic host'}};return result;};const view=create(f.host.action,f.host.adapters);
 try{await assert.rejects(view.confirm((await view.review()).previewId),/Atomic/);assert.equal(view.snapshot().result.cumulativeRows[0].status,'succeeded');assert.equal(view.snapshot().result.cumulativeRows[1].status,'unknown');assert.throws(()=>view.retry(['documents-1']));}finally{view.dispose();}
});
test('ready/blocked/unknown/invalid are distinct; zero and false remain valid preview data; explicit exclusion uses builder selection',async()=>{
 for(const state of ['blocked','unknown','invalid']){const f=fixture();f.view.dispose();const original=f.host.adapters.prepare;f.host.adapters.prepare=(...args)=>{const p=original(...args);p.rows=p.rows.map(row=>row.id==='equipment-2'?{...row,state,reasons:[{code:'state',message:state}]}:row);p.rows[0].fields=[{label:'Zero',type:'decimal',value:'0',unit:null,currency:null},{label:'False',type:'boolean',value:false,unit:null,currency:null}];return p;};const view=create(f.host.action,f.host.adapters);try{const p=await view.review();assert.equal(p.rows[1].state,state);assert.equal(p.rows[0].fields[1].value,false);await assert.rejects(view.confirm(p.previewId));f.selection={...f.selection,entries:f.selection.entries.filter(row=>row.id!=='equipment-2')};view.refresh();assert.equal(view.snapshot().phase,'stale');const fresh=await view.review();assert.ok(fresh.rows.every(row=>row.state==='ready'));await view.confirm(fresh.previewId);assert.equal(f.host.calls.has('equipment-2'),false);}finally{view.dispose();}}
});
test('strict data boundaries reject malformed arrays, accessors, symbols, extras and limits without invoking code',()=>{
 const f=fixture();f.view.dispose();const values=[];
 const malformed=new Array(2);malformed['4294967295']='x';malformed['4294967296']='y';values.push(malformed,new Array(1));
 for(const key of ['01','extra',Symbol('extra')]){const a=['x'];a[key]='y';values.push(a);}
 let reads=0;const a=['x'];Object.defineProperty(a,'0',{get(){reads++;return 'x';}});values.push(a);
 for(const data of values)assert.throws(()=>create({...f.host.action,parameters:{data}},f.host.adapters));assert.equal(reads,0);
 assert.throws(()=>create({...f.host.action,extra:true},f.host.adapters));assert.throws(()=>create({...f.host.action,parameters:{text:'é'.repeat(20000)}},f.host.adapters));assert.throws(()=>create({...f.host.action,timeoutMs:120001},f.host.adapters));
 const valid=create({...f.host.action,parameters:{empty:[],dense:['a','b']}},f.host.adapters);valid.dispose();
});
test('duplicate confirmations are refused and deadlines fence uncooperative host callbacks',async()=>{
 const f=fixture();f.view.dispose();f.host.adapters.onApply=()=>new Promise(()=>{});const view=create({...f.host.action,timeoutMs:10},f.host.adapters);
 try{const p=await view.review(),pending=view.confirm(p.previewId);await assert.rejects(view.confirm(p.previewId),/pending/);await assert.rejects(pending,/timed out/);assert.equal(view.snapshot().result.cumulativeRows[0].status,'unknown');}finally{view.dispose();}
});
test('empty/oversized/overflowing/duplicate selections never reach host preparation',async()=>{
 for(const entries of [[],Array.from({length:201},(_,i)=>({id:String(i),quantity:1})),[{id:'x',quantity:Number.MAX_SAFE_INTEGER},{id:'y',quantity:1}],[{id:'x',quantity:1},{id:'x',quantity:1}]]){
  const f=fixture();try{f.selection={...f.selection,entries};await assert.rejects(async()=>f.view.review());assert.equal(f.host.calls.size,0);}finally{f.view.dispose();}
 }
});
test('malformed previews and accessor-backed responses fail before any execution',async()=>{
 for(const alter of [p=>({...p,mode:'pretend-atomic'}),p=>({...p,rows:p.rows.slice(1)}),p=>({...p,rows:p.rows.map(row=>({...row,sourceVersion:null}))}),p=>({...p,rows:p.rows.map(row=>({...row,extra:1}))}),p=>({...p,rows:p.rows.map(row=>({...row,fields:[{label:'Bad',type:'decimal',value:'1e3',unit:null,currency:null}]}))})]){
  const f=fixture();f.view.dispose();const original=f.host.adapters.prepare;f.host.adapters.prepare=(...args)=>alter(original(...args));const view=create(f.host.action,f.host.adapters);try{await assert.rejects(view.review());assert.equal(f.host.calls.size,0);}finally{view.dispose();}
 }
 const f=fixture();f.view.dispose();let reads=0;const original=f.host.adapters.prepare;f.host.adapters.prepare=(...args)=>{const p=original(...args);Object.defineProperty(p,'previewId',{get(){reads++;return 'bad';}});return p;};const view=create(f.host.action,f.host.adapters);try{await assert.rejects(view.review());assert.equal(reads,0);}finally{view.dispose();}
});
test('pending review changes and even reverted observed edits cannot revive an old confirmation',async()=>{
 const f=fixture();try{const p=await f.view.review(),before=f.selection;f.selection={...before,revision:1};f.view.refresh();f.selection=before;await assert.rejects(f.view.confirm(p.previewId));}finally{f.view.dispose();}
 const g=fixture();g.view.dispose();let release;const original=g.host.adapters.prepare;g.host.adapters.prepare=(...args)=>{const value=original(...args);return new Promise(resolve=>release=()=>resolve(value));};const view=create(g.host.action,g.host.adapters);
 try{const p=view.review();await tick();g.selection={...g.selection,sourceRevision:'source-2'};view.refresh();await assert.rejects(p);release();await tick();assert.equal(view.snapshot().phase,'stale');assert.equal(g.host.calls.size,0);}finally{view.dispose();}
});
test('host exceptions expose safe messages and reconcile cannot downgrade a success',async()=>{
 const f=fixture();f.view.dispose();f.host.adapters.onApply=()=>{throw Error('secret-provider-payload');};const view=create(f.host.action,f.host.adapters);
 try{await assert.rejects(view.confirm((await view.review()).previewId),error=>!error.message.includes('secret-provider-payload'));}finally{view.dispose();}
 const g=fixture();g.view.dispose();let request;g.host.adapters.onApply=input=>{request=input;return outcome(input);};g.host.adapters.reconcile=()=>outcome(request,'failed');const other=create(g.host.action,g.host.adapters);
 try{await other.confirm((await other.review()).previewId);await assert.rejects(other.reconcile());assert.ok(other.snapshot().result.cumulativeRows.every(row=>row.status==='succeeded'));}finally{other.dispose();}
});
test('settlement keeps the guard through outcome recording and cannot bypass nonretryable failure',async()=>{
 const f=fixture();f.view.dispose();let release,request,calls=0,raced=null;
 f.host.adapters.onApply=input=>{calls++;request=input;return new Promise(resolve=>release=resolve);};
 const view=create(f.host.action,f.host.adapters);
 try{
  const first=view.confirm((await view.review()).previewId);await tick();
  const result=outcome(request,'failed');result.rows.forEach(row=>row.retryable=false);
  const pump=n=>{if(!n)return;try{raced=view.review();}catch{queueMicrotask(()=>pump(n-1));}};
  release(result);queueMicrotask(()=>pump(30));await first;await tick();if(raced)await raced;
  assert.equal(raced,null,'Concurrent review entered before the first outcomes were recorded');assert.equal(calls,1);
  assert.throws(()=>view.retry([request.entries[0].id]));
 }finally{view.dispose();}
});
test('an unrelated retry preserves exact originating attempts for unknown reconciliation',async()=>{
 const f=fixture(2);f.view.dispose();const receipts=new Map(),lookups=[];
 f.host.adapters.onApply=input=>{const result=outcome(input);if(!input.retryOf){result.rows[1]={...result.rows[1],status:'unknown',reason:{code:'lost',message:'Lost response'}};result.rows[2]={...result.rows[2],status:'not-dispatched',retryable:true,reason:{code:'stopped',message:'Not sent'}};}for(const row of result.rows)if(row.status!=='not-dispatched')f.host.calls.set(row.id,(f.host.calls.get(row.id)??0)+1);receipts.set(result.attemptId,structuredClone(result));return result;};
 f.host.adapters.reconcile=attempt=>{lookups.push(attempt.attemptId);const result=structuredClone(receipts.get(attempt.attemptId));result.rows=result.rows.map(row=>row.status==='unknown'?{...row,status:'failed',retryable:true,reason:{code:'no_effect',message:'Host confirmed no effect'}}:row);return result;};
 const view=create(f.host.action,f.host.adapters);
 try{
  const first=await view.confirm((await view.review()).previewId);
  const second=await view.confirm((await view.retry(['workshops-3'])).previewId);
  await view.reconcile();assert.ok(lookups.includes(first.attemptId),'Lost the unresolved originating attempt');
  const rows=view.snapshot().result.cumulativeRows;
  assert.equal(rows[0].status,'succeeded');assert.equal(rows[1].status,'failed');assert.equal(rows[1].retryable,true);assert.equal(rows[2].status,'succeeded');
  assert.equal(view.snapshot().result.attempt.attemptId,second.attemptId,'Old reconciliation replaced latest result identity');
  await view.confirm((await view.retry(['workshops-2'])).previewId);assert.equal(f.host.calls.get('workshops-1'),1);assert.equal(f.host.calls.get('workshops-3'),1);
 }finally{view.dispose();}
});
test('source changes between confirmation and the host microtask cannot dispatch',async()=>{
 const f=fixture();try{const pending=f.view.confirm((await f.view.review()).previewId);f.selection={...f.selection,sourceRevision:'changed-before-host-call'};await assert.rejects(pending);assert.equal(f.host.calls.size,0);assert.ok(f.view.snapshot().result.cumulativeRows.every(row=>row.status==='not-dispatched'));}finally{f.view.dispose();}
});
test('reconciliation visits multiple unresolved origins without replacing newer row outcomes',async()=>{
 const f=fixture();f.view.dispose();const receipts=new Map(),lookups=[];let executions=0;
 f.host.adapters.onApply=input=>{executions++;const result=outcome(input);if(executions===1)result.rows=result.rows.map((row,i)=>({...row,status:i===0?'unknown':'not-dispatched',retryable:i!==0,reason:{code:'pending',message:'Synthetic unresolved/no dispatch'}}));else if(executions===2)result.rows=result.rows.map(row=>({...row,status:'unknown',reason:{code:'pending',message:'Another unresolved attempt'}}));receipts.set(result.attemptId,result);return result;};
 f.host.adapters.reconcile=origin=>{lookups.push(origin.attemptId);const result=structuredClone(receipts.get(origin.attemptId));result.rows=result.rows.map(row=>row.status==='unknown'?{...row,status:'failed',retryable:true,reason:{code:'no_effect',message:'Confirmed no effect'}}:row);return result;};
 const view=create(f.host.action,f.host.adapters);try{
  await view.confirm((await view.review()).previewId);await view.confirm((await view.retry(['equipment-2'])).previewId);const latest=await view.confirm((await view.retry(['equipment-3'])).previewId);await view.reconcile();
  assert.equal(new Set(lookups).size,3);assert.deepEqual(view.snapshot().result.cumulativeRows.map(row=>row.status),['failed','failed','succeeded']);assert.equal(view.snapshot().result.attempt.attemptId,latest.attemptId);assert.throws(()=>view.retry(['equipment-3']));
 }finally{view.dispose();}
});
