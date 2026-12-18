import test from 'node:test';
import assert from 'node:assert/strict';
import { gameModule, connectPort, disconnectPort, validateConnection, serializeModule, deserializeModule, SCALES, PORT_TYPES, MODULE_LIMITS } from '../dist/core/game-module.js';

const minimal = { id: 'test-town', name: 'Test Town', scale: 'area' };
const full = {
  id: 'harbor-town', name: 'Harbor Town', author: 'alice', description: 'A small coastal town',
  scale: 'area', tags: ['coastal', 'starter'], version: '0.1.0',
  grid: { width: 32, height: 32 },
  tiles: [{ x: 0, y: 0, bankId: 'grass-01', layer: 'ground', passable: true }, { x: 1, y: 0, bankId: 'wall-01', layer: 'structure', passable: false }],
  entities: [{ id: 'npc-guard', type: 'npc', position: { x: 5, y: 10 }, label: 'Town guard', properties: { dialogue: 'intro', level: 3 } }],
  ports: [
    { id: 'main-entrance', type: 'entrance', position: { x: 15, y: 31 }, label: 'Main gate' },
    { id: 'tavern-slot', type: 'npc-slot', position: { x: 8, y: 12 }, label: 'Tavern keeper' }
  ],
  rules: [{ id: 'ambient-music', type: 'music', scope: 'global', label: 'Town theme', properties: { track: 'harbor-day' } }]
};

test('minimal module validates with defaults', () => {
  const result = gameModule(minimal);
  assert.equal(result.id, 'test-town');
  assert.equal(result.name, 'Test Town');
  assert.equal(result.scale, 'area');
  assert.equal(result.author, null);
  assert.equal(result.description, null);
  assert.equal(result.version, null);
  assert.equal(result.grid, null);
  assert.deepEqual(result.tiles, []);
  assert.deepEqual(result.entities, []);
  assert.deepEqual(result.ports, []);
  assert.deepEqual(result.rules, []);
  assert.deepEqual(result.tags, []);
  assert(Object.isFrozen(result));
  assert(Object.isFrozen(result.tiles));
  assert(Object.isFrozen(result.ports));
});

test('full module validates all fields', () => {
  const result = gameModule(full);
  assert.equal(result.id, 'harbor-town');
  assert.equal(result.author, 'alice');
  assert.equal(result.tiles.length, 2);
  assert.equal(result.entities.length, 1);
  assert.equal(result.ports.length, 2);
  assert.equal(result.rules.length, 1);
  assert.equal(result.entities[0].properties.level, 3);
  assert.equal(result.ports[0].type, 'entrance');
  assert.equal(result.ports[0].connectedTo, null);
  assert(Object.isFrozen(result.entities[0].properties));
});

test('all four scales are accepted', () => {
  for (const scale of SCALES) {
    const result = gameModule({ ...minimal, scale });
    assert.equal(result.scale, scale);
  }
});

test('invalid scale rejects', () => {
  assert.throws(() => gameModule({ ...minimal, scale: 'city' }), /Scale must be/);
});

test('all six port types are accepted', () => {
  const ports = Object.keys(PORT_TYPES).map((type, index) => ({ id: `port-${index}`, type, position: { x: index, y: 0 } }));
  const result = gameModule({ ...minimal, grid: { width: 16, height: 16 }, ports });
  assert.equal(result.ports.length, 6);
});

test('unknown port type rejects', () => {
  assert.throws(() => gameModule({ ...minimal, ports: [{ id: 'bad', type: 'teleporter', position: { x: 0, y: 0 } }] }), /Unknown port type/);
});

test('duplicate port IDs reject', () => {
  const ports = [{ id: 'door-1', type: 'entrance', position: { x: 0, y: 0 } }, { id: 'door-1', type: 'entrance', position: { x: 1, y: 0 } }];
  assert.throws(() => gameModule({ ...minimal, ports }), /Duplicate port ID/);
});

