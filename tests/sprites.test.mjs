import test from 'node:test';
import assert from 'node:assert/strict';
import {newSprite,validateSprite,editSprite,renderSprite,partState,spriteSheet} from '../dist/core/sprites.js';
const red=0xff0000ff,blue=0x0000ffff;
function partDoc(){let d=newSprite('Parts',3,2);d.frames[0].pixels=[red,0,blue,0,0,0];d=editSprite(d,{type:'animation',frameId:'frame-1',length:3,stepMs:100});return editSprite(d,{type:'part',part:{id:'p',name:'Pixel',rect:{x:0,y:0,width:1,height:1},pivotX:0,pivotY:0,keys:[{frame:0,x:0,y:0,rotation:0},{frame:2,x:2,y:0,rotation:90}]}});}
test('RGBA paints, connected regions, large-grid extension and original data remain exact',()=>{
 const d=newSprite('Tile',2,3),edited=editSprite(d,{type:'paint',frameId:'frame-1',color:red,start:{x:1,y:2},end:{x:0,y:0},tool:'rectangle'});
 assert.deepEqual(d.frames[0].pixels,[0,0,0,0,0,0]);assert.deepEqual(edited.frames[0].pixels,Array(6).fill(red));
 const large=editSprite(newSprite('Icon',128,64),{type:'paint',frameId:'frame-1',color:0x007f7f80,start:{x:0,y:0},tool:'fill'});assert.equal(large.frames[0].pixels[8191],0x007f7f80);
 assert.throws(()=>editSprite(d,{type:'paint',frameId:'missing',color:red,start:{x:0,y:0}}));
});
test('non-square rotations swap dimensions and four turns preserve every RGBA pixel',()=>{
 let d=newSprite('Uneven',3,2);d.frames[0].pixels=[1,2,3,4,5,6];const original=structuredClone(d);
 d=editSprite(d,{type:'transform',transform:'rotate'});assert.deepEqual([d.width,d.height,d.frames[0].pixels],[2,3,[4,1,5,2,6,3]]);
 for(let i=0;i<3;i++)d=editSprite(d,{type:'transform',transform:'rotate'});assert.deepEqual(d,original);
 for(const transform of ['flip-h','flip-v'])assert.deepEqual(editSprite(editSprite(d,{type:'transform',transform}),{type:'transform',transform}),d);
});
test('ordered frames and frame timing export deterministically without changing sources',()=>{
 let d=newSprite('Signal',1,1);d.frames[0].pixels=[red];d=editSprite(d,{type:'add-frame',id:'blue',copyFrom:'frame-1',duration:200});d.frames[1].pixels=[blue];
 const sheet=spriteSheet(d);assert.deepEqual(sheet.pixels,[red,blue]);assert.deepEqual(sheet.frames.map(f=>[f.id,f.duration]),[['frame-1',100],['blue',200]]);
 d=editSprite(d,{type:'move-frame',frameId:'blue',index:0});assert.deepEqual(spriteSheet(d).pixels,[blue,red]);assert.deepEqual(spriteSheet(d),spriteSheet(structuredClone(d)));
 assert.throws(()=>editSprite(d,{type:'add-frame',id:'blue'}));assert.throws(()=>editSprite(d,{type:'frame-duration',frameId:'blue',duration:0}));
});
test('part interpolation holds endpoints, uses signed angles and explicit replacement of a key',()=>{
 const d=partDoc(),keys=d.animation.parts[0].keys;assert.equal(partState(keys,-2).x,0);assert.equal(partState(keys,100).x,2);assert.deepEqual(partState(keys,1),{x:1,y:0,rotation:45});
 assert.equal(renderSprite(d,{timeFrame:0}).pixels[0],red);assert.equal(renderSprite(d,{timeFrame:2}).pixels[2],red);assert.equal(d.frames[0].pixels[0],red);
 const edit=editSprite(d,{type:'keyframe',partId:'p',key:{frame:2,x:-2,y:0,rotation:-90}});assert.equal(edit.animation.parts[0].keys.length,2);assert.deepEqual(renderSprite(edit,{timeFrame:2}).pixels,[0,0,blue,0,0,0]);
 assert.throws(()=>validateSprite({...d,animation:{...d.animation,parts:[{...d.animation.parts[0],keys:[keys[0],keys[0]]}]}}));
});
test('pivot transform and inverse nearest-neighbor sampling retain opaque pixels and clip bounds',()=>{
 let d=partDoc();const before=renderSprite(d,{timeFrame:0});d=editSprite(d,{type:'transform',transform:'rotate'});const turned=renderSprite(d,{timeFrame:0});assert.equal(turned.width,2);assert.equal(turned.height,3);assert.equal(turned.pixels.filter(v=>v!==0).length,before.pixels.filter(v=>v!==0).length);
 assert.throws(()=>editSprite(d,{type:'animation',frameId:'frame-1',length:1,stepMs:100}),/keyframes/);
 const sheet=spriteSheet(d,{mode:'parts',columns:2});assert.deepEqual(sheet.frames.map(f=>f.duration),[100,100,100]);
});
test('transparent parts composite over earlier parts and semi-transparent source-over retains alpha',()=>{
 let d=newSprite('Composite',2,1);d.frames[0].pixels=[0xff000080,blue];d=editSprite(d,{type:'animation',frameId:'frame-1',length:1,stepMs:100});
 d=editSprite(d,{type:'part',part:{id:'p',name:'Overlay',rect:{x:0,y:0,width:1,height:1},pivotX:0,pivotY:0,keys:[{frame:0,x:1,y:0,rotation:0}]}});
 assert.equal(renderSprite(d,{timeFrame:0}).pixels[1],0x80007fff);
 d.frames[0].pixels[0]=0;assert.equal(renderSprite(d,{timeFrame:0}).pixels[1],blue);
});
test('malformed data rejects before an edit; independent arbitrary-domain documents do not share identity',()=>{
 const a=newSprite('UI cursor',1,1),b=newSprite('World tile',1,1);editSprite(a,{type:'paint',frameId:'frame-1',color:red,start:{x:0,y:0}});assert.equal(b.frames[0].pixels[0],0);
 for(const v of [NaN,-1,0x100000000])assert.throws(()=>validateSprite({...a,frames:[{...a.frames[0],pixels:[v]}]}));
 assert.throws(()=>validateSprite({...a,width:300}));assert.throws(()=>spriteSheet(a,{columns:0}));
});

