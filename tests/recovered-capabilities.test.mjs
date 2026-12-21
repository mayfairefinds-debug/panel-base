import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gridCells} from '../dist/core/geometry.js';
import {newGameProject,editGameProject,stageRecoveredMap,stageRecoveredSeed,gameProjectBackup,readGameProjectBackup,gameProjectRepository} from '../dist/tools/game/game-project.js';
import {createGameSource} from '../dist/tools/game/game-source.js';
const hash='a'.repeat(64);
function map(){return {width:3,height:2,ground_data:[0,1,0,1,1,0],zone_data:[0,1,0,0,1,2],collision_data:[0,1,0,0,0,0],objects_data:[{id:'well',x:1,y:1,w:1,h:1,action:'battle'}]};}
function fixture(){const data=new Map();let fail=false,n=0,writes=0;const source=createGameSource(gameProjectRepository({getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');data.set(k,v);writes++;}}),{makeId:()=>String(++n)});return {source,data,fail:v=>{fail=v;},writes:()=>writes};}
function setup(s){s.create('World');s.edit(s.snapshot,{type:'tile',id:'t',name:'Tile',walkable:true});s.edit(s.snapshot,{type:'scene',id:'s',name:'Scene',width:3,height:2});}
test('bounded integer grid geometry includes endpoints, reverse sets, no duplicate rectangle cells',()=>{
 for(let x=0;x<6;x++)for(let y=0;y<6;y++){
  const a=gridCells(6,6,{tool:'line',start:{x:0,y:0},end:{x,y}}),b=gridCells(6,6,{tool:'line',start:{x,y},end:{x:0,y:0}});
  assert.deepEqual(a,b);assert.equal(a[0],0);assert.equal(a.at(-1),y*6+x);assert.equal(new Set(a).size,a.length);
 }
 assert.deepEqual(gridCells(2,3,{tool:'rectangle',start:{x:1,y:2},end:{x:0,y:0}}),[0,1,2,3,4,5]);
 assert.throws(()=>gridCells(65,65,{tool:'line',start:{x:0,y:0}}),/bounds/);
 for(const point of [{x:-1,y:0},{x:2,y:0},{x:.5,y:1},{x:NaN,y:0}])assert.throws(()=>gridCells(2,2,{tool:'line',start:point}),/bounds/);
});
test('connected fill respects row edges and null versus zero without mutating input; unrelated seating-grid domain',()=>{
 const cells=[0,1,0,0,1,0];assert.deepEqual(gridCells(3,2,{tool:'fill',start:{x:0,y:0},cells}),[0,3]);assert.deepEqual(cells,[0,1,0,0,1,0]);
 assert.deepEqual(gridCells(2,2,{tool:'fill',start:{x:0,y:0},cells:[null,0,0,0]}),[0]);
 assert.equal(gridCells(64,64,{tool:'fill',start:{x:0,y:0},cells:Array(4096).fill('available')}).length,4096);
});
test('multi-cell paint is atomic, protected/unloaded reject, backup retains exact changes',()=>{
 let p=newGameProject('World','p');p=editGameProject(p,{type:'tile',id:'t',name:'Tile',walkable:true});p=editGameProject(p,{type:'scene',id:'s',name:'Scene',width:3,height:2});
 const op={type:'grid-paint',sceneId:'s',tileId:'t',tool:'rectangle',start:{x:0,y:0},end:{x:2,y:1}};
 const before=structuredClone(p);p.scenes[0].overrides[4]={protected:true};assert.throws(()=>editGameProject(p,op),/protected/);assert.equal(p.scenes[0].cells.every(v=>v===null),true);
 p.scenes[0].loaded=false;assert.throws(()=>editGameProject(p,op),/unloaded/);
 const painted=editGameProject(before,op);assert.equal(painted.scenes[0].cells.filter(v=>v==='t').length,6);assert.deepEqual(readGameProjectBackup(gameProjectBackup(painted)),painted);
});
test('map stage preserves layers and actions as notes, rejects broken references/bounds and leaves input intact',()=>{
 const input=map(),copy=structuredClone(input),stage=stageRecoveredMap(input,{id:'recovered',sourceHash:hash});assert.deepEqual(input,copy);
 assert.equal(stage.project.scenes[0].cells.length,6);assert.equal(stage.project.records.every(r=>r.kind==='note'),true);
 assert.match(stage.project.records.at(-1).description,/battle/);assert.equal(stage.project.placements.length,0);
 assert.deepEqual(readGameProjectBackup(gameProjectBackup(stage.project)),stage.project);
 for(const bad of [{...map(),collision_data:[0]}, {...map(),collision_data:[0,3,0,0,0,0]}, {...map(),width:65},{...map(),objects_data:[...map().objects_data,...map().objects_data]}])assert.throws(()=>stageRecoveredMap(bad,{id:'r',sourceHash:hash}));
});
test('seed stage retains opaque mechanics, scoped ability links and collision/missing-link diagnostics',()=>{
 const seed={format:'panelbase-legacy-seed-stage',version:1,sourceHash:hash,records:[{sourceId:'SEED_ABILITIES:hit',collection:'SEED_ABILITIES',legacyId:'hit',data:{power:900}},{sourceId:'SEED_TYPES:old',collection:'SEED_TYPES',legacyId:'old',data:{ability_pool:['hit','missing']}}]};
 const result=stageRecoveredSeed(seed,{id:'seed'});assert.deepEqual(result.project.records[1].references,['legacy-seed-0']);assert.match(result.diagnostics[0],/unresolved ability missing/);assert.equal(result.project.records[0].kind,'note');assert.deepEqual(result.project.records[0].properties,{});
 assert.throws(()=>stageRecoveredSeed({...seed,records:[seed.records[0],seed.records[0]]},{id:'seed'}),/duplicate/);
 assert.throws(()=>stageRecoveredSeed({...seed,records:[{...seed.records[0],data:{bad:Infinity}}]},{id:'seed'}),/Nonfinite/);
});
test('separate promotion fences foreign/stale captures and preserves original project and failed saves',()=>{
 const f=fixture(),s=f.source;setup(s);const original=s.exportBackup(),target=s.snapshot,stage=stageRecoveredMap(map(),{id:'recovered',sourceHash:hash});
 const foreign=fixture().source;assert.equal(foreign.promoteRecovery(target,stage.project),false);
 s.selectCell(s.snapshot,'s',0);assert.equal(s.promoteRecovery(target,stage.project),false);
 f.fail(true);assert.equal(s.promoteRecovery(s.snapshot,stage.project),false);assert.equal(s.exportBackup(),original);
 f.fail(false);assert.equal(s.promoteRecovery(s.snapshot,stage.project),true);assert.equal(s.list().length,2);assert.equal(s.promoteRecovery(s.snapshot,stage.project),false);
 assert.equal(s.open('1'),true);assert.equal(s.exportBackup(),original);
});
test('History composition saves undo/redo atomically, fences scopes and resets on project open',()=>{
 const f=fixture(),s=f.source;setup(s);const target=s.snapshot;
 s.edit(target,{type:'grid-paint',sceneId:'s',tileId:'t',tool:'line',start:{x:0,y:0},end:{x:2,y:1}});const painted=s.exportBackup();
 assert.equal(s.undo(target),false);const current=s.snapshot;f.fail(true);assert.equal(s.undo(current),false);assert.equal(s.exportBackup(),painted);assert.equal(s.snapshot.canUndo,true);assert.equal(s.snapshot.canRedo,false);
 f.fail(false);assert.equal(s.undo(s.snapshot),true);assert.equal(s.snapshot.project.scenes[0].cells.every(v=>v===null),true);assert.equal(s.snapshot.canRedo,true);
 assert.equal(s.redo(s.snapshot),true);assert.equal(s.exportBackup(),painted);
 s.undo(s.snapshot);s.edit(s.snapshot,{type:'paint',sceneId:'s',index:0,tileId:'t'});assert.equal(s.snapshot.canRedo,false);
 s.create('Other');assert.equal(s.snapshot.canUndo,false);s.open('1');assert.equal(s.snapshot.canUndo,false);
});
test('seed extractor never executes Python calls or imports and reports duplicate identities',()=>{
 const dir=mkdtempSync(join(tmpdir(),'seed-recovery-')),path=join(dir,'seed.py');
 writeFileSync(path,"raise RuntimeError('must not execute')\nSEED_TYPES = [{'id':'a'}]\n");
 const run=()=>JSON.parse(execFileSync('python3',['scripts/recover-legacy-seed.py',path],{encoding:'utf8'}));assert.equal(run().records[0].legacyId,'a');
 writeFileSync(path,"SEED_TYPES = __import__('os').getcwd()\n");assert.throws(run);
 writeFileSync(path,"SEED_TYPES = [{'id':'a'}, {'id':'a'}]\n");assert.throws(run);
});
