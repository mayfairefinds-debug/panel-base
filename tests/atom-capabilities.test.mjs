import test from 'node:test';
import assert from 'node:assert/strict';
import {AtomCapabilityRegistry,AtomCapabilityError} from '../dist/core/atom-capabilities.js';
import {registerNativeField,registerDisplayValue,registerPanelInstance} from '../dist/platform/atom-capability-adapters.js';
const permit=({principal})=>principal==='editor';
const denied=e=>e instanceof AtomCapabilityError&&e.code==='DENIED';
const field=()=>({
 tagName:'INPUT',type:'text',value:'before',disabled:false,readOnly:false,
 checkValidity(){return this.value.length<12;},
 events:[],dispatchEvent(event){this.events.push(event.type);}
});
test('registry discovers only permitted explicitly registered atom instances',async()=>{
 const registry=new AtomCapabilityRegistry({authorize:permit});
 registerNativeField(registry,{id:'workspace/title',control:field()});
 const list=await registry.list('editor');
 assert.equal(list.length,1);
 assert.equal(list[0].kind,'native_field');
 assert.deepEqual(list[0].operations.map(x=>x.id),['read_state']);
 assert.deepEqual(await registry.list('guest'),[]);
 await assert.rejects(registry.invoke({instanceId:'workspace/title',operation:'read_state'},'guest'),denied);
});
test('writes require both host policy and authorization, and use native event path',async()=>{
 const control=field(), registry=new AtomCapabilityRegistry({authorize:permit,allowWrites:true});
 registerNativeField(registry,{id:'workspace/title',control});
 assert.deepEqual((await registry.invoke({instanceId:'workspace/title',operation:'read_state'},'editor')).value,'before');
 assert.deepEqual((await registry.invoke({instanceId:'workspace/title',operation:'set_value',input:{value:'after'}},'editor')).value,'after');
 assert.deepEqual(control.events,['input','change']);
 await assert.rejects(registry.invoke({instanceId:'workspace/title',operation:'set_value',input:{value:'forbidden'}},'guest'),denied);
});
test('native validity and sensitive field restrictions cannot be bypassed',async()=>{
 const control=field(), registry=new AtomCapabilityRegistry({authorize:permit,allowWrites:true});
 registerNativeField(registry,{id:'workspace/title',control});
 await assert.rejects(registry.invoke({instanceId:'workspace/title',operation:'set_value',input:{value:'a long invalid value'}},'editor'),e=>e.code==='FAILED');
 assert.equal(control.value,'before');
 control.disabled=true;
 await assert.rejects(registry.invoke({instanceId:'workspace/title',operation:'set_value',input:{value:'short'}},'editor'),e=>e.code==='FAILED');
 assert.equal(control.value,'before');
 assert.throws(()=>registerNativeField(registry,{id:'workspace/secret',control:{tagName:'INPUT',type:'password'}}),/non-sensitive/);
});
test('display writes invoke app source update instead of replacing decorative DOM',async()=>{
 let current=3;
 const registry=new AtomCapabilityRegistry({authorize:permit,allowWrites:true});
 registerDisplayValue(registry,{id:'inventory/count',read:()=>current,update:value=>{current=value;}});
 assert.deepEqual(await registry.invoke({instanceId:'inventory/count',operation:'set_value',input:{value:7}},'editor'),{value:7});
 assert.equal(current,7);
 assert.deepEqual(await registry.invoke({instanceId:'inventory/count',operation:'read_state'},'editor'),{value:7});
});
test('panel instance methods remain the only source of real panel state transitions',async()=>{
 const panel={
  attrs:new Map([['title','Search'],['edge','right']]),hidden:false,
  hasAttribute(name){return this.attrs.has(name);},
  getAttribute(name){return this.attrs.get(name)??null;},
  restore(){this.hidden=false;this.attrs.set('open','');},
  close(){this.attrs.delete('open');},
  dock(edge){if(edge==='floating')this.attrs.delete('edge');else this.attrs.set('edge',edge);this.attrs.set('open','');}
 };
 const registry=new AtomCapabilityRegistry({authorize:permit,allowWrites:true});
 registerPanelInstance(registry,{id:'workspace/search',panel});
 assert.equal((await registry.invoke({instanceId:'workspace/search',operation:'open'},'editor')).open,true);
 assert.equal((await registry.invoke({instanceId:'workspace/search',operation:'close'},'editor')).open,false);
 assert.equal((await registry.invoke({instanceId:'workspace/search',operation:'dock',input:{edge:'left'}},'editor')).edge,'left');
 await assert.rejects(registry.invoke({instanceId:'workspace/search',operation:'dock',input:{edge:'unknown'}},'editor'),e=>e.code==='INVALID_INPUT');
});
test('disposal, duplicate IDs and malformed input are rejected',async()=>{
 const registry=new AtomCapabilityRegistry({authorize:permit});
 const dispose=registerNativeField(registry,{id:'workspace/title',control:field()});
 assert.throws(()=>registerNativeField(registry,{id:'workspace/title',control:field()}),/Duplicate/);
 await assert.rejects(registry.invoke({instanceId:'workspace/title',operation:'read_state',input:{extra:1}},'editor'),e=>e.code==='INVALID_INPUT');
 dispose();dispose();
 assert.deepEqual(await registry.list('editor'),[]);
 await assert.rejects(registry.invoke({instanceId:'workspace/title',operation:'read_state'},'editor'),denied);
});
test('revoked grants prevent execution and output release',async()=>{
 let count=0, granted=true;
 const registry=new AtomCapabilityRegistry({allowWrites:true,authorize:()=>granted});
 registerDisplayValue(registry,{id:'inventory/count',read:()=>count,update:value=>{count=value;granted=false;}});
 await assert.rejects(registry.invoke({instanceId:'inventory/count',operation:'set_value',input:{value:3}},'any'),denied);
 assert.equal(count,3);
});
