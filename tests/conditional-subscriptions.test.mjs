import test from 'node:test';
import assert from 'node:assert/strict';
// DOM plumbing only; native controls/layout are verified in the existing browser runner.
class TestNode extends EventTarget{
 constructor(tag='text'){super();this.tagName=tag;this.children=[];this.style={setProperty(){}};this.attributes={};this.textContent='';}
 append(...nodes){for(const node of nodes){this.children.push(node);if(node instanceof TestNode)node.parent=this;}}
 replaceChildren(...nodes){for(const child of this.children)if(child instanceof TestNode)child.parent=null;this.children=[];this.append(...nodes);}
 setAttribute(key,value){this.attributes[key]=value;}
 get textContent(){return this._text??'';}
 set textContent(value){this._text=value;globalThis.subscriptionRenderHook?.(value);}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(child=>child!==this);this.parent=null;}
 get childElementCount(){return this.children.filter(child=>child instanceof TestNode).length;}
 querySelector(selector){return this.children.find(child=>child instanceof TestNode&&child.attributes['data-ui']==='toast-host')??null;}
}
Object.assign(globalThis,{Node:TestNode,HTMLElement:TestNode,customElements:{get:()=>true,define(){}},document:{createElement:tag=>new TestNode(tag),createTextNode:value=>Object.assign(new TestNode(),{textContent:value})}});
const {createConditionalSubscriptions:create}=await import('../dist/components/conditional-calculation.js');
const {DataChannel}=await import('../dist/core/data.js');
const {CONDITIONAL_SUBSCRIPTION_EXAMPLES:examples,createSyntheticSubscriptionHost:hostFor}=await import('../dist/presets/conditional-subscription-examples.js');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const fixture=(index=0,change=config=>config)=>{const example=examples[index],host=hostFor(example),view=create({owner:host.owner},host.adapters);return {example,host,view,config:change(structuredClone(example.config))};};
const state=f=>f.view.snapshot().subscriptions[0];

