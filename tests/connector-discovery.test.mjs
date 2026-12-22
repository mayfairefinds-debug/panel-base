import test from 'node:test';
import assert from 'node:assert/strict';
import { projectConnectors, searchOperations, projectedTools } from '../dist/core/connector-discovery.js';
import { connectorDefinition, connectorTools } from '../dist/core/connectors.js';
import { shopifyDefinition } from '../server/merchant/shopify-connector.mjs';
import { whatnotDefinition } from '../server/merchant/whatnot-connector.mjs';

const fixtureDef = connectorDefinition({
  id: 'fixture', title: 'Test service',
  operations: [
    { id: 'list_items', title: 'List items', description: 'Read a page of items', effect: 'read',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      outputSchema: { type: 'object' } },
    { id: 'create_item', title: 'Create item', description: 'Create a new item', effect: 'write',
      inputSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'], additionalProperties: false },
      outputSchema: { type: 'object' } },
  ],
});

// --- projectConnectors ---

test('projects definitions with no status (unknown connection)', () => {
  const result = projectConnectors([fixtureDef]);
  assert.strictEqual(result.length, 1);
  assert.strictEqual(result[0].id, 'fixture');
  assert.strictEqual(result[0].title, 'Test service');
  assert.strictEqual(result[0].connection, 'unknown');
  assert.strictEqual(result[0].hostEnabled, true);
  assert.strictEqual(result[0].lastChecked, null);
  assert.strictEqual(result[0].operationCount, 2);
  assert.strictEqual(result[0].readCount, 1);
  assert.strictEqual(result[0].writeCount, 1);
  assert.strictEqual(result[0].operations.length, 2);
  assert.strictEqual(result[0].operations[0].implemented, true);
  assert.strictEqual(result[0].operations[0].connected, false);
  assert.strictEqual(result[0].operations[0].enabled, true);
});

test('projects connected status honestly', () => {
  const result = projectConnectors([fixtureDef], { fixture: { connection: 'connected' } });
  assert.strictEqual(result[0].connection, 'connected');
  assert.ok(result[0].operations.every(op => op.connected === true));
  assert.ok(result[0].operations.every(op => op.enabled === true));
});

test('projects disconnected status honestly', () => {
  const result = projectConnectors([fixtureDef], { fixture: { connection: 'disconnected' } });
  assert.strictEqual(result[0].connection, 'disconnected');
  assert.ok(result[0].operations.every(op => op.connected === false));
});

test('host-disabled connector disables all operations', () => {
  const result = projectConnectors([fixtureDef], { fixture: { hostEnabled: false } });
  assert.strictEqual(result[0].hostEnabled, false);
  assert.ok(result[0].operations.every(op => op.enabled === false));
});

test('disabled individual operations are honest', () => {
  const result = projectConnectors([fixtureDef], {
    fixture: { connection: 'connected', disabledOperations: ['create_item'] },
  });
  const listOp = result[0].operations.find(o => o.id === 'list_items');
  const createOp = result[0].operations.find(o => o.id === 'create_item');
  assert.strictEqual(listOp.enabled, true);
  assert.strictEqual(createOp.enabled, false);
});

test('lastChecked is preserved when present', () => {
  const ts = '2026-12-21T12:00:00Z';
  const result = projectConnectors([fixtureDef], { fixture: { lastChecked: ts } });
  assert.strictEqual(result[0].lastChecked, ts);
});

test('lastChecked is null when missing or non-string', () => {
  assert.strictEqual(projectConnectors([fixtureDef], { fixture: { lastChecked: 42 } })[0].lastChecked, null);
  assert.strictEqual(projectConnectors([fixtureDef], { fixture: {} })[0].lastChecked, null);
});

test('result is deeply frozen', () => {
  const result = projectConnectors([fixtureDef]);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result[0]));
  assert.ok(Object.isFrozen(result[0].operations));
  assert.ok(Object.isFrozen(result[0].operations[0]));
});

test('rejects non-array definitions', () => {
  assert.throws(() => projectConnectors('bad'), /definitions must be an array/);
});

test('rejects duplicate connector ids', () => {
  assert.throws(() => projectConnectors([fixtureDef, fixtureDef]), /Duplicate connector id/);
});

test('rejects definition without id', () => {
  assert.throws(() => projectConnectors([{ title: 'x', operations: [] }]), /string id/);
});

test('rejects non-object statusMap', () => {
  assert.throws(() => projectConnectors([fixtureDef], 'bad'), /statusMap must be a plain object/);
  assert.throws(() => projectConnectors([fixtureDef], null), /statusMap must be a plain object/);
});

