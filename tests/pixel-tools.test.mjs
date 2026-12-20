import test from 'node:test';
import assert from 'node:assert/strict';
import {DRAW_TOOLS,PATTERNS,bres,constrain,rectP,circP,triP,shapePoints,region,textPoints,patternPoints,stamp,strokePoints,shiftPixels,rectIndices,selectionBounds,copyPixels,pasteCells,hexToRGBA,rgbaToHex} from '../dist/core/pixel-tools.js';

test('tool registry lists every SlippSprite tool once with a unique shortcut',()=>{
 const ids=DRAW_TOOLS.map(t=>t.id),keys=DRAW_TOOLS.map(t=>t.key);
 for(const id of ['draw','erase','fill','select','rect','circle','line','tri','text','pattern','wand'])assert.ok(ids.includes(id),id);
 assert.equal(new Set(ids).size,ids.length);assert.equal(new Set(keys).size,keys.length);
});
test('Bresenham lines include both endpoints, reversed lines match',()=>{
 const a=bres(0,0,3,1),b=bres(3,1,0,0);
 assert.deepEqual(a[0],{x:0,y:0});assert.deepEqual(a.at(-1),{x:3,y:1});assert.equal(a.length,b.length);
});
test('Shift constrain snaps lines to 45 degrees and shapes to squares',()=>{
 assert.deepEqual(constrain(0,0,5,1,'line'),{x:5,y:0});assert.deepEqual(constrain(0,0,4,3,'line'),{x:4,y:4});assert.deepEqual(constrain(0,0,4,2,'rect'),{x:4,y:4});
});
test('shape outlines',()=>{
 assert.equal(rectP(0,0,2,2).length,12-4);assert.equal(rectP(0,0,2,2,true).length,9);
 assert.ok(circP(0,0,6,6).some(p=>p.x===6&&p.y===3));assert.ok(triP(0,0,4,4).some(p=>p.x===2&&p.y===0));
 assert.deepEqual(shapePoints('line',{x:0,y:0},{x:2,y:0}),[{x:0,y:0},{x:1,y:0},{x:2,y:0}]);
 assert.throws(()=>shapePoints('nope',{x:0,y:0},{x:1,y:1}));
});
test('region fill/wand is 4-connected and bounded',()=>{
 const px=[0,0,1, 1,0,1, 0,1,0];
 assert.deepEqual(region(px,3,3,0,0).sort(),[0,1,4]);assert.deepEqual(region(px,3,3,8,8),[]);
});
test('text uses the 5×7 font with 6px advance; patterns',()=>{
 const p=textPoints('I',0,0);assert.ok(p.every(q=>q.x<5&&q.y<7));assert.ok(p.length>0);
 assert.ok(textPoints('II',0,0).some(q=>q.x>=6));
 assert.equal(patternPoints('checker',4,4).length,8);assert.equal(PATTERNS.length,10);assert.throws(()=>patternPoints('x',2,2));
});
test('brush stamp is centred, clipped and unique',()=>{
 assert.deepEqual(stamp([{x:0,y:0}],1,4,4),[0]);
 assert.equal(stamp([{x:1,y:1}],3,4,4).length,9);assert.equal(stamp([{x:0,y:0}],3,4,4).length,4);
 assert.equal(stamp(strokePoints([{x:0,y:0},{x:3,y:0}]),1,4,4).length,4);
});
test('shift, selection bounds, copy and paste',()=>{
 assert.deepEqual(shiftPixels([1,2,3,4],2,2,1,0),[0,1,0,3]);
 const sel=rectIndices({x:1,y:1},{x:2,y:2},4,4);assert.deepEqual(sel,[5,6,9,10]);assert.deepEqual(selectionBounds(sel,4),{x:1,y:1,width:2,height:2});
 const px=Array(16).fill(0);px[5]=7;px[10]=9;const clip=copyPixels(px,4,4,sel);
 assert.deepEqual(clip,{width:2,height:2,pixels:[{dx:0,dy:0,v:7},{dx:1,dy:1,v:9}]});
 assert.deepEqual(pasteCells(clip,3,3,4,4),[[15,7]]);assert.equal(copyPixels(Array(4).fill(0),2,2),null);
 assert.equal(hexToRGBA('#ff3366'),0xff3366ff);assert.equal(rgbaToHex(0x00ff00ff),'#00ff00');
});
