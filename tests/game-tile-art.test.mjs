import test from 'node:test';
import assert from 'node:assert/strict';
import {newGameProject,editGameProject,validateGameProject} from '../dist/tools/game/game-project.js';

test('tiles can pin drawn artwork and clear it; invalid references reject',()=>{
 let p=newGameProject('Map','proj');
 p=editGameProject(p,{type:'tile',id:'grass',name:'Grass',walkable:true});
 p=editGameProject(p,{type:'tile-art',id:'grass',art:{assetId:'asset-1',versionId:'v-2'}});
 assert.deepEqual(p.tiles[0].art,{assetId:'asset-1',versionId:'v-2'});
 assert.deepEqual(validateGameProject(p).tiles[0].art,{assetId:'asset-1',versionId:'v-2'});
 assert.throws(()=>editGameProject(p,{type:'tile-art',id:'grass',art:{assetId:'bad id!'}}));
 assert.throws(()=>editGameProject(p,{type:'tile-art',id:'missing',art:null}),/Unknown tile/);
 p=editGameProject(p,{type:'tile-art',id:'grass',art:null});assert.equal(p.tiles[0].art,undefined);
});
