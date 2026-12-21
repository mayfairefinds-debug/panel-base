import test from 'node:test';
import assert from 'node:assert/strict';
import {newGameProject,editGameProject,gameProjectRepository,validateGameProject,gameProjectBackup,readGameProjectBackup} from '../dist/tools/game/game-project.js';
const make=()=>newGameProject('World','world');
const tile={type:'tile',id:'grass',name:'Grass',walkable:true};
const scene={type:'scene',id:'room',name:'Room',width:2,height:2};
test('bank, scene, paint, erase and permissions use stable IDs',()=>{
 const initial=make();
 let p=editGameProject(editGameProject(initial,tile),scene);
 p=editGameProject(p,{type:'paint',sceneId:'room',index:2,tileId:'grass'});
 assert.deepEqual(p.scenes[0].cells,[null,null,'grass',null]);
 p=editGameProject(p,{type:'permission',id:'grass',walkable:false});
 assert.equal(p.tiles[0].walkable,false);
 p=editGameProject(p,{type:'paint',sceneId:'room',index:2,tileId:null});
 assert.equal(p.scenes[0].cells[2],null);
 assert.deepEqual(initial.tiles,[]);
});
test('invalid operations do not mutate existing project',()=>{
 const p=editGameProject(editGameProject(make(),tile),scene),before=JSON.stringify(p);
 for(const op of [tile,{...scene,width:65},{type:'paint',sceneId:'room',index:0,tileId:'missing'},{type:'paint',sceneId:'room',index:4,tileId:'grass'},{type:'permission',id:'grass',walkable:'yes'}])
  assert.throws(()=>editGameProject(p,op));
 assert.equal(JSON.stringify(p),before);
});
test('repository reload and failed save preserve last valid record',()=>{
 let raw=null,fail=false;
 const repo=gameProjectRepository({getItem:()=>raw,setItem:(key,value)=>{if(fail)throw Error('quota');raw=value;}});
 assert.equal(repo.load(),null);
 const p=editGameProject(make(),tile);repo.save(p);
 assert.deepEqual(repo.load(),p);
 fail=true;assert.throws(()=>repo.save(editGameProject(p,scene)));
 assert.deepEqual(repo.load(),p);
 raw='{';assert.throws(()=>repo.load());
});
test('unknown tile references are rejected on load',()=>{
 const p=editGameProject(make(),scene);p.scenes[0].cells[0]='missing';
 assert.throws(()=>validateGameProject(p));
});

test('legacy project migrates on explicit save, named projects remain isolated',()=>{
 const data=new Map([['panelbase-game-project-v1',JSON.stringify(make())]]);
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const repo=gameProjectRepository(storage);
 assert.equal(repo.load().id,'world');
 assert.equal(data.has('panelbase-game-project-v2'),false);
 const other=newGameProject('Other','other');repo.save(other);
 assert.deepEqual(repo.list().map(p=>p.id),['world','other']);
 assert.equal(repo.open('world').id,'world');
 assert.equal(gameProjectRepository(storage).load().id,'world');
 assert.equal(JSON.parse(data.get('panelbase-game-project-v1')).id,'world');
});
test('backup round trip, duplicate import and corrupt backup never overwrite',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const repo=gameProjectRepository(storage),p=editGameProject(editGameProject(make(),tile),scene);
 const text=gameProjectBackup(p);
 assert.deepEqual(readGameProjectBackup(text),p);
 repo.importBackup(text);
 const before=[...data];
 assert.throws(()=>repo.importBackup(text),/already exists/);
 assert.throws(()=>repo.importBackup('{'));
 assert.deepEqual([...data],before);
});
test('observed stale project library cannot overwrite newer save',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const a=gameProjectRepository(storage),b=gameProjectRepository(storage);
 a.load();b.load();a.save(make());
 assert.throws(()=>b.save(newGameProject('Other','other')),/changed/);
 assert.equal(a.load().id,'world');
});
