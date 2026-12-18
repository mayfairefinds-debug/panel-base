import test from 'node:test';
import assert from 'node:assert/strict';
import { gameModule, PORT_TYPES } from '../dist/core/game-module.js';
import { createAssembly, addModule, addDefinition, wirePort, bindPort } from '../dist/core/game-assembly.js';
import { filterModules, searchModules, findCompatibleModules, findCompatibleDefinitions, searchDefinitions, summarizeAssembly, BROWSER_LIMITS } from '../dist/core/game-browser.js';

const modules = [
  gameModule({ id: 'town-a', name: 'Harbor Town', author: 'alice', scale: 'area', tags: ['coastal', 'starter'], ports: [{ id: 'door', type: 'entrance', position: { x: 0, y: 0 } }] }),
  gameModule({ id: 'town-b', name: 'Mountain Village', author: 'bob', scale: 'area', tags: ['mountain'], ports: [{ id: 'slot', type: 'npc-slot', position: { x: 0, y: 0 } }] }),
  gameModule({ id: 'room-1', name: 'Tavern Interior', author: 'alice', scale: 'interior', tags: ['coastal', 'building'] }),
  gameModule({ id: 'overworld', name: 'Main Region', author: 'bob', scale: 'region', ports: [{ id: 'gate', type: 'entrance', position: { x: 0, y: 0 } }] }),
  gameModule({ id: 'big-map', name: 'World Map', author: 'carol', scale: 'world' })
];

test('filterModules by scale', () => {
  assert.equal(filterModules(modules, { scale: 'area' }).length, 2);
  assert.equal(filterModules(modules, { scale: 'interior' }).length, 1);
  assert.equal(filterModules(modules, { scale: 'world' }).length, 1);
});

test('filterModules by author', () => {
  assert.equal(filterModules(modules, { author: 'alice' }).length, 2);
  assert.equal(filterModules(modules, { author: 'Alice' }).length, 2);
  assert.equal(filterModules(modules, { author: 'carol' }).length, 1);
});

test('filterModules by tags', () => {
  assert.equal(filterModules(modules, { tags: ['coastal'] }).length, 2);
  assert.equal(filterModules(modules, { tags: ['mountain'] }).length, 1);
  assert.equal(filterModules(modules, { tags: ['coastal', 'mountain'] }).length, 3);
});

test('filterModules by port type', () => {
  assert.equal(filterModules(modules, { hasPortType: 'entrance' }).length, 2);
  assert.equal(filterModules(modules, { hasPortType: 'npc-slot' }).length, 1);
});

test('filterModules combines filters', () => {
  assert.equal(filterModules(modules, { scale: 'area', author: 'alice' }).length, 1);
  assert.equal(filterModules(modules, { scale: 'area', tags: ['coastal'] }).length, 1);
});

test('filterModules with no filters returns all (up to limit)', () => {
  assert.equal(filterModules(modules, {}).length, 5);
});

test('filterModules rejects invalid scale', () => {
  assert.throws(() => filterModules(modules, { scale: 'city' }), /Invalid scale/);
});

test('searchModules finds by name', () => {
  const result = searchModules(modules, 'Harbor');
  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'town-a');
});

test('searchModules finds by description, author, tags', () => {
  assert.ok(searchModules(modules, 'alice').length >= 2);
  assert.ok(searchModules(modules, 'coastal').length >= 2);
});

test('searchModules ranks by match count', () => {
  const result = searchModules(modules, 'alice coastal');
  assert.equal(result[0].id, 'town-a');
});

test('searchModules with empty query returns all', () => {
  assert.equal(searchModules(modules, '').length, 5);
  assert.equal(searchModules(modules, '   ').length, 5);
});

test('searchModules rejects oversized query', () => {
  assert.throws(() => searchModules(modules, 'x'.repeat(BROWSER_LIMITS.maxQueryLength + 1)), /Invalid search/);
});

test('findCompatibleModules for entrance port finds correct scale', () => {
  const result = findCompatibleModules(modules, modules[0], 'door');
  assert.ok(result.every(m => m.scale === 'interior'));
  assert.equal(result.length, 1);
});

test('findCompatibleModules for region entrance finds area modules', () => {
  const result = findCompatibleModules(modules, modules[3], 'gate');
  assert.ok(result.every(m => m.scale === 'area'));
  assert.equal(result.length, 2);
});

test('findCompatibleModules excludes self', () => {
  const result = findCompatibleModules(modules, modules[0], 'door');
  assert.ok(!result.some(m => m.id === modules[0].id));
});

test('findCompatibleModules rejects input port', () => {
  assert.throws(() => findCompatibleModules(modules, modules[1], 'slot'), /output ports only/);
});

test('findCompatibleDefinitions filters by accepted type', () => {
  const defs = [
    { id: 'g1', type: 'character', name: 'Guard' },
    { id: 'g2', type: 'character', name: 'Merchant' },
    { id: 'd1', type: 'dialogue', name: 'Chat' },
    { id: 'c1', type: 'creature', name: 'Slime' }
  ];
  assert.equal(findCompatibleDefinitions(defs, 'npc-slot').length, 2);
  assert.equal(findCompatibleDefinitions(defs, 'dialogue-hook').length, 1);
  assert.equal(findCompatibleDefinitions(defs, 'spawn-point').length, 1);
});

test('findCompatibleDefinitions rejects output port type', () => {
  assert.throws(() => findCompatibleDefinitions([], 'entrance'), /input ports only/);
});

test('searchDefinitions finds by name and type', () => {
  const defs = [
    { id: 'g1', type: 'character', name: 'Town Guard' },
    { id: 'g2', type: 'character', name: 'Forest Merchant' }
  ];
  assert.equal(searchDefinitions(defs, 'guard').length, 1);
  assert.equal(searchDefinitions(defs, 'character').length, 2);
});

test('summarizeAssembly counts modules, ports and bindings', () => {
  let a = createAssembly({ id: 'game', name: 'Game' });
  a = addModule(a, modules[0]);
  a = addModule(a, modules[1]);
  a = addModule(a, modules[2]);
  a = addDefinition(a, { id: 'guard', type: 'character', name: 'Guard' });
  a = wirePort(a, 'town-a', 'door', 'room-1');
  a = bindPort(a, 'town-b', 'slot', 'guard');
  const summary = summarizeAssembly(a);
  assert.equal(summary.moduleCount, 3);
  assert.equal(summary.definitionCount, 1);
  assert.equal(summary.byScale.area, 2);
  assert.equal(summary.byScale.interior, 1);
  assert.equal(summary.outPorts.total, 1);
  assert.equal(summary.outPorts.connected, 1);
  assert.equal(summary.inPorts.total, 1);
  assert.equal(summary.inPorts.bound, 1);
  assert(Object.isFrozen(summary));
});

test('all browser results are frozen', () => {
  assert(Object.isFrozen(filterModules(modules, {})));
  assert(Object.isFrozen(searchModules(modules, 'town')));
  assert(Object.isFrozen(findCompatibleModules(modules, modules[0], 'door')));
});
