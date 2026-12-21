import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGraph,editGraph} from '../dist/core/descriptive-graph.js';
import {DataChannel} from '../dist/core/data.js';
import {dataDescriptor,validCharts} from '../dist/core/descriptor.js';
import {queryRows} from '../dist/core/collections.js';
const graph={id:'g',nodes:[{id:'a',label:'A',x:0,y:0},{id:'b',label:'B',x:150,y:0}],edges:[]};
test('descriptive graph preserves source and removes incident edges',()=>{
 const linked=editGraph(graph,{type:'connect',edge:{id:'e',from:'a',to:'b',label:'requires'}});
 assert.equal(graph.edges.length,0);
 const removed=editGraph(linked,{type:'remove',id:'a'});
 assert.equal(removed.edges.length,0);assert.equal(linked.edges.length,1);
});
test('reject duplicate IDs, dangling connections and nonfinite positions',()=>{
 assert.throws(()=>editGraph(graph,{type:'add',node:graph.nodes[0]}));
 assert.throws(()=>editGraph(graph,{type:'connect',edge:{id:'e',from:'a',to:'missing',label:''}}));
 assert.throws(()=>editGraph(graph,{type:'move',id:'a',x:NaN,y:0}));
});
test('cycles are descriptive; explicit references remain data',()=>{
 let next=editGraph(graph,{type:'connect',edge:{id:'a-b',from:'a',to:'b',label:''}});
 next=editGraph(next,{type:'connect',edge:{id:'b-a',from:'b',to:'a',label:''}});
 next=editGraph(next,{type:'reference',id:'a',reference:{sourceId:'items',scopeId:'shop',recordId:'a'}});
 assert.equal(validateGraph(next).edges.length,2);
 assert.equal(next.nodes[0].reference.scopeId,'shop');
});
test('existing descriptor and channel support distinct domain fixtures',()=>{
 const world=new DataChannel({scopeId:'world',revision:1,datasets:[{id:'tiles',rows:[{id:'a',name:'Grass',height:0},{id:'b',name:'Water',height:null}]}]});
 const shop=new DataChannel({scopeId:'shop',revision:2,datasets:[{id:'stock',rows:[{id:'a',name:'Ring',cost:12}]}]});
 const d=dataDescriptor(world.snapshot.datasets[0]);
 assert.equal(queryRows(d.rows,{query:'Grass'}).total,1);
 assert.equal(d.rows[0].height,0);assert.equal(d.rows[1].height,null);
 assert.ok(validCharts(d).includes('bar'));
 world.update({revision:3});assert.equal(shop.snapshot.revision,2);
});
test('graph bounds reject oversized documents and preserve valid boundary coordinates',()=>{
 assert.throws(()=>validateGraph({...graph,nodes:Array(1001).fill(graph.nodes[0])}));
 assert.throws(()=>editGraph(graph,{type:'rename',id:'a',label:'x'.repeat(201)}));
 assert.throws(()=>editGraph(graph,{type:'move',id:'a',x:100001,y:0}));
 assert.equal(editGraph(graph,{type:'move',id:'a',x:100000,y:100000}).nodes[0].x,100000);
});
