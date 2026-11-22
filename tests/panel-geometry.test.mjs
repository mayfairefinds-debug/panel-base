import test from 'node:test';import assert from 'node:assert/strict';
import {resizePanelRect,RESIZE_EDGES} from '../dist/core/panel-geometry.js';
const rect={x:200,y:180,width:300,height:240},bounds={left:0,top:40,right:1000,bottom:760};
test('all eight resize directions preserve opposite edges and leave source geometry intact',()=>{
 for(const edge of RESIZE_EDGES){const next=resizePanelRect(rect,edge,edge.includes('w')?-20:20,edge.includes('n')?-20:20,bounds);
 assert.equal(next.width,rect.width+(/[ew]/.test(edge)?20:0));assert.equal(next.height,rect.height+(/[ns]/.test(edge)?20:0));
 if(edge.includes('w'))assert.equal(next.x+next.width,rect.x+rect.width);else assert.equal(next.x,rect.x);
 if(edge.includes('n'))assert.equal(next.y+next.height,rect.y+rect.height);else assert.equal(next.y,rect.y);
 }assert.deepEqual(rect,{x:200,y:180,width:300,height:240});
});
test('resize clamps to the owner, reserved header and minimum dimensions; invalid geometry fails',()=>{
 assert.deepEqual(resizePanelRect(rect,'nw',-999,-999,bounds),{x:0,y:40,width:500,height:380});
 const small=resizePanelRect(rect,'se',-999,-999,bounds);assert.equal(small.width,160);assert.equal(small.height,80);
 const large=resizePanelRect(rect,'se',999,999,bounds);assert.equal(large.x+large.width,1000);assert.equal(large.y+large.height,760);
 assert.throws(()=>resizePanelRect(rect,'bad',0,0,bounds),TypeError);assert.throws(()=>resizePanelRect(rect,'e',NaN,0,bounds),TypeError);
});
import {normalizePanel} from '../dist/core/layout.js';
test('saved panel geometry validates dimensions and explicit free layout without trusting CSS',()=>{
 const saved=normalizePanel({id:'panel',w:'450px',h:'300px',flyoutWidth:'320px',flyoutHeight:'600px',freeLayout:true});assert.equal(saved.w,'450px');assert.equal(saved.freeLayout,true);
 const bad=normalizePanel({id:'panel',w:'url(evil)',h:'-4px',flyoutWidth:'calc(100%)',freeLayout:'yes'});assert.equal(bad.w,null);assert.equal(bad.h,null);assert.equal(bad.flyoutWidth,null);assert.equal(bad.freeLayout,false);
});