test('unknown connection values normalize to unknown', () => {
  const result = projectConnectors([fixtureDef], { fixture: { connection: 'bogus' } });
  assert.strictEqual(result[0].connection, 'unknown');
});

// --- Real Shopify/Whatnot definitions ---

test('projects real Shopify definition', () => {
  const shopDef = connectorDefinition(shopifyDefinition);
  const result = projectConnectors([shopDef], { shopify: { connection: 'connected' } });
  assert.strictEqual(result[0].id, 'shopify');
  assert.strictEqual(result[0].title, 'Shopify');
  assert.strictEqual(result[0].operationCount, 10);
  assert.strictEqual(result[0].readCount, 2);
  assert.strictEqual(result[0].writeCount, 8);
  assert.ok(result[0].operations.every(op => op.connected === true && op.implemented === true));
});

test('projects real Whatnot definition', () => {
  const whatDef = connectorDefinition(whatnotDefinition);
  const result = projectConnectors([whatDef], { whatnot: { connection: 'disconnected' } });
  assert.strictEqual(result[0].id, 'whatnot');
  assert.strictEqual(result[0].operationCount, 1);
  assert.strictEqual(result[0].readCount, 1);
  assert.strictEqual(result[0].writeCount, 0);
  assert.strictEqual(result[0].operations[0].connected, false);
});

test('projects both connectors together', () => {
  const shopDef = connectorDefinition(shopifyDefinition);
  const whatDef = connectorDefinition(whatnotDefinition);
  const result = projectConnectors([shopDef, whatDef], {
    shopify: { connection: 'connected' },
    whatnot: { connection: 'disconnected' },
  });
  assert.strictEqual(result.length, 2);
  assert.strictEqual(result[0].connection, 'connected');
  assert.strictEqual(result[1].connection, 'disconnected');
});

// --- searchOperations ---

test('search finds operations by title', () => {
  const projected = projectConnectors([fixtureDef]);
  const results = searchOperations(projected, 'list');
  assert.ok(results.length > 0);
  assert.ok(results[0].connectorId === 'fixture');
  assert.ok(results[0].score > 0);
});

test('search finds operations across connectors', () => {
  const shopDef = connectorDefinition(shopifyDefinition);
  const whatDef = connectorDefinition(whatnotDefinition);
  const projected = projectConnectors([shopDef, whatDef]);
  const results = searchOperations(projected, 'read seller');
  assert.ok(results.length > 0);
});

test('search returns empty for blank query', () => {
  const projected = projectConnectors([fixtureDef]);
  assert.deepStrictEqual(searchOperations(projected, ''), []);
  assert.deepStrictEqual(searchOperations(projected, '   '), []);
});

test('search returns empty for no matches', () => {
  const projected = projectConnectors([fixtureDef]);
  assert.deepStrictEqual(searchOperations(projected, 'zzzznothing'), []);
});

// --- projectedTools / UI-descriptor agreement ---

test('projectedTools matches connectorTools for enabled operations', () => {
  const projected = projectConnectors([fixtureDef], { fixture: { connection: 'connected' } });
  const fromProjection = projectedTools(fixtureDef, projected[0]);
  const direct = connectorTools(fixtureDef, ['list_items', 'create_item']);
  assert.strictEqual(fromProjection.length, direct.length);
  for (let i = 0; i < fromProjection.length; i++) {
    assert.strictEqual(fromProjection[i].name, direct[i].name);
    assert.strictEqual(fromProjection[i].title, direct[i].title);
  }
});

test('projectedTools excludes disabled operations', () => {
  const projected = projectConnectors([fixtureDef], {
    fixture: { connection: 'connected', disabledOperations: ['create_item'] },
  });
  const tools = projectedTools(fixtureDef, projected[0]);
  assert.strictEqual(tools.length, 1);
  assert.strictEqual(tools[0].name, 'list_items');
});

test('projectedTools for real Shopify definition', () => {
  const shopDef = connectorDefinition(shopifyDefinition);
  const projected = projectConnectors([shopDef], { shopify: { connection: 'connected' } });
  const tools = projectedTools(shopDef, projected[0]);
  const direct = connectorTools(shopDef, shopDef.operations.map(o => o.id));
  assert.strictEqual(tools.length, direct.length);
  assert.strictEqual(tools.length, 10);
});

test('projectedTools returns empty for null projection', () => {
  assert.deepStrictEqual(projectedTools(fixtureDef, null), []);
});