import {createSpriteDraft} from '../dist/tools/assets/sprite-draft.js';
test('shared History handles whole-document inverse/redo, stale tokens and independent source lifetimes',()=>{
 const a=createSpriteDraft({document:newSprite('Tile'),scopeId:'a'}),b=createSpriteDraft({document:newSprite('Logo'),scopeId:'b'}),old=a.snapshot.target;
 a.edit(old,{type:'paint',frameId:'frame-1',color:red,start:{x:0,y:0}});assert.throws(()=>a.undo(old));assert.throws(()=>b.undo(a.snapshot.target));a.undo(a.snapshot.target);assert.equal(a.snapshot.document.frames[0].pixels[0],0);a.redo(a.snapshot.target);assert.equal(a.snapshot.document.frames[0].pixels[0],red);assert.equal(b.snapshot.document.frames[0].pixels[0],0);a.dispose();assert.throws(()=>a.edit(old,{}));b.dispose();
});
test('failed Save retains the draft and history; pending Save locks edits and disposal fences receipts',async()=>{
 let resolve,fail=true;const a=createSpriteDraft({document:newSprite('Tile'),save:async()=>{if(fail)throw Error('conflict');return new Promise(r=>{resolve=r;});}});
 a.edit(a.snapshot.target,{type:'paint',frameId:'frame-1',color:red,start:{x:0,y:0}});await assert.rejects(a.save(a.snapshot.target),/conflict/);assert.equal(a.snapshot.dirty,true);assert.equal(a.snapshot.canUndo,true);
 fail=false;const pending=a.save(a.snapshot.target);assert.equal(a.snapshot.saving,true);assert.throws(()=>a.undo(a.snapshot.target),/save/);a.dispose();resolve({reference:{assetId:'a',versionId:'v'}});await pending;
});

import {rgbaPNG} from '../dist/platform/export.js';
import {inflateSync} from 'node:zlib';
import {validateAsset,validateAssetReference} from '../dist/core/assets.js';
test('PNG stores every supplied RGBA byte including transparent and low-alpha RGB',async()=>{
 const png=await rgbaPNG({width:3,height:1,pixels:[0x01020301,0x10203000,0xff001080]}),bytes=Buffer.from(await png.arrayBuffer()),chunks=[];let at=8;
 while(at<bytes.length){const size=bytes.readUInt32BE(at),type=bytes.toString('ascii',at+4,at+8);if(type==='IDAT')chunks.push(bytes.subarray(at+8,at+8+size));at+=size+12;}
 assert.deepEqual([...inflateSync(Buffer.concat(chunks))],[0,1,2,3,1,16,32,48,0,255,0,16,128]);
});
test('one finalized pixel stroke is one reversible history step; malformed asset references reject',()=>{
 const s=createSpriteDraft({document:newSprite('Sketch',8,8)});s.edit(s.snapshot.target,{type:'stroke',frameId:'frame-1',points:[{x:0,y:0},{x:7,y:7},{x:0,y:7}],color:red});assert.equal(s.snapshot.canUndo,true);s.undo(s.snapshot.target);assert.equal(s.snapshot.document.frames[0].pixels.every(v=>v===0),true);assert.equal(s.snapshot.canUndo,false);s.dispose();
 assert.deepEqual(validateAssetReference({assetId:'asset-a',versionId:null}),{assetId:'asset-a',versionId:null});for(const ref of [{assetId:'',versionId:null},{assetId:'asset-a',versionId:0},{notebookId:'b',entryId:'e',revisionId:null}])assert.throws(()=>validateAssetReference(ref));
 assert.throws(()=>validateAsset({format:'panelbase-asset'}));
});

