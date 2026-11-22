import test from 'node:test';
import assert from 'node:assert/strict';
import { merchantCompactDefaults, merchantCompactLayout } from '../dist/merchant/workspace-settings.js';
import { panelLayout } from '../dist/core/panel-settings.js';
const rectangle = value => Object.fromEntries(['x', 'y', 'w', 'h'].map(key => [key, parseFloat(value[key])]));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
test('compact desktop defaults fit a single owner with independent capture, input, list and viewer', () => {
  for (const [width, height] of [[1920,1080],[1440,900],[1366,768],[1280,720],[1024,768],[800,600]]) {
    const defaults = merchantCompactDefaults({ width, height }), rects = Object.values(defaults).map(rectangle);
    for (const rect of rects) { assert.ok(rect.x >= 0 && rect.y >= 40 && rect.w > 0 && rect.h > 0); assert.ok(rect.x + rect.w <= width && rect.y + rect.h <= height, JSON.stringify({ width, height, rect })); }
    const camera=rectangle(defaults['merchant-intake']),form=rectangle(defaults['merchant-input']),list=rectangle(defaults['merchant-inventory']),viewer=rectangle(defaults['merchant-item-viewer']);
    assert.equal(overlap(camera,form),false);assert.equal(overlap(list,viewer),false);assert.equal(overlap(camera,viewer),false);assert.equal(overlap(form,viewer),false);
    if(width>=1280){assert.equal(overlap(camera,list),false);assert.equal(overlap(form,list),false);}
    assert.deepEqual(rectangle(defaults['merchant-queue']),list);assert.deepEqual(rectangle(defaults['merchant-shows']),list);
  }
});
test('compact layout changes geometry without hiding currently open sources or modifying unrelated state', () => {
  const original={version:1,workspace:{minimizeTo:'icons-center'},groups:[{id:'logical',label:'Keep membership',members:['merchant-input','merchant-intake'],locked:false,attachment:'none'}],panels:[{id:'merchant-input',hidden:true,minimized:true},{id:'merchant-intake',hidden:true},{id:'merchant-item-viewer',hidden:true},{id:'merchant-inventory',hidden:false},{id:'merchant-queue',hidden:false},{id:'merchant-connections',hidden:false,x:'99px',w:'400px'}]};
  const baseline=structuredClone(original),layout=merchantCompactLayout(original,{width:1440,height:900},{activeList:'merchant-queue'});
  assert.deepEqual(original,baseline);assert.deepEqual(layout.groups,baseline.groups);assert.deepEqual(layout.workspace,baseline.workspace);assert.deepEqual(layout.panels.at(-1),baseline.panels.at(-1));
  assert.equal(layout.panels.find(p=>p.id==='merchant-input').hidden,false);assert.equal(layout.panels.find(p=>p.id==='merchant-input').minimized,false);assert.equal(layout.panels.find(p=>p.id==='merchant-queue').hidden,false);assert.equal(layout.panels.find(p=>p.id==='merchant-inventory').hidden,false);
  assert.doesNotThrow(()=>panelLayout(layout));
});
test('explicit reflow rejects protected work panels before changing their group/geometry', () => {
  const snapshot={version:1,groups:[{id:'locked',label:'Linked',members:['merchant-input'],locked:true,attachment:'none'}],panels:[{id:'merchant-input',x:'200px'}]},copy=structuredClone(snapshot);
  assert.throws(()=>merchantCompactLayout(snapshot,{width:1440,height:900}),/position-locked/);assert.deepEqual(snapshot,copy);
  assert.throws(()=>merchantCompactLayout({...snapshot,groups:[]},{width:1440,height:900},{protectedIds:['merchant-input']}),/Unpin/);
});
test('narrow defaults remain bounded for the native stacked fallback and invalid owners reject', () => {
  const defaults=merchantCompactDefaults({width:390,height:844});assert.equal(defaults['merchant-item-viewer'].w,'366px');assert.equal(defaults['merchant-input'].freeLayout,false);
  assert.throws(()=>merchantCompactDefaults({width:NaN,height:900}));assert.throws(()=>merchantCompactDefaults({width:200,height:900}));
});
