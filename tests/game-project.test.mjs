import test from 'node:test';
import assert from 'node:assert/strict';
import {newGameProject,editGameProject,gameProjectRepository,validateGameProject} from '../dist/game-project.js';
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