test('explicit canvas resizing preserves frame pixels and rejects silent data loss',()=>{
 const original=newSprite('Resize',2,2);original.frames[0].pixels=[red,0,0,blue];
 const expanded=editSprite(original,{type:'resize',width:4,height:3});
 assert.equal(expanded.width,4);assert.equal(expanded.height,3);assert.equal(expanded.frames[0].pixels[0],red);assert.equal(expanded.frames[0].pixels[5],blue);assert.equal(expanded.frames[0].pixels.length,12);
 assert.deepEqual(original.frames[0].pixels,[red,0,0,blue]);
 assert.deepEqual(editSprite(expanded,{type:'resize',width:2,height:2}),original);
 assert.throws(()=>editSprite(original,{type:'resize',width:1,height:1}),/painted pixels/);
 assert.throws(()=>editSprite(original,{type:'resize',width:257,height:2}));
 const part=partDoc();assert.throws(()=>editSprite(part,{type:'resize',width:1,height:1}));
 const frames=editSprite(original,{type:'add-frame',id:'other',copyFrom:'frame-1'});const resized=editSprite(frames,{type:'resize',width:3,height:3});assert.equal(resized.frames[1].pixels[4],blue);
});

test('layers composite visible planes, survive resize/rotate/frames and merge down',async()=>{
 const {newSprite,editSprite,validateSprite}=await import('../dist/core/sprites.js');
 let d=newSprite('Layers',4,4);
 d=editSprite(d,{type:'set-pixels',frameId:'frame-1',cells:[[0,0x00ff00ff]]});
 d=editSprite(d,{type:'add-layer',id:'top',name:'Top'});
 assert.equal(d.layers.length,2);assert.equal(d.frames[0].layers[0][0],0x00ff00ff);
 d=editSprite(d,{type:'set-pixels',frameId:'frame-1',layerId:'top',cells:[[0,0xff0000ff],[1,0x0000ff80]]});
 assert.equal(d.frames[0].pixels[0],0xff0000ff);assert.notEqual(d.frames[0].pixels[1],0);
 d=editSprite(d,{type:'layer-visibility',layerId:'top',visible:false});assert.equal(d.frames[0].pixels[0],0x00ff00ff);assert.equal(d.frames[0].pixels[1],0);
 d=editSprite(d,{type:'layer-visibility',layerId:'top',visible:true});
 d=editSprite(d,{type:'add-frame',id:'f2',copyFrom:'frame-1'});assert.equal(d.frames[1].layers.length,2);
 d=editSprite(d,{type:'resize',width:6,height:4});d=editSprite(d,{type:'transform',transform:'rotate'});
 assert.equal(d.width,4);assert.equal(d.height,6);assert.ok(d.frames.every(f=>f.layers.every(p=>p.length===24)&&f.pixels.length===24));
 d=editSprite(d,{type:'move-layer',layerId:'top',index:0});assert.equal(d.layers[0].id,'top');
 d=editSprite(d,{type:'move-layer',layerId:'top',index:1});
 d=editSprite(d,{type:'merge-layer-down',layerId:'top'});assert.equal(d.layers.length,1);
 assert.throws(()=>editSprite(d,{type:'delete-layer',layerId:d.layers[0].id}),/at least one/);
 assert.throws(()=>validateSprite({...d,frames:d.frames.map(f=>({...f,layers:[]}))}),/layers/);
 const legacy=newSprite('Legacy',2,2);assert.equal(validateSprite(legacy).layers,undefined);
});
test('set-pixels, shift and all-frame-durations validate their input',async()=>{
 const {newSprite,editSprite}=await import('../dist/core/sprites.js');
 let d=newSprite('Ops',3,3);
 assert.throws(()=>editSprite(d,{type:'set-pixels',frameId:'frame-1',cells:[[9,1]]}),/cell/);
 d=editSprite(d,{type:'set-pixels',frameId:'frame-1',cells:[[0,0xffffffff]]});
 d=editSprite(d,{type:'shift',frameId:'frame-1',dx:1,dy:1});assert.equal(d.frames[0].pixels[4],0xffffffff);assert.equal(d.frames[0].pixels[0],0);
 d=editSprite(d,{type:'add-frame',id:'b',index:0});assert.equal(d.frames[0].id,'b');
 d=editSprite(d,{type:'all-frame-durations',duration:125});assert.ok(d.frames.every(f=>f.duration===125));
});
