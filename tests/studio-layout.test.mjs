import test from 'node:test';
import assert from 'node:assert/strict';
import {CANVAS,SCENES,defaultLayout,sanitizeLayout,sanitizeElement,elementLabel} from '../dist/merchant/studio-layout.js';
test('four independent default scene canvases',()=>{
 const layout=defaultLayout();
 assert.equal(SCENES.length,4);
 for(const scene of SCENES)assert.ok(layout.scenes[scene].length>=3);
 assert.equal(CANVAS.width,1920);
});
test('layout validation clamps arbitrary user geometry',()=>{
 const layout=sanitizeLayout({version:1,activeScene:'mystery',scenes:{
  mystery:[{id:'item1',type:'brand',x:99999,y:-400,w:99999,h:8,z:99999,text:'Hi'}],
  bench:[],evidence:[],verdict:[]
 }});
 const x=layout.scenes.mystery[0];
 assert.equal(x.x,0);
 assert.equal(x.y,0);
 assert.equal(x.w,1920);
 assert.equal(x.h,40);
 assert.equal(x.z,1000);
});
test('reject unknown widgets and truncate untrusted text',()=>{
 assert.equal(sanitizeElement({id:'bad',type:'malicious'}),null);
 const x=sanitizeElement({id:'name',type:'text',text:'x'.repeat(300)});
 assert.equal(x.text.length,240);
});
test('source text remains editable; live bindings are derived safely',()=>{
 const e={type:'test',text:'',id:'test1'};
 assert.match(elementLabel(e,{test:{label:'Magnet',reading:'No attraction'}}),/Magnet/);
 assert.equal(elementLabel({type:'text',text:'Welcome'},null),'Welcome');
});