test('duplicate entity IDs reject', () => {
  const entities = [{ id: 'e-1', type: 'npc', position: { x: 0, y: 0 } }, { id: 'e-1', type: 'npc', position: { x: 1, y: 1 } }];
  assert.throws(() => gameModule({ ...minimal, entities }), /Duplicate entity ID/);
});

test('duplicate rule IDs reject', () => {
  const rules = [{ id: 'r-1', type: 'music' }, { id: 'r-1', type: 'weather' }];
  assert.throws(() => gameModule({ ...minimal, rules }), /Duplicate rule ID/);
});

test('tile and entity positions must be within grid', () => {
  assert.throws(() => gameModule({ ...minimal, grid: { width: 8, height: 8 }, tiles: [{ x: 8, y: 0, bankId: 'a' }] }), /exceeds grid/);
  assert.throws(() => gameModule({ ...minimal, grid: { width: 8, height: 8 }, entities: [{ id: 'e', type: 'npc', position: { x: 0, y: 8 } }] }), /exceeds grid/);
});

test('port position must be within grid', () => {
  assert.throws(() => gameModule({ ...minimal, grid: { width: 8, height: 8 }, ports: [{ id: 'p', type: 'entrance', position: { x: 10, y: 0 } }] }), /exceeds grid/);
});

test('without grid, positions are unconstrained', () => {
  const result = gameModule({ ...minimal, tiles: [{ x: 999, y: 999, bankId: 'tile' }], entities: [{ id: 'e', type: 'npc', position: { x: 500, y: 500 } }] });
  assert.equal(result.tiles[0].x, 999);
});

test('grid dimensions must be positive integers within bounds', () => {
  assert.throws(() => gameModule({ ...minimal, grid: { width: 0, height: 1 } }), /Grid width/);
  assert.throws(() => gameModule({ ...minimal, grid: { width: 1, height: MODULE_LIMITS.maxGridHeight + 1 } }), /Grid height/);
  assert.throws(() => gameModule({ ...minimal, grid: { width: 1.5, height: 1 } }), /Grid width/);
});

test('negative coordinates reject', () => {
  assert.throws(() => gameModule({ ...minimal, tiles: [{ x: -1, y: 0, bankId: 'a' }] }), /non-negative/);
  assert.throws(() => gameModule({ ...minimal, entities: [{ id: 'e', type: 't', position: { x: 0, y: -1 } }] }), /non-negative/);
});

test('entity properties validate types and bounds', () => {
  gameModule({ ...minimal, entities: [{ id: 'e', type: 'npc', position: { x: 0, y: 0 }, properties: { name: 'Test', hp: 100, alive: true, quest: null } }] });
  assert.throws(() => gameModule({ ...minimal, entities: [{ id: 'e', type: 'npc', position: { x: 0, y: 0 }, properties: { bad: [1, 2] } }] }), /Property values/);
  assert.throws(() => gameModule({ ...minimal, entities: [{ id: 'e', type: 'npc', position: { x: 0, y: 0 }, properties: { bad: Infinity } }] }), /finite/);
});

test('capacity limits reject over-sized content', () => {
  const bigPorts = Array.from({ length: MODULE_LIMITS.maxPorts + 1 }, (_, i) => ({ id: `p-${i}`, type: 'entrance', position: { x: 0, y: 0 } }));
  assert.throws(() => gameModule({ ...minimal, ports: bigPorts }), /at most/);
  const bigEntities = Array.from({ length: MODULE_LIMITS.maxEntities + 1 }, (_, i) => ({ id: `e-${i}`, type: 'npc', position: { x: 0, y: 0 } }));
  assert.throws(() => gameModule({ ...minimal, entities: bigEntities }), /at most/);
});

test('tags validate and respect limit', () => {
  const result = gameModule({ ...minimal, tags: ['coastal', 'rpg'] });
  assert.deepEqual(result.tags, ['coastal', 'rpg']);
  const tooMany = Array.from({ length: MODULE_LIMITS.maxTags + 1 }, (_, i) => `tag-${i}`);
  assert.throws(() => gameModule({ ...minimal, tags: tooMany }), /at most/);
  assert.throws(() => gameModule({ ...minimal, tags: [''] }), /Invalid tag/);
});

