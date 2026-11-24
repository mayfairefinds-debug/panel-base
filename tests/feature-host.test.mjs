import test from 'node:test';
import assert from 'node:assert/strict';
import {featureManifest} from '../dist/core/feature-contract.js';
import {FeatureHost} from '../dist/components/feature-host.js';
import {AtomCapabilityRegistry} from '../dist/core/atom-capabilities.js';
import {isBaseAsset} from '../apps/panel-base/serve.mjs';
import {readFile} from 'node:fs/promises';

const operation=(id,effect)=>({
 id,title:id,description:'Test operation '+id,effect,
 inputSchema:{type:'object',properties:{},additionalProperties:false},
 outputSchema:{type:'object',properties:{count:{type:'integer'}},required:['count'],additionalProperties:false}
});
const manifest=()=>({
 id:'example.counter',version:'1.0.0',title:'Example counter',
 entry:'./counter.js',permissions:[],view:{preferred:'floating',minimumWidth:320,minimumHeight:240},
 operations:[operation('read_state','read'),operation('increment','write')]
});
function panel(){
 const attrs=new Map(),children=[];
 return {
  id:'',hidden:false,children,removed:false,
  style:{setProperty(){}},
  setAttribute(k,v){attrs.set(k,String(v));},
  hasAttribute(k){return attrs.has(k);},
  getAttribute(k){return attrs.get(k)??null;},
  append(node){children.push(node);},
  remove(){this.removed=true;},
  restore(){this.hidden=false;attrs.set('open','');},
  close(){if(attrs.has('edge'))attrs.delete('open');else this.hidden=true;},
  dock(edge){attrs.set('edge',edge);}
 };
}
function setup({permission=true,factory}={}){
 const root={children:[],append(node){this.children.push(node);}};
 const registry=new AtomCapabilityRegistry({allowWrites:true,authorize:({principal,effect})=>
   principal==='owner'&&(effect==='read'||effect==='write')});
 const host=new FeatureHost({root,registry,grantPermissions:()=>permission,createPanel:panel});
 let disposed=0,count=0;
 const feature=factory??(()=>({
  node:{},dispose(){disposed++;},
  actions:{
   read_state:{validateInput:input=>Object.keys(input).length===0,execute:()=>({count}),validateOutput:data=>Number.isInteger(data.count)},
   increment:{validateInput:input=>Object.keys(input).length===0,execute:()=>({count:++count}),validateOutput:data=>Number.isInteger(data.count)}
  }
 }));
 host.install(manifest(),feature);
 return {root,registry,host,disposed:()=>disposed};
}

test('feature manifest validates identity, release, explicit permissions, view and connector action schemas',()=>{
 const m=featureManifest(manifest());
 assert.equal(m.id,'example.counter');
 assert.deepEqual(m.permissions,[]);
 for(const bad of [
  {...manifest(),id:'../unsafe'},
  {...manifest(),entry:'../../evil.js'},
  {...manifest(),version:'1.0'},
  {...manifest(),permissions:['camera','camera']},
  {...manifest(),view:{preferred:'window',minimumWidth:320,minimumHeight:240}},
  {...manifest(),operations:[operation('run','execute')]},
  {...manifest(),unknown:true}
 ])assert.throws(()=>featureManifest(bad));
});
test('host mounts real panel and registers feature and panel operations on existing registry',async()=>{
 const {root,host,registry,disposed}=setup();
 const instance=await host.mount('example.counter',{id:'item'});
 assert.equal(root.children.length,1);
 assert.equal(instance.panel.id,'feature-item');
 assert.deepEqual((await registry.list('owner')).map(x=>x.id),['features/item/actions','features/item/panel']);
 assert.deepEqual(await registry.invoke({instanceId:'features/item/actions',operation:'read_state'},'owner'),{count:0});
 assert.deepEqual(await registry.invoke({instanceId:'features/item/actions',operation:'increment'},'owner'),{count:1});
 assert.equal((await registry.invoke({instanceId:'features/item/panel',operation:'close'},'owner')).open,false);
 assert.equal((await registry.invoke({instanceId:'features/item/panel',operation:'open'},'owner')).open,true);
 assert.equal(host.unmount('item'),true);
 assert.equal(instance.panel.removed,true);
 assert.equal(disposed(),1);
 assert.deepEqual(await registry.list('owner'),[]);
 assert.equal(host.unmount('item'),false);
});
test('permission denial and invalid factories never mount or leak actions',async()=>{
 const denied=setup({permission:false});
 await assert.rejects(denied.host.mount('example.counter',{id:'item'}),/permissions denied/);
 assert.equal(denied.root.children.length,0);
 const broken=setup({factory:()=>({node:{},actions:{},dispose(){}})});
 await assert.rejects(broken.host.mount('example.counter',{id:'item'}),/Missing validated feature action/);
 assert.equal(broken.root.children.length,0);
 assert.deepEqual(await broken.registry.list('owner'),[]);
});
test('concurrent mounts reserve instance IDs and uninstallation requires clean teardown',async()=>{
 let release;
 const gate=new Promise(resolve=>release=resolve);
 const demo=setup({factory:async()=>{await gate;return {node:{},dispose(){},
  actions:{
   read_state:{validateInput:()=>true,execute:()=>({count:1}),validateOutput:()=>true},
   increment:{validateInput:()=>true,execute:()=>({count:2}),validateOutput:()=>true}
  }
 };}});
 const first=demo.host.mount('example.counter',{id:'item'});
 await assert.rejects(demo.host.mount('example.counter',{id:'item'}),/duplicate/);
 release();
 await first;
 assert.throws(()=>demo.host.install(manifest(),()=>{}),/unique/);
 demo.host.dispose();
 assert.equal(demo.host.instances.length,0);
});
test('demo route is served by PanelBase and does not import Merchant code',async()=>{
 for(const name of ['html','js','css'])assert.equal(isBaseAsset('/feature-host-demo.'+name),true);
 const demo=await readFile(new URL('../dist/feature-host-demo.js',import.meta.url),'utf8');
 const page=await readFile(new URL('../dist/feature-host-demo.html',import.meta.url),'utf8');
 assert.match(demo,/new FeatureHost/);
 assert.match(demo,/new PanelWorkspace/);
 assert.match(page,/feature-host-demo\.js/);
 assert.doesNotMatch(demo,/merchant\//);
});
