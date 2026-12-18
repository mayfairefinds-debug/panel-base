import test from 'node:test';
import assert from 'node:assert/strict';
import { gameModule } from '../dist/core/game-module.js';
import { createAssembly, addModule, removeModule, replaceModule, addDefinition, removeDefinition, wirePort, unwirePort, bindPort, unbindPort, getConnections, resolvePort, validateAssembly, getModulesByScale, findUnconnectedPorts, ASSEMBLY_LIMITS } from '../dist/core/game-assembly.js';

const asm = () => createAssembly({ id: 'test-world', name: 'Test World' });
const town = () => gameModule({ id: 'town', name: 'Town', scale: 'area', ports: [
  { id: 'house-door', type: 'entrance', position: { x: 5, y: 5 } },
  { id: 'guard-slot', type: 'npc-slot', position: { x: 3, y: 3 } }
]});
const interior = () => gameModule({ id: 'house', name: 'House Interior', scale: 'interior' });
const region = () => gameModule({ id: 'overworld', name: 'Overworld', scale: 'region', ports: [
  { id: 'town-gate', type: 'entrance', position: { x: 10, y: 10 } }
]});

test('createAssembly produces empty frozen assembly', () => {
  const a = asm();
  assert.equal(a.id, 'test-world');
  assert.deepEqual(a.modules, {});
  assert.deepEqual(a.definitions, {});
  assert.deepEqual(a.bindings, {});
  assert(Object.isFrozen(a));
});

test('addModule and removeModule manage modules', () => {
  let a = asm();
  a = addModule(a, town());
  assert.equal(Object.keys(a.modules).length, 1);
  assert.equal(a.modules.town.name, 'Town');
  a = addModule(a, interior());
  assert.equal(Object.keys(a.modules).length, 2);
  a = removeModule(a, 'house');
  assert.equal(Object.keys(a.modules).length, 1);
  assert(!a.modules.house);
});

test('addModule rejects duplicate', () => {
  let a = addModule(asm(), town());
  assert.throws(() => addModule(a, town()), /already in assembly/);
});

test('removeModule clears connections pointing to removed module', () => {
  let a = addModule(addModule(asm(), town()), interior());
  a = wirePort(a, 'town', 'house-door', 'house');
  assert.equal(a.modules.town.ports[0].connectedTo, 'house');
  a = removeModule(a, 'house');
  assert.equal(a.modules.town.ports[0].connectedTo, null);
});

test('removeModule clears bindings for removed module', () => {
  let a = addModule(asm(), town());
  a = addDefinition(a, { id: 'guard', type: 'character', name: 'Guard' });
  a = bindPort(a, 'town', 'guard-slot', 'guard');
  assert.equal(Object.keys(a.bindings).length, 1);
  a = removeModule(a, 'town');
  assert.equal(Object.keys(a.bindings).length, 0);
});

test('replaceModule swaps in-place', () => {
  let a = addModule(asm(), town());
  const updated = gameModule({ id: 'town', name: 'Big Town', scale: 'area' });
  a = replaceModule(a, updated);
  assert.equal(a.modules.town.name, 'Big Town');
});

test('replaceModule rejects unknown module', () => {
  assert.throws(() => replaceModule(asm(), town()), /not in assembly/);
});

test('wirePort connects modules with scale validation', () => {
  let a = addModule(addModule(asm(), town()), interior());
  a = wirePort(a, 'town', 'house-door', 'house');
  assert.equal(a.modules.town.ports[0].connectedTo, 'house');
});

test('wirePort rejects incompatible scale', () => {
  let a = addModule(addModule(asm(), town()), region());
  assert.throws(() => wirePort(a, 'town', 'house-door', 'overworld'), /interior/);
});

test('wirePort rejects missing module', () => {
  let a = addModule(asm(), town());
  assert.throws(() => wirePort(a, 'town', 'house-door', 'missing'), /not in assembly/);
});

test('unwirePort disconnects', () => {
  let a = addModule(addModule(asm(), town()), interior());
  a = wirePort(a, 'town', 'house-door', 'house');
  a = unwirePort(a, 'town', 'house-door');
  assert.equal(a.modules.town.ports[0].connectedTo, null);
});

test('addDefinition and removeDefinition manage definitions', () => {
  let a = addDefinition(asm(), { id: 'guard', type: 'character', name: 'Town Guard', properties: { level: 5 } });
  assert.equal(a.definitions.guard.name, 'Town Guard');
  a = removeDefinition(a, 'guard');
  assert.deepEqual(a.definitions, {});
});

test('addDefinition rejects invalid type', () => {
  assert.throws(() => addDefinition(asm(), { id: 'd', type: 'weapon', name: 'Sword' }), /Definition type/);
});

test('addDefinition rejects duplicate', () => {
  let a = addDefinition(asm(), { id: 'g', type: 'character', name: 'G' });
  assert.throws(() => addDefinition(a, { id: 'g', type: 'character', name: 'G2' }), /already in assembly/);
});

test('removeDefinition clears bindings referencing it', () => {
  let a = addModule(asm(), town());
  a = addDefinition(a, { id: 'guard', type: 'character', name: 'Guard' });
  a = bindPort(a, 'town', 'guard-slot', 'guard');
  a = removeDefinition(a, 'guard');
  assert.equal(Object.keys(a.bindings).length, 0);
});

test('bindPort wires input port to definition with type check', () => {
  let a = addModule(asm(), town());
  a = addDefinition(a, { id: 'guard', type: 'character', name: 'Guard' });
  a = bindPort(a, 'town', 'guard-slot', 'guard');
  assert.equal(a.bindings['town:guard-slot'], 'guard');
});

