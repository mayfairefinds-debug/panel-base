import test from 'node:test';
import assert from 'node:assert/strict';
import { gameModule } from '../dist/core/game-module.js';
import { createAssembly, addModule, wirePort } from '../dist/core/game-assembly.js';
import { createContext, navigateIn, navigateOut, canNavigateOut, getBreadcrumbs, getAvailableEntrances, getCurrentModule, getCurrentScale, findParentModules, getScaleDepth, canNavigateDeeper } from '../dist/core/game-navigation.js';

const world = () => gameModule({ id: 'world', name: 'World Map', scale: 'world', ports: [{ id: 'to-region', type: 'entrance', position: { x: 0, y: 0 } }] });
const regionMod = () => gameModule({ id: 'region', name: 'Forest Region', scale: 'region', ports: [{ id: 'to-town', type: 'entrance', position: { x: 5, y: 5 } }] });
const town = () => gameModule({ id: 'town', name: 'Forest Town', scale: 'area', ports: [
  { id: 'to-house', type: 'entrance', position: { x: 10, y: 10 } },
  { id: 'to-shop', type: 'entrance', position: { x: 12, y: 10 } }
]});
const house = () => gameModule({ id: 'house', name: 'Player House', scale: 'interior' });
const shop = () => gameModule({ id: 'shop', name: 'General Store', scale: 'interior' });

function fullAssembly() {
  let a = createAssembly({ id: 'game', name: 'Full Game' });
  a = addModule(a, world());
  a = addModule(a, regionMod());
  a = addModule(a, town());
  a = addModule(a, house());
  a = addModule(a, shop());
  a = wirePort(a, 'world', 'to-region', 'region');
  a = wirePort(a, 'region', 'to-town', 'town');
  a = wirePort(a, 'town', 'to-house', 'house');
  a = wirePort(a, 'town', 'to-shop', 'shop');
  return a;
}

test('createContext starts at specified module', () => {
  const a = fullAssembly();
  const ctx = createContext(a, 'world');
  assert.equal(ctx.current, 'world');
  assert.deepEqual(ctx.path, ['world']);
  assert(Object.isFrozen(ctx));
});

test('createContext rejects unknown module', () => {
  assert.throws(() => createContext(fullAssembly(), 'missing'), /not in assembly/);
});

test('navigateIn zooms through entrance to next scale', () => {
  const a = fullAssembly();
  let ctx = createContext(a, 'world');
  ctx = navigateIn(ctx, a, 'to-region');
  assert.equal(ctx.current, 'region');
  assert.deepEqual(ctx.path, ['world', 'region']);
  ctx = navigateIn(ctx, a, 'to-town');
  assert.equal(ctx.current, 'town');
  assert.deepEqual(ctx.path, ['world', 'region', 'town']);
  ctx = navigateIn(ctx, a, 'to-house');
  assert.equal(ctx.current, 'house');
  assert.deepEqual(ctx.path, ['world', 'region', 'town', 'house']);
});

test('navigateIn rejects non-entrance port', () => {
  const a = addModule(createAssembly({ id: 'a', name: 'A' }),
    gameModule({ id: 'm', name: 'M', scale: 'area', ports: [{ id: 'slot', type: 'npc-slot', position: { x: 0, y: 0 } }] }));
  const ctx = createContext(a, 'm');
  assert.throws(() => navigateIn(ctx, a, 'slot'), /not an entrance/);
});

test('navigateIn rejects unconnected entrance', () => {
  const a = addModule(createAssembly({ id: 'a', name: 'A' }),
    gameModule({ id: 'm', name: 'M', scale: 'area', ports: [{ id: 'door', type: 'entrance', position: { x: 0, y: 0 } }] }));
  const ctx = createContext(a, 'm');
  assert.throws(() => navigateIn(ctx, a, 'door'), /not connected/);
});

