import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionTerm,collectionRows,matchesTerm} from '../dist/core/collection-query.js';
import {createItemHandoff} from '../dist/merchant/item-handoff.js';
import {createShowsSource} from '../dist/merchant/shows-source.js';
const fields=[{key:'title',label:'Item'},{key:'price',label:'Price'}],rows=[{id:'a',title:'Silver ring',price:200,privateNote:'Hidden'},{id:'b',title:'Gold ring',price:15},{id:'c',title:'Vase',price:null}];
test('tag rules use only explicit fields and partial values, scope fields and combine with AND',()=>{
 const ring=collectionTerm('ring',fields),silver=collectionTerm('Item:sil',fields);assert.equal(matchesTerm(rows[0],ring,fields),true);assert.deepEqual(collectionRows(rows,fields,{terms:[ring,silver]}).map(r=>r.id),['a']);assert.equal(matchesTerm(rows[0],collectionTerm('Hidden',fields),fields),false);assert.throws(()=>collectionTerm('privateNote:Hidden',fields));assert.throws(()=>collectionTerm('Price:',fields));
});
test('collection sorting is numeric, stable, missing-last and does not mutate records',()=>{
 const before=structuredClone(rows);assert.deepEqual(collectionRows(rows,fields,{sort:'price'}).map(r=>r.id),['b','a','c']);assert.deepEqual(collectionRows(rows,fields,{sort:'price',direction:'desc'}).map(r=>r.id),['a','b','c']);assert.deepEqual(rows,before);
});
test('opaque handoff tickets cannot move across scopes or survive drag end',()=>{
 const handoff=createItemHandoff(),data=new Map(),event={dataTransfer:{setData:(k,v)=>data.set(k,v),getData:k=>data.get(k)||''}},scope={userId:'a',workspaceId:'b'};
 handoff.connect(scope);handoff.start(event,'item-one');assert.equal(handoff.resolve(event),'item-one');assert.equal([...data.values()].includes('item-one'),false);handoff.end();assert.equal(handoff.resolve(event),null);handoff.start(event,'item-one');handoff.connect({userId:'other',workspaceId:'b'});assert.equal(handoff.resolve(event),null);handoff.clear();
});
test('Shows uses the supplied inventory without making another catalog request',async()=>{
 const calls=[];const source=createShowsSource({sharedInventory:true,refreshInventory:async()=>calls.push('shared-refresh'),client:{call:async path=>{calls.push(path);return {shows:{},version:0};}}});await source.connect({userId:'a',workspaceId:'b',accessToken:'fixture'});assert.deepEqual(calls,['/shows']);source.setInventory({phase:'ready',items:[{id:'a',status:'draft'}],warnings:[],nextOffset:50,storeMore:false});assert.equal(source.state.items.length,1);assert.match(source.state.warnings.join(),/More inventory/);await source.refreshInventory();assert.equal(calls.at(-1),'shared-refresh');source.disconnect();source.setInventory({phase:'ready',items:[{id:'late'}]});assert.deepEqual(source.state.items,[]);source.dispose();
});