test('bindPort rejects type mismatch', () => {
  let a = addModule(asm(), town());
  a = addDefinition(a, { id: 'script', type: 'dialogue', name: 'Chat' });
  assert.throws(() => bindPort(a, 'town', 'guard-slot', 'script'), /accepts character, not dialogue/);
});

test('bindPort rejects output port', () => {
  let a = addModule(asm(), town());
  a = addDefinition(a, { id: 'guard', type: 'character', name: 'Guard' });
  assert.throws(() => bindPort(a, 'town', 'house-door', 'guard'), /output port/);
});

test('unbindPort clears binding', () => {
  let a = addModule(asm(), town());
  a = addDefinition(a, { id: 'guard', type: 'character', name: 'Guard' });
  a = bindPort(a, 'town', 'guard-slot', 'guard');
  a = unbindPort(a, 'town', 'guard-slot');
  assert.equal(a.bindings['town:guard-slot'], undefined);
});

test('getConnections returns all connection types', () => {
  let a = addModule(addModule(addModule(asm(), town()), interior()), region());
  a = addDefinition(a, { id: 'guard', type: 'character', name: 'Guard' });
  a = wirePort(a, 'town', 'house-door', 'house');
  a = wirePort(a, 'overworld', 'town-gate', 'town');
  a = bindPort(a, 'town', 'guard-slot', 'guard');
  const conn = getConnections(a, 'town');
  assert.equal(conn.outgoing.length, 1);
  assert.equal(conn.outgoing[0].targetModuleId, 'house');
  assert.equal(conn.incoming.length, 1);
  assert.equal(conn.incoming[0].definitionId, 'guard');
  assert.equal(conn.inbound.length, 1);
  assert.equal(conn.inbound[0].moduleId, 'overworld');
});

test('resolvePort returns target for connected ports', () => {
  let a = addModule(addModule(asm(), town()), interior());
  a = wirePort(a, 'town', 'house-door', 'house');
  a = addDefinition(a, { id: 'guard', type: 'character', name: 'Guard' });
  a = bindPort(a, 'town', 'guard-slot', 'guard');
  const outResult = resolvePort(a, 'town', 'house-door');
  assert.equal(outResult.kind, 'module');
  assert.equal(outResult.target.id, 'house');
  const inResult = resolvePort(a, 'town', 'guard-slot');
  assert.equal(inResult.kind, 'definition');
  assert.equal(inResult.target.id, 'guard');
});

test('resolvePort returns null target for unconnected ports', () => {
  let a = addModule(asm(), town());
  assert.equal(resolvePort(a, 'town', 'house-door').target, null);
  assert.equal(resolvePort(a, 'town', 'guard-slot').target, null);
});

test('validateAssembly detects dangling connections', () => {
  let a = addModule(asm(), town());
  const hacked = { ...a, modules: { ...a.modules, town: { ...a.modules.town, ports: a.modules.town.ports.map(p => p.id === 'house-door' ? { ...p, connectedTo: 'ghost' } : p) } } };
  const issues = validateAssembly(hacked);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].issue, 'dangling');
});

test('validateAssembly detects entrance cycles', () => {
  const m1 = gameModule({ id: 'm1', name: 'M1', scale: 'area', ports: [{ id: 'e1', type: 'entrance', position: { x: 0, y: 0 }, connectedTo: 'm2' }] });
  const m2 = gameModule({ id: 'm2', name: 'M2', scale: 'interior', ports: [{ id: 'e2', type: 'entrance', position: { x: 0, y: 0 }, connectedTo: 'm1' }] });
  let a = addModule(addModule(asm(), m1), m2);
  const issues = validateAssembly(a);
  assert.ok(issues.some(i => i.issue === 'cycle' || i.issue === 'incompatible'));
});

test('getModulesByScale filters correctly', () => {
  let a = addModule(addModule(addModule(asm(), town()), interior()), region());
  assert.equal(getModulesByScale(a, 'area').length, 1);
  assert.equal(getModulesByScale(a, 'interior').length, 1);
  assert.equal(getModulesByScale(a, 'region').length, 1);
  assert.equal(getModulesByScale(a, 'world').length, 0);
});

test('findUnconnectedPorts lists open ports', () => {
  let a = addModule(addModule(asm(), town()), interior());
  const before = findUnconnectedPorts(a);
  assert.equal(before.length, 2);
  a = wirePort(a, 'town', 'house-door', 'house');
  const after = findUnconnectedPorts(a);
  assert.equal(after.length, 1);
  assert.equal(after[0].portId, 'guard-slot');
});

test('assembly limits reject too many modules', () => {
  let a = asm();
  for (let i = 0; i < ASSEMBLY_LIMITS.maxModules; i++) {
    a = addModule(a, gameModule({ id: `m-${i}`, name: `Module ${i}`, scale: 'area' }));
  }
  assert.throws(() => addModule(a, gameModule({ id: 'overflow', name: 'Overflow', scale: 'area' })), /at most/);
});

test('all results are frozen', () => {
  let a = addModule(addModule(asm(), town()), interior());
  a = wirePort(a, 'town', 'house-door', 'house');
  assert(Object.isFrozen(a));
  assert(Object.isFrozen(a.modules));
  assert(Object.isFrozen(getConnections(a, 'town')));
  assert(Object.isFrozen(validateAssembly(a)));
  assert(Object.isFrozen(getModulesByScale(a, 'area')));
  assert(Object.isFrozen(findUnconnectedPorts(a)));
});
