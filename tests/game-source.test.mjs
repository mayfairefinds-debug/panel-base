import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameSource} from '../dist/tools/game/game-source.js';
import {gameProjectRepository} from '../dist/tools/game/game-project.js';
function fixture(){const data=new Map();let fail=false,n=0,writes=0;const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');writes++;data.set(k,v);}};const source=createGameSource(gameProjectRepository(storage),{makeId:()=>String(++n)});return {source,data,fail:()=>{fail=true;},writes:()=>writes};}
function setup(s){assert.equal(s.create('World'),true);assert.equal(s.edit(s.snapshot,{type:'tile',id:'grass',name:'Grass',walkable:true}),true);assert.equal(s.edit(s.snapshot,{type:'scene',id:'room',name:'Room',width:2,height:2}),true);}
test('shared subscribers see selection without writing records',()=>{
 const f=fixture(),s=f.source;setup(s);let a,b;
 const stopA=s.subscribe(v=>a=v),stopB=s.subscribe(v=>b=v);
 const before=f.writes();
 assert.equal(s.selectCell(s.snapshot,'room',2),true);
 assert.equal(a.cellIndex,2);assert.equal(b,a);assert.equal(f.writes(),before);
 stopA();s.selectCell(s.snapshot,'room',1);assert.equal(a.cellIndex,2);assert.equal(b.cellIndex,1);stopB();
});
test('source snapshots immutable; stale edits and cross-project targets rejected',()=>{
 const f=fixture(),s=f.source;setup(s);const old=s.snapshot;
 assert.throws(()=>{old.project.tiles[0].name='Wrong';},TypeError);
 assert.equal(s.edit(old,{type:'paint',sceneId:'room',index:0,tileId:'grass'}),true);
 assert.equal(s.edit(old,{type:'paint',sceneId:'room',index:1,tileId:'grass'}),false);
 assert.equal(s.create('Other'),true);
 assert.equal(s.edit(old,{type:'tile',id:'bad',name:'Wrong',walkable:true}),false);
 assert.equal(s.snapshot.project.tiles.length,0);
 assert.equal(s.open(old.projectId),true);
 assert.deepEqual(s.snapshot.project.scenes[0].cells,['grass',null,null,null]);
});
test('independent sources and selection never leak',()=>{
 const a=fixture(),b=fixture();setup(a.source);setup(b.source);
 assert.equal(a.source.edit(b.source.snapshot,{type:'paint',sceneId:'room',index:0,tileId:'grass'}),false);
 a.source.selectCell(a.source.snapshot,'room',3);
 assert.equal(b.source.snapshot.cellIndex,null);
 a.source.edit(a.source.snapshot,{type:'paint',sceneId:'room',index:3,tileId:'grass'});
 assert.deepEqual(b.source.snapshot.project.scenes[0].cells,[null,null,null,null]);
});
test('failed write leaves prior record and revision intact',()=>{
 const f=fixture(),s=f.source;setup(s);const before=s.snapshot;f.fail();
 assert.equal(s.edit(before,{type:'paint',sceneId:'room',index:0,tileId:'grass'}),false);
 assert.equal(s.snapshot.revision,before.revision);assert.deepEqual(s.snapshot.project,before.project);
 assert.match(s.snapshot.message,/quota/);
});
test('invalid selection leaves state unchanged',()=>{
 const s=fixture().source;setup(s);const before=s.snapshot;
 assert.equal(s.selectCell(before,'room',4),false);
 assert.equal(s.selectScene(before,'missing'),false);
 assert.equal(s.selectBrush(before,'missing'),false);
 assert.equal(s.snapshot,before);
});
test('game adapter consumes CTX generations and exposes disposable independent consumer bindings',()=>{
 const f=fixture(),s=f.source;setup(s);const a=s.bindContext(),b=s.bindContext();
 const observed=[];a.subscribe(v=>observed.push(v.recordId));s.selectCell(s.snapshot,'room',0);const old=s.snapshot,token=a.capture();
 assert.equal(a.snapshot.sourceId,'game-project');assert.equal(a.snapshot.scopeId,s.snapshot.projectId);assert.equal(a.snapshot.recordId,'room:base:0');
 assert.throws(()=>b.assertCurrent(token),/foreign/);s.selectCell(s.snapshot,'room',1);s.selectCell(s.snapshot,'room',0);
 assert.equal(s.snapshot.revision,old.revision);assert.equal(s.edit(old,{type:'paint',sceneId:'room',index:0,tileId:'grass'}),false);assert.match(s.snapshot.message,/Stale/);
 assert.deepEqual(s.snapshot.project.scenes[0].cells,[null,null,null,null]);assert.equal(a.isCurrent(token),false);
 const before=observed.length;a.dispose();s.selectCell(s.snapshot,'room',2);assert.equal(observed.length,before);assert.equal(b.snapshot.recordId,'room:base:2');
 const active=b.capture();s.create('Another');assert.equal(b.isCurrent(active),false);assert.throws(()=>b.snapshot);assert.equal(s.bindContext().snapshot.scopeId,s.snapshot.projectId);s.dispose();
});
test('typed selection, frame and brush changes invalidate captures even with colliding IDs',()=>{
 const f=fixture(),s=f.source;setup(s);
 s.edit(s.snapshot,{type:'tile',id:'room',name:'Room tile',walkable:true});
 s.selectBrush(s.snapshot,'room');const tile=s.snapshot;
 s.selectScene(s.snapshot,'room');assert.equal(s.edit(tile,{type:'permission',id:'grass',walkable:false}),false);
 s.edit(s.snapshot,{type:'frame',sceneId:'room',id:'detail',name:'Detail',width:2,height:2,cellSize:0.5});
 s.selectScene(s.snapshot,'room');const base=s.snapshot;
 s.selectFrame(s.snapshot,'detail');assert.equal(s.edit(base,{type:'permission',id:'grass',walkable:false}),false);
 s.selectBrush(s.snapshot,'grass');const brush=s.snapshot;
 s.selectBrush(s.snapshot,null);assert.equal(s.edit(brush,{type:'permission',id:'grass',walkable:false}),false);
 assert.equal(s.snapshot.project.tiles.find(t=>t.id==='grass').walkable,true);s.dispose();
});
