import test from 'node:test';
import assert from 'node:assert/strict';
import { connectorData, connectorDefinition, connectorTools } from '../dist/core/connectors.js';
import { ConnectorService, ConnectorError } from '../server/connectors.mjs';

// Explicit fixture only: this authorizer and provider never authenticate a real account.
const definition = {
  id: 'fixture', title: 'Local connector fixture',
  operations: ['read', 'write'].map(effect => ({
    id: `${effect}_items`, title: `${effect} fixture items`, description: 'Local test operation; no real service', effect,
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 10 } }, required: ['limit'], additionalProperties: false },
    outputSchema: { type: 'object', properties: { count: { type: 'integer' } }, required: ['count'], additionalProperties: false },
  })),
};
function fixture(options = {}) {
  const calls = [], access = { revoked: false };
  const handler = {
    validateInput: input => Object.keys(input).length === 1 && Number.isInteger(input.limit) && input.limit >= 1 && input.limit <= 10,
    execute: async request => { calls.push(request); return { count: request.input.limit }; },
    validateOutput: output => Object.keys(output).length === 1 && Number.isInteger(output.count),
    ...options.handler,
  };
  const authorize = async ({ connectionId, principal }) => {
    if (access.revoked || !['alice', 'bob'].includes(principal) || connectionId !== `${principal}-connection`) return null;
    return { connectorId: 'fixture', allowedOperations: ['read_items', 'write_items'] };
  };
  const service = new ConnectorService({ registrations: [{ definition, operations: { read_items: handler, write_items: handler } }], enabled: ['fixture'], authorize, ...options.service });
  return { service, calls, access };
}
const request = input => ({ connectionId: 'alice-connection', operation: 'read_items', input: input || { limit: 2 } });
const code = value => error => error instanceof ConnectorError && error.code === value;

