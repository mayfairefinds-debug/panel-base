import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultConfigurationLayout,applyMembership,withMissingPanels,layoutChanged,layoutStatus} from '../dist/core/configuration-layouts.js';

const defaults = new Map([
  ['bar-brand', {hidden:false, placement:'bar', barOrder:'0', x:'', y:''}],
  ['welcome', {hidden:false, x:'40px', y:'80px', w:'300px', h:'200px'}],
  ['draw-tools-panel', {hidden:true, edge:'left', x:'40px', y:'80px'}],
  ['game-scene-panel', {hidden:true, x:'350px', y:'100px'}],
]);
const toolIds = new Set(['draw-tools-panel','game-scene-panel']);
const isShell = id => id.startsWith('bar-');
const workspace = {minimizeTo:'icons-bottom'};
const state = (layout, id) => layout.panels.find(panel => panel.id === id);

test('a configuration default shows only its tools plus the shell', () => {
  const layout = defaultConfigurationLayout({defaults, tools:['draw-tools-panel'], toolIds, isShell, workspace});
  assert.equal(state(layout, 'draw-tools-panel').hidden, false);
  assert.equal(state(layout, 'game-scene-panel').hidden, true);
  assert.equal(state(layout, 'welcome').hidden, true, 'demo panel hidden in a tool configuration');
  assert.equal(state(layout, 'bar-brand').hidden, false, 'shell stays');
  assert.equal(state(layout, 'draw-tools-panel').edge, 'left');
  assert.equal(state(layout, 'draw-tools-panel').open, false);
});

test('the toolless Default configuration keeps shipped visibility', () => {
  const layout = defaultConfigurationLayout({defaults, tools:[], toolIds, isShell, workspace});
  assert.equal(state(layout, 'welcome').hidden, false);
  assert.equal(state(layout, 'draw-tools-panel').hidden, true);
});

test('notes are hidden in tool configurations and keep their place in Default', () => {
  const note = {id:'custom-note', hidden:false, x:'10px', y:'20px'};
  assert.equal(state(defaultConfigurationLayout({defaults, tools:['draw-tools-panel'], toolIds, isShell, workspace, extraPanels:[note]}), 'custom-note').hidden, true);
  assert.deepEqual(state(defaultConfigurationLayout({defaults, tools:[], toolIds, isShell, workspace, extraPanels:[note]}), 'custom-note'), note);
});

test('membership overrides a saved layout without moving panels', () => {
  const saved = {version:1, workspace, groups:[], panels:[
    {id:'game-scene-panel', hidden:false, x:'1px'}, {id:'draw-tools-panel', hidden:false, x:'2px'}, {id:'welcome', hidden:false},
  ]};
  const layout = applyMembership(saved, {tools:['draw-tools-panel'], toolIds, isShell});
  assert.equal(state(layout, 'game-scene-panel').hidden, true);
  assert.equal(state(layout, 'game-scene-panel').x, '1px');
  assert.equal(state(layout, 'draw-tools-panel').hidden, false);
  assert.equal(state(layout, 'welcome').hidden, true);
});

test('saved layouts gain panels added after they were saved', () => {
  const fallback = defaultConfigurationLayout({defaults, tools:['draw-tools-panel'], toolIds, isShell, workspace});
  const saved = {version:1, workspace, groups:[], panels:[{id:'draw-tools-panel', x:'9px'}]};
  const merged = withMissingPanels(saved, fallback);
  assert.equal(state(merged, 'draw-tools-panel').x, '9px');
  assert.ok(state(merged, 'game-scene-panel'));
  assert.equal(merged.panels.length, fallback.panels.length);
});

test('change detection ignores flyout open state, notes and panels opened later', () => {
  const baseline = {groups:[], panels:[{id:'a', x:'1px', y:'1px', open:false, edge:'left'}, {id:'note', x:'0px'}]};
  const same = {groups:[], panels:[{id:'a', x:'1px', y:'1px', open:true, edge:'left'}, {id:'note', x:'50px'}, {id:'later', x:'5px'}]};
  assert.equal(layoutChanged(same, baseline, id => id === 'note'), false);
  const moved = {groups:[], panels:[{id:'a', x:'2px', y:'1px', edge:'left'}]};
  assert.equal(layoutChanged(moved, baseline), true);
  const docked = {groups:[], panels:[{id:'a', x:'1px', y:'1px', edge:'right'}]};
  assert.equal(layoutChanged(docked, baseline), true);
  assert.equal(layoutChanged({groups:[{id:'g', members:['a']}], panels:baseline.panels}, baseline), true, 'grouping is a layout change');
  assert.equal(layoutChanged(null, baseline), false);
});

test('status reads Changed over Saved over Default', () => {
  assert.equal(layoutStatus({changed:false, saved:false}), 'default');
  assert.equal(layoutStatus({changed:false, saved:true}), 'saved');
  assert.equal(layoutStatus({changed:true, saved:true}), 'changed');
  assert.equal(layoutStatus({changed:true, saved:false}), 'changed');
});