test('connectPort wires an output port and returns a new frozen module', () => {
  const mod = gameModule({ ...full, ports: [{ id: 'door', type: 'entrance', position: { x: 0, y: 0 } }] });
  const connected = connectPort(mod, 'door', 'tavern-interior');
  assert.equal(connected.ports[0].connectedTo, 'tavern-interior');
  assert.equal(mod.ports[0].connectedTo, null);
  assert(Object.isFrozen(connected));
});

test('connectPort rejects input ports', () => {
  const mod = gameModule({ ...minimal, ports: [{ id: 'slot', type: 'npc-slot', position: { x: 0, y: 0 } }] });
  assert.throws(() => connectPort(mod, 'slot', 'some-npc'), /input port/);
});

test('connectPort rejects self-connection', () => {
  const mod = gameModule({ ...minimal, ports: [{ id: 'door', type: 'entrance', position: { x: 0, y: 0 } }] });
  assert.throws(() => connectPort(mod, 'door', minimal.id), /cannot connect to itself/);
});

test('connectPort rejects unknown port', () => {
  const mod = gameModule(minimal);
  assert.throws(() => connectPort(mod, 'missing', 'target'), /not found/);
});

test('disconnectPort clears a connection', () => {
  const mod = gameModule({ ...minimal, ports: [{ id: 'door', type: 'entrance', position: { x: 0, y: 0 }, connectedTo: 'old-target' }] });
  const result = disconnectPort(mod, 'door');
  assert.equal(result.ports[0].connectedTo, null);
});

test('validateConnection checks scale compatibility for entrances', () => {
  const town = gameModule({ id: 'town', name: 'Town', scale: 'area', ports: [{ id: 'door', type: 'entrance', position: { x: 0, y: 0 } }] });
  const interior = gameModule({ id: 'room', name: 'Room', scale: 'interior' });
  const region = gameModule({ id: 'forest', name: 'Forest', scale: 'region' });
  assert.deepEqual(validateConnection(town, 'door', interior), { valid: true, reason: null });
  const bad = validateConnection(town, 'door', region);
  assert.equal(bad.valid, false);
  assert.match(bad.reason, /interior/);
});

test('validateConnection rejects self-link', () => {
  const mod = gameModule({ ...minimal, ports: [{ id: 'door', type: 'entrance', position: { x: 0, y: 0 } }] });
  assert.equal(validateConnection(mod, 'door', mod).valid, false);
});

test('serializeModule and deserializeModule round-trip', () => {
  const original = gameModule(full);
  const json = serializeModule(original);
  assert.equal(typeof json, 'string');
  const restored = deserializeModule(json);
  assert.deepEqual(restored, original);
  assert(Object.isFrozen(restored));
});

test('deserializeModule rejects invalid JSON structures', () => {
  assert.throws(() => deserializeModule('{"id":"x"}'), /Invalid module name/);
  assert.throws(() => deserializeModule('not json'), /Unexpected token/);
});

test('module ID format rejects special characters', () => {
  assert.throws(() => gameModule({ ...minimal, id: 'has spaces' }), /alphanumeric/);
  assert.throws(() => gameModule({ ...minimal, id: '../escape' }), /alphanumeric/);
  gameModule({ ...minimal, id: 'valid.module-name_v2' });
});

test('tile defaults passable to true', () => {
  const result = gameModule({ ...minimal, tiles: [{ x: 0, y: 0, bankId: 'floor' }] });
  assert.equal(result.tiles[0].passable, true);
  assert.equal(result.tiles[0].layer, null);
});

test('unknown top-level keys reject', () => {
  assert.throws(() => gameModule({ ...minimal, unknown: true }), /Invalid module/);
});

test('inherited object properties do not leak', () => {
  const poisoned = Object.create({ __proto__: Object.prototype, toString: 'hack' });
  poisoned.id = 'e'; poisoned.type = 'npc'; poisoned.position = { x: 0, y: 0 };
  assert.throws(() => gameModule({ ...minimal, entities: [poisoned] }), /Invalid entity/);
});
