import test from 'node:test';
import assert from 'node:assert/strict';
import { gameModule } from '../dist/core/game-module.js';
import { createAssembly, addModule, addDefinition, wirePort, bindPort } from '../dist/core/game-assembly.js';
import { exportModule, exportDefinition, exportAssembly, serializePackage, importPackage, validatePackageJSON, PACKAGE_FORMAT } from '../dist/core/game-publish.js';

const town = () => gameModule({ id: 'town', name: 'Town', scale: 'area', ports: [
  { id: 'door', type: 'entrance', position: { x: 5, y: 5 } },
  { id: 'guard', type: 'npc-slot', position: { x: 3, y: 3 } }
]});
const house = () => gameModule({ id: 'house', name: 'House', scale: 'interior' });
const guardDef = { id: 'guard-npc', type: 'character', name: 'Guard' };

test('exportModule creates valid package', () => {
  const pkg = exportModule(town());
  assert.equal(pkg.format, PACKAGE_FORMAT.version);
  assert.equal(pkg.kind, 'module');
  assert.equal(pkg.module.id, 'town');
  assert.ok(pkg.exportedAt);
  assert(Object.isFrozen(pkg));
});

test('exportDefinition creates valid package', () => {
  const pkg = exportDefinition(guardDef);
  assert.equal(pkg.kind, 'definition');
  assert.equal(pkg.definition.id, 'guard-npc');
});

test('exportAssembly creates valid package with modules, definitions and bindings', () => {
  let a = createAssembly({ id: 'world', name: 'World' });
  a = addModule(a, town());
  a = addModule(a, house());
  a = addDefinition(a, guardDef);
  a = wirePort(a, 'town', 'door', 'house');
  a = bindPort(a, 'town', 'guard', 'guard-npc');
  const pkg = exportAssembly(a);
  assert.equal(pkg.kind, 'assembly');
  assert.equal(pkg.modules.length, 2);
  assert.equal(pkg.definitions.length, 1);
  assert.equal(pkg.bindings['town:guard'], 'guard-npc');
  assert(Object.isFrozen(pkg));
});

test('module round-trip through serialize and import', () => {
  const pkg = exportModule(town());
  const json = serializePackage(pkg);
  const result = importPackage(json);
  assert.equal(result.kind, 'module');
  assert.equal(result.module.id, 'town');
  assert.equal(result.module.ports.length, 2);
  assert(Object.isFrozen(result.module));
});

test('definition round-trip through serialize and import', () => {
  const pkg = exportDefinition(guardDef);
  const json = serializePackage(pkg);
  const result = importPackage(json);
  assert.equal(result.kind, 'definition');
  assert.equal(result.definition.id, 'guard-npc');
  assert.equal(result.definition.type, 'character');
});

test('assembly round-trip preserves modules, definitions and bindings', () => {
  let a = createAssembly({ id: 'world', name: 'World' });
  a = addModule(a, town());
  a = addModule(a, house());
  a = addDefinition(a, guardDef);
  a = wirePort(a, 'town', 'door', 'house');
  a = bindPort(a, 'town', 'guard', 'guard-npc');
  const json = serializePackage(exportAssembly(a));
  const result = importPackage(json);
  assert.equal(result.kind, 'assembly');
  assert.equal(Object.keys(result.assembly.modules).length, 2);
  assert.equal(Object.keys(result.assembly.definitions).length, 1);
  assert.equal(result.assembly.bindings['town:guard'], 'guard-npc');
  assert.equal(result.assembly.modules.town.ports[0].connectedTo, 'house');
});

test('importPackage rejects invalid format version', () => {
  assert.throws(() => importPackage('{"format":"2.0.0","kind":"module","module":{}}'), /Unsupported package format/);
});

test('importPackage rejects unknown kind', () => {
  assert.throws(() => importPackage('{"format":"1.0.0","kind":"tileset"}'), /Unknown package kind/);
});

test('importPackage rejects invalid module data', () => {
  assert.throws(() => importPackage('{"format":"1.0.0","kind":"module","module":{"id":"x"}}'), TypeError);
});

test('importPackage rejects missing module field', () => {
  assert.throws(() => importPackage('{"format":"1.0.0","kind":"module"}'), /missing module data/);
});

test('importPackage rejects missing assembly fields', () => {
  assert.throws(() => importPackage('{"format":"1.0.0","kind":"assembly"}'), /missing assembly data/);
  assert.throws(() => importPackage('{"format":"1.0.0","kind":"assembly","assembly":{"id":"a","name":"A"}}'), /missing modules array/);
});

test('importPackage skips invalid bindings on assembly import', () => {
  const json = JSON.stringify({
    format: '1.0.0', kind: 'assembly',
    assembly: { id: 'a', name: 'A' },
    modules: [{ id: 'town', name: 'Town', scale: 'area', ports: [{ id: 'slot', type: 'npc-slot', position: { x: 0, y: 0 } }] }],
    definitions: [{ id: 'g', type: 'character', name: 'Guard' }],
    bindings: { 'town:slot': 'g', 'missing:port': 'g', 'town:slot2': 'missing-def' }
  });
  const result = importPackage(json);
  assert.equal(Object.keys(result.assembly.bindings).length, 1);
  assert.equal(result.assembly.bindings['town:slot'], 'g');
});

test('validatePackageJSON returns valid for good data', () => {
  const json = serializePackage(exportModule(town()));
  assert.deepEqual(validatePackageJSON(json), { valid: true, error: null });
});

test('validatePackageJSON returns error for bad data', () => {
  const result = validatePackageJSON('not json');
  assert.equal(result.valid, false);
  assert.ok(result.error);
});

test('format version is 1.0.0', () => {
  assert.equal(PACKAGE_FORMAT.version, '1.0.0');
  assert.deepEqual(Object.keys(PACKAGE_FORMAT.kind).sort(), ['assembly', 'definition', 'module']);
});

test('serializePackage produces valid JSON', () => {
  const pkg = exportModule(town());
  const json = serializePackage(pkg);
  const parsed = JSON.parse(json);
  assert.equal(parsed.kind, 'module');
  assert.equal(typeof json, 'string');
});

test('importPackage accepts from raw object too', () => {
  const pkg = exportModule(town());
  const result = importPackage(pkg);
  assert.equal(result.module.id, 'town');
});
