import test from 'node:test';
import assert from 'node:assert/strict';
import {newGameProject,editGameProject,gameProjectBackup,readGameProjectBackup,validateGameProject} from '../dist/tools/game/game-project.js';
import {GAME_KINDS} from '../dist/tools/game/game-definitions.js';
import {previewGameDesign,gameRuntimeHandoff} from '../dist/tools/game/game-preview.js';
import {createGameSource} from '../dist/tools/game/game-source.js';
import {gameProjectRepository} from '../dist/tools/game/game-project.js';
const record=(id,kind,properties={})=>({id,kind,name:id,description:'Research',references:[],properties});
const edit=(p,op)=>editGameProject(p,op);
function fixture(){let p=newGameProject('Design','design');for(const kind of GAME_KINDS)p=edit(p,{type:'record',record:record(kind,kind)});p=edit(p,{type:'tile',id:'grass',name:'Grass',walkable:true});return edit(p,{type:'scene',id:'world',name:'World',width:2,height:2});}
test('every definition kind, spatial frame, placement and cell override survives complete backup',()=>{
 let p=fixture();p=edit(p,{type:'frame',sceneId:'world',id:'detail',name:'Detail',width:4,height:4,cellSize:0.25});
 p=edit(p,{type:'paint',sceneId:'world',frameId:'detail',index:15,tileId:'grass'});
 p=edit(p,{type:'cell-properties',sceneId:'world',frameId:'detail',index:15,properties:{height:0,walkable:false,protected:true,wind:'West',sky:'Overcast',permissionId:'permission'}});
 p=edit(p,{type:'structure-placement',placement:{id:'instance',structureId:'structure',sceneId:'world',x:-2,y:3}});
 assert.deepEqual(readGameProjectBackup(gameProjectBackup(p)),p);assert.equal(p.scenes[0].cells[3],null);assert.equal(p.scenes[0].frames[0].cells[15],'grass');
 assert.throws(()=>edit(p,{type:'paint',sceneId:'world',frameId:'detail',index:15,tileId:null}),/protected/);
 assert.equal(JSON.parse(gameRuntimeHandoff(p)).backup.project.records.length,GAME_KINDS.length);
});
test('generation protects manually erased cells, overrides, authored tiles and distinct unloaded extents',()=>{
 let p=fixture();p=edit(p,{type:'paint',sceneId:'world',index:0,tileId:null});p=edit(p,{type:'cell-properties',sceneId:'world',index:1,properties:{height:0}});
 p=edit(p,{type:'generate',sceneId:'world',indices:[0,1,2,3],tileId:'grass'});
 assert.deepEqual(p.scenes[0].cells,[null,null,'grass','grass']);assert.equal(p.scenes[0].overrides[2].origin,'generated');
 p.scenes[0].loaded=false;assert.throws(()=>edit(p,{type:'paint',sceneId:'world',index:0,tileId:'grass'}),/unloaded/);assert.throws(()=>edit(p,{type:'generate',sceneId:'world',indices:[0],tileId:'grass'}),/unloaded/);
});
test('missing typed references, malformed quantities, coordinates and numeric fields reject atomically',()=>{
 const p=fixture(),before=JSON.stringify(p);
 for(const op of [{type:'record',record:record('r','recipe',{components:[{itemId:'missing',quantity:108}]})},{type:'record',record:record('r','recipe',{components:[{itemId:'item',quantity:1.5}]})},{type:'record',record:record('r','skill',{growthMode:'points'})},{type:'record',record:record('r','item',{mass:NaN})},{type:'structure-placement',placement:{id:'p',structureId:'item',sceneId:'world',x:0,y:0}},{type:'cell-properties',sceneId:'world',index:0,properties:{height:Infinity}}])assert.throws(()=>edit(p,op));
 assert.equal(JSON.stringify(p),before);
});
test('mala coverage, partial loss and replacement compare explicit inputs without writing definitions',()=>{
 let p=fixture();for(const id of ['beads','string','wax'])p=edit(p,{type:'record',record:record(id,'item')});
 p=edit(p,{type:'record',record:record('mala','recipe',{components:[{itemId:'beads',quantity:108},{itemId:'string',quantity:1},{itemId:'wax',quantity:1}],assembly:'Thread counted beads, then wax'})});
 p=edit(p,{type:'record',record:record('quality','rule',{input:'skillXP',operator:'mul',operand:2})});
 const before=JSON.stringify(p),inventory=[{id:'beads',quantity:108},{id:'string',quantity:1},{id:'wax',quantity:1}];
 const novice=previewGameDesign(p,{recipeId:'mala',inventory,values:{skillXP:'1'}}),expert=previewGameDesign(p,{recipeId:'mala',inventory,values:{skillXP:'50'}});
 assert.equal(novice.coverage.ratio,1);assert.equal(novice.calculations.find(r=>r.id==='quality').outputs[0].value,'2.000000');assert.equal(expert.calculations.find(r=>r.id==='quality').outputs[0].value,'100.000000');
 const failed=previewGameDesign(p,{recipeId:'mala',inventory,loss:[{id:'beads',quantity:20}]});assert.deepEqual(failed.coverage.missing,[{id:'beads',quantity:20}]);
 const recovered=previewGameDesign(p,{recipeId:'mala',inventory,loss:[{id:'beads',quantity:20}],replacement:[{id:'beads',quantity:20}]});assert.equal(recovered.coverage.ratio,1);
 assert.throws(()=>previewGameDesign(p,{inventory,loss:[{id:'beads',quantity:109}]}),/exceeds/);assert.equal(JSON.stringify(p),before);
});
test('parallel activities, unknown values and restricted creation remain explicit preview results',()=>{
 let p=fixture();p=edit(p,{type:'record',record:record('fish','action',{parallel:true})});p=edit(p,{type:'record',record:record('fight','action',{parallel:true})});p=edit(p,{type:'record',record:record('quality','rule',{input:'XP',operator:'add',operand:0})});
 p=edit(p,{type:'record',record:record('scope','permission',{allows:['entity'],denies:['creature']})});
 const result=previewGameDesign(p,{activities:['fish','fight'],permissionId:'scope',requested:['creature']});
 assert(result.activities.every(r=>r.status==='configured'));assert.equal(result.creation.status,'restricted');assert.equal(result.calculations.find(r=>r.id==='quality').status,'unknown');
});
test('source disposal rejects operations and detaches subscribers; reload recovers from stale library',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},a=createGameSource(gameProjectRepository(storage),{makeId:()=> 'a'}),b=createGameSource(gameProjectRepository(storage),{makeId:()=> 'b'});
 assert(a.create('A'));assert.equal(b.create('B'),false);assert(b.reload());assert(b.create('B'));
 assert(a.reload());let calls=0;a.subscribe(()=>calls++);a.dispose();assert.equal(a.create('C'),false);assert.equal(a.selectProject(a.snapshot),false);assert.equal(calls,1);assert.throws(()=>a.subscribe(()=>{}),/disposed/);
});
test('solo coverage composes baseline/grants/restrictions and independent actor inputs without fixed rules',()=>{
 let p=fixture();for(const id of ['fish','fight','heal'])p=edit(p,{type:'record',record:record(id,'action',{parallel:true})});
 p=edit(p,{type:'record',record:record('player','entity',{baseline:['fish','heal']})});p=edit(p,{type:'record',record:record('tank','specialization',{grants:['fight'],restrictions:['heal']})});
 p=edit(p,{type:'record',record:record('ally','companion',{skills:['skill']})});p=edit(p,{type:'record',record:record('bag','container',{capacity:108,capacityUnit:'units'})});
 const result=previewGameDesign(p,{playerId:'player',specializationId:'tank',requiredActions:['fish','fight','heal'],assignments:[{actorId:'player',actionId:'fish',xp:0},{actorId:'ally',actionId:'fight',xp:35}],inventory:[{id:'item',quantity:109}],containerId:'bag'});
 assert.equal(result.solo.status,'missing-capabilities');assert.deepEqual(result.solo.missing,['heal']);assert.deepEqual(result.parallel.map(r=>r.xp),[0,35]);assert.equal(result.capacity.status,'over-capacity');
 assert.equal(previewGameDesign(p,{playerId:'player',requiredActions:['fish','heal']}).solo.status,'covered');assert.equal(previewGameDesign(p).solo.status,'unknown');
});
test('corrupt library recovery export preserves exact bytes and reload never replaces bad data',()=>{
 const data=new Map([['panelbase-game-project-v2','{broken'],['unrelated','keep']]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const source=createGameSource(gameProjectRepository(storage));assert.equal(source.snapshot.blocked,true);assert.equal(source.create('Lost'),false);assert.equal(source.reload(),false);assert.equal(JSON.parse(source.exportRecovery()).current,'{broken');assert.equal(data.get('unrelated'),'keep');assert.equal(data.get('panelbase-game-project-v2'),'{broken');
});
test('authored conditional XP/quality expressions reuse typed evaluator, unknowns and static validation',()=>{
 const decimal=v=>({literal:{type:'decimal',value:v,dimension:{unit:null,currency:null}}}),ref={ref:'XP'};
 let p=fixture();p=edit(p,{type:'record',record:record('conditional','rule',{inputs:[{id:'XP',type:'decimal',label:'Crafting XP',unit:null}],expression:{op:'if',args:[{op:'gte',args:[ref,decimal('50')]},decimal('9'),decimal('2')]},outputType:'decimal'})});
 assert.equal(previewGameDesign(p,{values:{XP:'0'}}).calculations.find(r=>r.id==='conditional').outputs[0].value,'2.000000');assert.equal(previewGameDesign(p,{values:{XP:'50'}}).calculations.find(r=>r.id==='conditional').outputs[0].value,'9.000000');
 assert.equal(previewGameDesign(p).calculations.find(r=>r.id==='conditional').status,'unknown');
 assert.throws(()=>edit(p,{type:'record',record:record('bad','rule',{inputs:[],expression:{ref:'missing'}})}));
});
test('creation identity collisions and property-patch retargeting never replace existing records',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},s=createGameSource(gameProjectRepository(storage),{makeId:()=> 'collision'});assert(s.create('Original'));const before=[...data];assert.equal(s.create('Replacement'),false);assert.equal(s.snapshot.project.name,'Original');assert.deepEqual([...data],before);
 const p=fixture();assert.throws(()=>edit(p,{type:'tile-properties',id:'grass',properties:{id:'other'}}),/immutable/);
});
test('graph content shares project backup, stale write rejection and storage failure preservation',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const s=createGameSource(gameProjectRepository(storage));s.create('Graphs');
 const graph={id:'design',nodes:[{id:'a',label:'Input',x:0,y:0}],edges:[]},target=s.snapshot;
 assert.equal(s.edit(target,{type:'graph',graph}),true);
 assert.equal(s.edit(target,{type:'graph',graph:{...graph,nodes:[]}}),false);
 const reopened=readGameProjectBackup(s.exportBackup());assert.deepEqual(reopened.graphs,[graph]);
 const other=createGameSource(gameProjectRepository(storage));assert.deepEqual(other.snapshot.project.graphs,[graph]);
 storage.setItem=()=>{throw Error('quota');};assert.equal(s.edit(s.snapshot,{type:'graph',graph:{...graph,nodes:[]}}),false);
 assert.deepEqual(s.snapshot.project.graphs,[graph]);s.dispose();other.dispose();
});
test('scenario comparison bounds long display names and preserves unknown observations',async()=>{
 const {gameScenarioComparison}=await import('../dist/tools/game/game-preview.js');
 const result=previewGameDesign(fixture());const config=gameScenarioComparison([1,2].map(i=>({id:String(i),label:'n'.repeat(243),revision:i,result})));
 assert.equal(config.records[0].label.length,200);assert.equal(config.records[0].values.covered.value,null);
 assert.equal(config.records[0].values.revision.value,1);
});
test('authored XP samples persist without selecting a growth curve or unlock policy',()=>{
 const milestones=[{xp:0,output:1},{xp:100,output:2.5},{xp:900,output:3}];
 const p=edit(newGameProject('XP','xp'),{type:'record',record:record('growth','growth',{milestones})});
 assert.deepEqual(readGameProjectBackup(gameProjectBackup(p)).records[0].properties,{milestones});
 for(const bad of [[{xp:-1,output:2}],[{xp:0,output:null}],[{xp:0,output:1},{xp:0,output:2}]])assert.throws(()=>edit(p,{type:'record',record:record('growth','growth',{milestones:bad})}),/XP samples/);
});