test('three unrelated domains reuse UC-05/DataChannel with explicit consent and honest outcomes',async()=>{
 for(let i=0;i<3;i++){const f=fixture(i);try{assert.equal(f.view.snapshot().subscriptions.length,0);f.host.publish(f.example.values);await tick();assert.equal(f.host.calls.length,0);await f.view.subscribe(f.config);await tick();if(i!==1){f.host.publish(i===0?{available:'2',required:'1'}:{reviewed:false});await tick();}assert.equal(f.host.calls.length,1);assert.equal(state(f).delivery.status,f.example.response);assert.equal(state(f).delivery.dispatch,i===2?'unknown':'confirmed');assert.equal(state(f).condition.status,'match');}finally{f.view.dispose();}}
});
test('transition does not rearm through unknown, invalid or blocked predicates',async()=>{
 const f=fixture(0,config=>({...config,predicate:{...config.predicate,inputs:[...config.predicate.inputs,{id:'eligible',label:'Eligible',type:'boolean'}],eligibility:[{id:'eligibleGate',test:{ref:'eligible'},reason:'Blocked'}]},bindings:[...config.bindings,{inputId:'eligible',fieldId:'eligible'}]}));
 try{f.host.publish({available:'0',required:'1',eligible:true});await f.view.subscribe(f.config);f.host.publish({available:'2',required:'1',eligible:true});await tick();assert.equal(f.host.calls.length,1);
  for(const values of [{available:null,required:'1',eligible:true},{available:'bad',required:'1',eligible:true},{available:'2',required:'1',eligible:false}]){f.host.publish(values);await tick();assert.ok(['unknown','invalid','blocked'].includes(state(f).condition.status));f.host.publish({available:'2',required:'1',eligible:true});await tick();assert.equal(f.host.calls.length,1);}
  f.host.publish({available:'0',required:'1',eligible:true});f.host.publish({available:'2',required:'1',eligible:true});await tick();assert.equal(f.host.calls.length,2);
 }finally{f.view.dispose();}
});
test('first definite state obeys initial behavior and zero/false stay valid',async()=>{
 for(const initial of ['baseline','notify']){const f=fixture(0,c=>({...c,trigger:{...c.trigger,initial}}));try{f.host.publish({available:null,required:'0'});await f.view.subscribe(f.config);assert.equal(state(f).condition.status,'unknown');f.host.publish({available:'0',required:'0'});await tick();assert.equal(state(f).condition.status,'match');assert.equal(f.host.calls.length,initial==='notify'?1:0);}finally{f.view.dispose();}}
});
test('revision/sequence deduplication survives enable and repeated matching',async()=>{
 const f=fixture(2);try{await f.view.subscribe(f.config);f.host.publish({reviewed:false});await tick();assert.equal(f.host.calls.length,1);const once=f.host.source.snapshot;
  f.host.source.update(once);f.host.publish({reviewed:false},{revision:once.revision,sequence:once.sequence+3});await tick();assert.equal(f.host.calls.length,1);assert.equal(state(f).condition.diagnostic.code,'duplicate_revision');
  f.view.disable(f.config.id);await f.view.enable(f.config.id);f.host.publish({reviewed:false},{revision:once.revision});await tick();assert.equal(f.host.calls.length,1);
  f.host.publish({reviewed:false});await tick();assert.equal(f.host.calls.length,2);
 }finally{f.view.dispose();}
});
test('ordering conflicts are visible and do not replace accepted source state',async()=>{
 const f=fixture();try{await f.view.subscribe(f.config);f.host.publish({available:'0',required:'1'},{revision:'r2',sequence:2});f.host.publish({available:'2',required:'1'},{revision:'old',sequence:1});assert.equal(state(f).source.sequence,2);assert.equal(state(f).condition.diagnostic.code,'out_of_order');
  f.host.publish({available:'2',required:'1'},{revision:'changed',sequence:2});assert.equal(state(f).condition.status,'invalid');assert.equal(f.host.calls.length,0);f.host.publish({available:'2',required:'1'},{revision:'r3',sequence:3});await tick();assert.equal(f.host.calls.length,1);
 }finally{f.view.dispose();}
});
test('disable/unsubscribe/dispose during authorization prevent all new host dispatches',async()=>{
 for(const operation of ['disable','unsubscribe','dispose']){const f=fixture(1);let release;const original=f.host.adapters.authorize;f.view.dispose();f.host.adapters.authorize=context=>context.purpose==='deliver'?new Promise(resolve=>release=resolve):original(context);const view=create({owner:f.host.owner},f.host.adapters);
  try{await view.subscribe(f.config);await tick();operation==='dispose'?view.dispose():view[operation](f.config.id);release(true);await tick();assert.equal(f.host.calls.length,0);if(operation==='disable')assert.equal(view.snapshot().subscriptions[0].delivery.dispatch,'not-started');}finally{view.dispose();}
 }
});
test('late enrollment grant cannot attach a removed/replacement subscription',async()=>{
 const f=fixture();f.view.dispose();let release;f.host.adapters.authorize=()=>new Promise(resolve=>release=resolve);const view=create({owner:f.host.owner},f.host.adapters);
 try{const pending=view.subscribe(f.config);await tick();view.unsubscribe(f.config.id);release(true);await assert.rejects(pending);assert.equal(view.snapshot().subscriptions.length,0);assert.equal(f.host.calls.length,0);}finally{view.dispose();}
});
test('source changes before dispatch invalidate the request and busy events are suppressed without replay',async()=>{
 const f=fixture(1);f.view.dispose();let release;f.host.adapters.authorize=context=>context.purpose==='deliver'?new Promise(resolve=>release=resolve):true;const view=create({owner:f.host.owner},f.host.adapters);
 try{await view.subscribe(f.config);await tick();f.host.publish({temperature:'27',limit:'25'});release(true);await tick();assert.equal(f.host.calls.length,0);assert.equal(view.snapshot().subscriptions[0].delivery.dispatch,'not-started');}finally{view.dispose();}
 const g=fixture(2);g.view.dispose();let end;g.host.adapters.deliver=()=>new Promise(resolve=>end=resolve);const other=create({owner:g.host.owner},g.host.adapters);
 try{await other.subscribe(g.config);g.host.publish({reviewed:false});await tick();g.host.publish({reviewed:false});await tick();assert.equal(other.snapshot().subscriptions[0].delivery.status,'unknown');assert.ok(other.snapshot().subscriptions[0].counts.suppressed>0);end({});await tick();assert.equal(other.snapshot().requestCount,1);}finally{other.dispose();}
});
test('deadline after confirmed dispatch preserves uncertainty and ignores late results',async t=>{
 const f=fixture(1);f.view.dispose();let release;f.host.adapters.deliver=(request,{onDispatched})=>{onDispatched({requestId:request.requestId,receipt:'synthetic-handoff'});return new Promise(resolve=>release=resolve);};
 t.mock.timers.enable({apis:['setTimeout']});const view=create({owner:f.host.owner},f.host.adapters);
 try{await view.subscribe(f.config);await tick();t.mock.timers.tick(15000);await tick();const s=view.snapshot().subscriptions[0];assert.equal(s.delivery.status,'unknown');assert.equal(s.delivery.dispatch,'confirmed');release({requestId:s.delivery.request.requestId,status:'delivered',reason:null,receipt:null});await tick();assert.equal(view.snapshot().subscriptions[0].delivery.status,'unknown');}finally{view.dispose();t.mock.timers.reset();}
});
test('unknown dispatch and malformed/wrong host receipts never imply delivery',async()=>{
 for(const handler of [request=>({requestId:'wrong',status:'delivered',reason:null,receipt:null}),()=>({}),()=>{throw Error('private-host-secret');}]){const f=fixture(1);f.view.dispose();f.host.adapters.deliver=handler;const view=create({owner:f.host.owner},f.host.adapters);try{await view.subscribe(f.config);await tick();const result=view.snapshot().subscriptions[0].delivery;assert.equal(result.status,'unknown');assert.equal(result.dispatch,'unknown');assert.ok(!result.reason.message.includes('private-host-secret'));}finally{view.dispose();}}
});
test('late delivery responses cannot mutate a replacement subscription or another instance',async()=>{
 const f=fixture(1);f.view.dispose();let release;f.host.adapters.deliver=()=>new Promise(resolve=>release=resolve);const view=create({owner:f.host.owner},f.host.adapters),other=fixture();
 try{await view.subscribe(f.config);await tick();const old=view.snapshot().subscriptions[0].lifetimeId;view.unsubscribe(f.config.id);const replacement={...f.config,trigger:{...f.config.trigger,initial:'baseline'}};await view.subscribe(replacement);release({});await tick();const s=view.snapshot().subscriptions[0];assert.notEqual(s.lifetimeId,old);assert.equal(s.delivery,null);assert.equal(other.view.snapshot().requestCount,0);}finally{view.dispose();other.view.dispose();}
});
test('strict copied boundaries reject sparse arrays, malformed indices, symbols and accessors without normalization',()=>{
 const f=fixture();try{const values=[];const a=new Array(2);a['4294967295']=1;a['4294967296']=2;values.push(a,new Array(1));for(const key of ['01','extra',Symbol('extra')]){const b=[1];b[key]=2;values.push(b);}let reads=0;const access=[1];Object.defineProperty(access,'0',{get(){reads++;return 1;}});values.push(access);for(const value of values)assert.throws(()=>f.view.subscribe({...f.config,predicate:{...f.config.predicate,definitions:value}}));assert.equal(reads,0);assert.equal(f.view.snapshot().subscriptions.length,0);}finally{f.view.dispose();}
});
test('subscription/source capacity rejects atomically and enable/disable do not reset budgets',async()=>{
 const f=fixture();try{for(let i=0;i<32;i++)await f.view.subscribe({...f.config,id:'s'+i});const before=f.view.snapshot();assert.throws(()=>f.view.subscribe({...f.config,id:'s32'}));assert.deepEqual(f.view.snapshot(),before);assert.throws(()=>f.view.subscribe({...f.config,id:'s0'}));f.view.disable('s0');await f.view.enable('s0');assert.equal(f.view.snapshot().requestCount,0);}finally{f.view.dispose();}
 const sources=new Map(Array.from({length:33},(_,i)=>['s'+i,new DataChannel()]));assert.throws(()=>create({owner:{type:'session',id:'capacity'}},{sources,authorize:()=>true,deliver:()=>({})}));
});
test('per-lifetime and view request budgets are enforced without enable-reset or queue replay',async()=>{
 const f=fixture();let calls=0;const original=f.host.adapters.deliver;f.host.adapters.deliver=(...args)=>{calls++;return original(...args);};
 try{
  for(let i=0;i<10;i++)await f.view.subscribe({...f.config,id:'s'+i});
  for(let i=0;i<100;i++){f.host.publish({available:'0',required:'1'});f.host.publish({available:'2',required:'1'});await tick();}
  assert.equal(f.view.snapshot().requestCount,1000);assert.equal(calls,1000);assert.ok(f.view.snapshot().subscriptions.every(row=>row.counts.requested===100));
  f.view.disable('s0');await f.view.enable('s0');await f.view.subscribe({...f.config,id:'fresh'});f.host.publish({available:'0',required:'1'});f.host.publish({available:'2',required:'1'});await tick();
  assert.equal(calls,1000);assert.equal(f.view.snapshot().requestCount,1000);assert.ok(f.view.snapshot().subscriptions.every(row=>row.condition.diagnostic.code==='budget_exhausted'));
 }finally{f.view.dispose();}
});
test('authorization denial is exact-true, releases slots, and pending enable cannot attach twice',async()=>{
 for(const grant of [false,1,{},undefined]){const f=fixture();f.view.dispose();f.host.adapters.authorize=()=>grant;const view=create({owner:f.host.owner},f.host.adapters);try{await assert.rejects(view.subscribe(f.config));assert.equal(view.snapshot().subscriptions.length,0);assert.equal(f.host.calls.length,0);}finally{view.dispose();}}
 const f=fixture();try{await f.view.subscribe(f.config);f.view.disable(f.config.id);const pending=f.view.enable(f.config.id);assert.throws(()=>f.view.enable(f.config.id));await pending;const generation=state(f).generationId;await f.view.enable(f.config.id);assert.equal(state(f).generationId,generation);}finally{f.view.dispose();}
});
test('source ownership, field bounds and accessor failures are visible without reading secret getters',async()=>{
 const f=fixture();try{await f.view.subscribe(f.config);let reads=0;const values={available:'2',required:'1'};Object.defineProperty(values,'private',{get(){reads++;return 'secret';}});f.host.source.update({sequence:1,revision:'r1',values});assert.equal(reads,0);assert.equal(state(f).condition.status,'invalid');
  f.host.source.update({sequence:2,revision:'r2',values:{available:'2',required:'1'},owner:{type:'session',id:'other'}});assert.equal(state(f).condition.status,'invalid');assert.equal(f.host.calls.length,0);
  const tooMany=Object.fromEntries(Array.from({length:129},(_,i)=>['field'+i,'1']));f.host.source.update({sequence:3,revision:'r3',values:tooMany,owner:f.host.owner});assert.equal(state(f).condition.status,'invalid');f.host.source.update({sequence:4,revision:'r4',values:{['x'.repeat(201)]:'1'}});assert.equal(state(f).condition.status,'invalid');
 }finally{f.view.dispose();}
});
test('reentrant source events are visibly suppressed and next event establishes a quiet baseline',async()=>{
 const f=fixture();try{await f.view.subscribe(f.config);let armed=true;
  globalThis.subscriptionRenderHook=value=>{if(armed&&String(value).startsWith('enabled · match')){armed=false;f.host.publish({available:'3',required:'1'});}};
  f.host.publish({available:'2',required:'1'});delete globalThis.subscriptionRenderHook;await tick();assert.equal(f.host.calls.length,0);assert.ok(state(f).counts.suppressed>0);assert.equal(state(f).condition.diagnostic.code,'ordering_gap');
  f.host.publish({available:'4',required:'1'});await tick();assert.equal(f.host.calls.length,0);f.host.publish({available:'0',required:'1'});f.host.publish({available:'2',required:'1'});await tick();assert.equal(f.host.calls.length,1);
 }finally{delete globalThis.subscriptionRenderHook;f.view.dispose();}
});
test('deadline during enrollment leaves no attached subscription, and cancel after dispatch retains confirmed evidence',async t=>{
 const f=fixture(1);f.view.dispose();f.host.adapters.authorize=()=>new Promise(()=>{});t.mock.timers.enable({apis:['setTimeout']});const view=create({owner:f.host.owner},f.host.adapters);
 try{const pending=view.subscribe(f.config),rejected=assert.rejects(pending);await tick();t.mock.timers.tick(15000);await rejected;assert.equal(view.snapshot().subscriptions.length,0);}finally{view.dispose();t.mock.timers.reset();}
 const g=fixture(1);g.view.dispose();let late;g.host.adapters.deliver=(request,{onDispatched})=>{onDispatched({requestId:request.requestId,receipt:'confirmed-handoff'});return new Promise(resolve=>late=resolve);};const other=create({owner:g.host.owner},g.host.adapters);
 try{await other.subscribe(g.config);await tick();other.disable(g.config.id);assert.equal(other.snapshot().subscriptions[0].delivery.status,'unknown');assert.equal(other.snapshot().subscriptions[0].delivery.dispatch,'confirmed');late({});await tick();assert.equal(other.snapshot().subscriptions[0].delivery.status,'unknown');}finally{other.dispose();}
});
test('stopping during an immediate source callback detaches the newly returned listener',async()=>{
 const example=examples[0],owner={type:'session',id:'attachment-test'};let view,detached=0;
 class StopChannel extends DataChannel{subscribe(listener,options){const off=super.subscribe(listener,options);view.disable(example.id);return ()=>{detached++;off();};}}
 const source=new StopChannel({owner,sourceId:example.id,revision:'r0',sequence:0,values:example.values});
 view=create({owner},{sources:new Map([[example.id,source]]),authorize:()=>true,deliver:()=>{throw Error('Must not dispatch');}});
 try{await assert.rejects(view.subscribe(example.config));assert.equal(detached,1);source.update({revision:'r1',sequence:1,values:{available:'2',required:'1'}});assert.equal(view.snapshot().subscriptions[0].source.sequence,0);assert.equal(view.snapshot().requestCount,0);}finally{view.dispose();}
});
test('malformed asynchronous dispatch acknowledgment is fenced without escaping into host code',async()=>{
 const f=fixture(1);f.view.dispose();let ack;f.host.adapters.deliver=(_request,options)=>{ack=options.onDispatched;return new Promise(()=>{});};const view=create({owner:f.host.owner},f.host.adapters);
 try{await view.subscribe(f.config);await tick();assert.doesNotThrow(()=>ack({requestId:'another-request',receipt:null}));await tick();assert.equal(view.snapshot().subscriptions[0].delivery.status,'unknown');assert.equal(view.snapshot().subscriptions[0].delivery.dispatch,'unknown');}finally{view.dispose();}
});