test('navigateOut goes back one level', () => {
  const a = fullAssembly();
  let ctx = createContext(a, 'world');
  ctx = navigateIn(ctx, a, 'to-region');
  ctx = navigateIn(ctx, a, 'to-town');
  ctx = navigateOut(ctx);
  assert.equal(ctx.current, 'region');
  assert.deepEqual(ctx.path, ['world', 'region']);
  ctx = navigateOut(ctx);
  assert.equal(ctx.current, 'world');
});

test('navigateOut rejects at root', () => {
  const a = fullAssembly();
  const ctx = createContext(a, 'world');
  assert.throws(() => navigateOut(ctx), /root module/);
});

test('canNavigateOut reflects path depth', () => {
  const a = fullAssembly();
  let ctx = createContext(a, 'world');
  assert.equal(canNavigateOut(ctx), false);
  ctx = navigateIn(ctx, a, 'to-region');
  assert.equal(canNavigateOut(ctx), true);
});

test('getBreadcrumbs shows the full path with names and scales', () => {
  const a = fullAssembly();
  let ctx = createContext(a, 'world');
  ctx = navigateIn(ctx, a, 'to-region');
  ctx = navigateIn(ctx, a, 'to-town');
  const crumbs = getBreadcrumbs(ctx, a);
  assert.equal(crumbs.length, 3);
  assert.deepEqual(crumbs.map(c => c.name), ['World Map', 'Forest Region', 'Forest Town']);
  assert.deepEqual(crumbs.map(c => c.scale), ['world', 'region', 'area']);
});

test('getAvailableEntrances lists connected entrance ports', () => {
  const a = fullAssembly();
  const ctx = createContext(a, 'town');
  const entrances = getAvailableEntrances(ctx, a);
  assert.equal(entrances.length, 2);
  assert.deepEqual(entrances.map(e => e.targetModuleId).sort(), ['house', 'shop']);
  assert.equal(entrances[0].targetScale, 'interior');
});

test('getAvailableEntrances returns empty when no entrances are connected', () => {
  const a = addModule(createAssembly({ id: 'a', name: 'A' }), house());
  const ctx = createContext(a, 'house');
  assert.deepEqual(getAvailableEntrances(ctx, a), []);
});

test('getCurrentModule and getCurrentScale', () => {
  const a = fullAssembly();
  const ctx = createContext(a, 'town');
  assert.equal(getCurrentModule(ctx, a).id, 'town');
  assert.equal(getCurrentScale(ctx, a), 'area');
});

test('findParentModules locates modules with entrances pointing here', () => {
  const a = fullAssembly();
  const parents = findParentModules(a, 'town');
  assert.equal(parents.length, 1);
  assert.equal(parents[0].moduleId, 'region');
  const houseParents = findParentModules(a, 'house');
  assert.equal(houseParents.length, 1);
  assert.equal(houseParents[0].moduleId, 'town');
  const worldParents = findParentModules(a, 'world');
  assert.equal(worldParents.length, 0);
});

test('getScaleDepth returns SCALES index', () => {
  const a = fullAssembly();
  assert.equal(getScaleDepth(createContext(a, 'world'), a), 0);
  assert.equal(getScaleDepth(createContext(a, 'region'), a), 1);
  assert.equal(getScaleDepth(createContext(a, 'town'), a), 2);
  assert.equal(getScaleDepth(createContext(a, 'house'), a), 3);
});

test('canNavigateDeeper is true when connected entrances exist', () => {
  const a = fullAssembly();
  assert.equal(canNavigateDeeper(createContext(a, 'world'), a), true);
  assert.equal(canNavigateDeeper(createContext(a, 'town'), a), true);
  assert.equal(canNavigateDeeper(createContext(a, 'house'), a), false);
});

test('all navigation results are frozen', () => {
  const a = fullAssembly();
  let ctx = createContext(a, 'world');
  assert(Object.isFrozen(ctx));
  ctx = navigateIn(ctx, a, 'to-region');
  assert(Object.isFrozen(ctx));
  assert(Object.isFrozen(getBreadcrumbs(ctx, a)));
  assert(Object.isFrozen(getAvailableEntrances(ctx, a)));
  assert(Object.isFrozen(findParentModules(a, 'region')));
});