test('definitions are copied, bounded, explicit and usable by both callers', () => {
  const source = structuredClone(definition), normalized = connectorDefinition(source);
  source.operations[0].inputSchema.properties.limit.maximum = 999;
  assert.equal(normalized.operations[0].inputSchema.properties.limit.maximum, 10);
  assert.ok(Object.isFrozen(normalized.operations));
  assert.equal(connectorTools(normalized, ['read_items'])[0].annotations.readOnlyHint, true);
  assert.throws(() => connectorDefinition({ ...definition, operations: [...definition.operations, definition.operations[0]] }));
  assert.throws(() => connectorDefinition({ ...definition, id: 'constructor' }));
  assert.throws(() => connectorDefinition({ ...definition, operations: [{ ...definition.operations[0], effect: 'guess' }] }));
});
test('JSON boundary rejects executable, nonfinite, cyclic, accessor and oversized payloads', () => {
  const cyclic = {}; cyclic.self = cyclic;
  for (const invalid of [undefined, Infinity, NaN, new Date(), () => {}, cyclic, { get token() { throw new Error('Must not run'); } }, [,,]]) assert.throws(() => connectorData(invalid), TypeError);
  assert.throws(() => connectorData('large', { maxBytes: 2 }));
  assert.throws(() => connectorData('é', { maxBytes: 3 }));
  let nested = {}; for (let i = 0; i < 35; i++) nested = { child: nested };
  assert.throws(() => connectorData(nested));
  const copied = connectorData(JSON.parse('{"__proto__":{"admin":true},"zero":0,"enabled":false}'));
  assert.equal({}.admin, undefined); assert.equal(copied.zero, 0); assert.equal(copied.enabled, false);
});
test('host authorization is required and every connector is disabled by default', async () => {
  assert.throws(() => new ConnectorService(), /authorizer/);
  const { service, calls } = fixture({ service: { enabled: [] } });
  await assert.rejects(service.invoke(request(), 'alice'), code('DENIED'));
  await assert.rejects(service.tools('alice-connection', 'alice'), code('DENIED'));
  assert.equal(calls.length, 0);
});
test('UI operation and discovered AI tool use the exact same executor and policy', async () => {
  const { service, calls } = fixture();
  const uiResult = await service.invoke(request(), 'alice');
  const tools = await service.tools('alice-connection', 'alice');
  assert.deepEqual(tools.map(tool => tool.name), ['read_items']);
  const aiResult = await service.invoke({ ...request(), operation: tools[0].name }, 'alice');
  assert.deepEqual(uiResult, aiResult); assert.equal(calls.length, 2);
  assert.ok(calls.every(call => call.principal === 'alice' && call.operation === 'read_items'));
});
test('each owner can use only their authorized connection, including tool discovery', async () => {
  const { service, calls } = fixture();
  await assert.rejects(service.invoke(request(), 'bob'), code('DENIED'));
  await assert.rejects(service.tools('alice-connection', 'bob'), code('DENIED'));
  await assert.rejects(service.invoke(request(), null), code('DENIED'));
  await service.invoke({ ...request(), connectionId: 'bob-connection' }, 'bob');
  assert.equal(calls.length, 1); assert.equal(calls[0].principal, 'bob');
});
test('writes require explicit host enablement in addition to authorization', async () => {
  const blocked = fixture();
  await assert.rejects(blocked.service.invoke({ ...request(), operation: 'write_items' }, 'alice'), code('DENIED'));
  assert.equal(blocked.calls.length, 0);
  const enabled = fixture({ service: { allowWrites: true } });
  assert.equal((await enabled.service.tools('alice-connection', 'alice')).length, 2);
  assert.deepEqual(await enabled.service.invoke({ ...request(), operation: 'write_items' }, 'alice'), { count: 2 });
});
test('unknown operations, prototype names and invalid inputs cannot reach adapters', async () => {
  const { service, calls } = fixture();
  await assert.rejects(service.invoke({ ...request(), operation: 'missing' }, 'alice'), code('DENIED'));
  await assert.rejects(service.invoke({ ...request(), operation: 'constructor' }, 'alice'), code('INVALID_INPUT'));
  await assert.rejects(service.invoke(request({ limit: 0 }), 'alice'), code('INVALID_INPUT'));
  await assert.rejects(service.invoke(request({ limit: 2, token: 'must not pass' }), 'alice'), code('INVALID_INPUT'));
  assert.equal(calls.length, 0);
});
test('input snapshots cannot change while authorization is pending', async () => {
  let release; const pending = new Promise(resolve => { release = resolve; });
  const { service, calls } = fixture({ handler: { validateInput: async () => { await pending; return true; } } });
  const payload = request(), invocation = service.invoke(payload, 'alice');
  payload.input.limit = 999; payload.connectionId = 'bob-connection'; release();
  assert.deepEqual(await invocation, { count: 2 }); assert.ok(Object.isFrozen(calls[0].input));
});
test('revocation during validation prevents execution, and revocation during execution prevents output', async () => {
  const first = fixture({ handler: { validateInput: async () => { first.access.revoked = true; return true; } } });
  await assert.rejects(first.service.invoke(request(), 'alice'), code('DENIED')); assert.equal(first.calls.length, 0);
  const second = fixture({ handler: { execute: async () => { second.access.revoked = true; return { count: 2 }; } } });
  await assert.rejects(second.service.invoke(request(), 'alice'), code('DENIED'));
});
test('invalid results and sensitive provider errors never become successful public data', async () => {
  const invalid = fixture({ handler: { execute: async () => ({ count: 'bad' }) } });
  await assert.rejects(invalid.service.invoke(request(), 'alice'), code('INVALID_OUTPUT'));
  const leaking = fixture({ handler: { execute: async () => { throw new ConnectorError('PROVIDER_FAILED', 'secret-token'); } } });
  await assert.rejects(leaking.service.invoke(request(), 'alice'), error => error.code === 'PROVIDER_FAILED' && !error.message.includes('secret-token'));
});
test('cancellation, deadlines and uncooperative adapters settle without automatic retries', async () => {
  const aborted = new AbortController(); aborted.abort();
  const inactive = fixture(); await assert.rejects(inactive.service.invoke(request(), 'alice', { signal: aborted.signal }), code('CANCELLED')); assert.equal(inactive.calls.length, 0);
  let executions = 0, providerSignal;
  const delayed = fixture({ service: { timeoutMs: 20 }, handler: { execute: async ({ signal }) => { executions++; providerSignal = signal; return new Promise(() => {}); } } });
  await assert.rejects(delayed.service.invoke(request(), 'alice'), code('TIMEOUT'));
  assert.equal(executions, 1); assert.equal(providerSignal.aborted, true);
  const controller = new AbortController();
  const slow = fixture({ handler: { validateInput: () => new Promise(() => {}) } });
  const call = slow.service.invoke(request(), 'alice', { signal: controller.signal }); controller.abort();
  await assert.rejects(call, code('CANCELLED')); assert.equal(slow.calls.length, 0);
});
