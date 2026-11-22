import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseReader } from '../dist/merchant/platform/supabase-rest.js';
import { createInventoryRepository } from '../dist/merchant/inventory-repository.js';

const workspaceId = '10000000-0000-0000-0000-000000000001';
const otherWorkspace = '10000000-0000-0000-0000-000000000002';
const itemId = '20000000-0000-0000-0000-000000000001';
const config = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_fixture' };
const row = (extra = {}) => ({
  id: itemId, workspace_id: workspaceId, title: 'Fixture', sku: null, status: 'ready_for_review', quantity: 0,
  currency_code: 'USD', intake_cost_minor: 1234, suggested_price_minor: null, approved_price_minor: 0, version: 1,
  created_at: '2026-11-12T12:00:00Z', updated_at: '2026-11-12T12:00:00Z', archived_at: null, ...extra,
});
const reader = (fetch) => createSupabaseReader({ ...config, fetch });
const response = (rows, status = 200) => new Response(JSON.stringify(rows), { status });

test('Supabase reader requires HTTPS origin and a modern public key', () => {
  for (const url of ['http://example.com', 'https://user:password@example.com', 'https://example.com/leak', 'https://example.com/?key=secret']) {
    assert.throws(() => createSupabaseReader({ ...config, url }), TypeError);
  }
  for (const publishableKey of ['sb_secret_private', 'eyJlegacy', '', undefined]) {
    assert.throws(() => createSupabaseReader({ ...config, publishableKey }), TypeError);
  }
});

test('reader refuses unauthenticated requests and keeps tokens out of URL', async () => {
  const calls = [];
  const transport = reader(async (url, options) => { calls.push({ url, options }); return response([]); });
  await assert.rejects(transport.read('inventory_items', {}), { code: 'authentication_required' });
  assert.equal(calls.length, 0);
  await transport.read('inventory_items', { limit: 1 }, { accessToken: 'fixture-token' });
  assert.equal(calls[0].options.headers.Authorization, 'Bearer fixture-token');
  assert.equal(calls[0].options.headers.apikey, config.publishableKey);
  assert.equal(calls[0].url.href.includes('fixture-token'), false);
  assert.equal(calls[0].options.method, 'GET');
  assert.equal(calls[0].options.cache, 'no-store');
  assert.equal(calls[0].options.credentials, 'omit');
  assert.equal(calls[0].options.redirect, 'error');
});

test('reader exposes safe failures without provider bodies or secrets', async () => {
  for (const [status, code] of [[401, 'authentication_required'], [403, 'access_denied'], [500, 'service_error']]) {
    const transport = reader(async () => response({ message: 'PRIVATE provider detail' }, status));
    await assert.rejects(transport.read('inventory_items', {}, { accessToken: 'fixture' }), error => {
      assert.equal(error.code, code); assert.equal(error.message.includes('PRIVATE'), false); return true;
    });
  }
  await assert.rejects(reader(async () => { throw new Error('PRIVATE'); }).read('inventory_items', {}, { accessToken: 'fixture' }), { code: 'network_error' });
  await assert.rejects(reader(async () => response({ unexpected: true })).read('inventory_items', {}, { accessToken: 'fixture' }), { code: 'invalid_response' });
  await assert.rejects(reader(async () => new Response('broken JSON')).read('inventory_items', {}, { accessToken: 'fixture' }), { code: 'invalid_response' });
});

test('cancellation prevents requests and rejects late responses', async () => {
  const controller = new AbortController(); controller.abort();
  let called = false;
  const transport = reader(async () => { called = true; return response([]); });
  await assert.rejects(transport.read('inventory_items', {}, { accessToken: 'fixture', signal: controller.signal }), { name: 'AbortError' });
  assert.equal(called, false);
  const later = new AbortController();
  const late = reader(async () => { later.abort(); return response([]); });
  await assert.rejects(late.read('inventory_items', {}, { accessToken: 'fixture', signal: later.signal }), { name: 'AbortError' });
});

test('inventory pages use explicit workspace, stable ordering and lookahead without leaking private columns', async () => {
  let request;
  const source = [row(), row({ id: '20000000-0000-0000-0000-000000000002' })];
  const repository = createInventoryRepository({ reader: { read: async (...args) => { request = args; return source; } } });
  const result = await repository.list({ workspaceId, limit: 1, accessToken: 'session-one' });
  assert.equal(request[0], 'inventory_items');
  assert.equal(request[1].workspace_id, `eq.${workspaceId}`);
  assert.equal(request[1].order, 'created_at.desc,id.desc');
  assert.equal(request[1].limit, 2);
  assert.equal(request[2].accessToken, 'session-one');
  assert.equal(result.items.length, 1); assert.equal(result.nextOffset, 1);
  assert.equal(result.items[0].approvedPriceMinor, 0); assert.equal(result.items[0].quantity, 0);
  assert.equal(result.items[0].suggestedPriceMinor, null);
  source[0].title = 'mutated'; assert.equal(result.items[0].title, 'Fixture');
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.items) && Object.isFrozen(result.items[0]));
  assert.equal('research' in result.items[0], false);
});

test('inventory rejects cross-workspace, malformed, duplicate and inexact data', async () => {
  for (const rows of [[row({ workspace_id: otherWorkspace })], [row({ quantity: -1 })], [row({ approved_price_minor: 2 ** 60 })], [row({ version: 0 })], [row({ currency_code: 'usd' })], [row({ created_at: 'invalid' })], [row(), row()], [null]]) {
    const repository = createInventoryRepository({ reader: { read: async () => rows } });
    await assert.rejects(repository.list({ workspaceId }), { code: 'invalid_response' });
  }
});

test('inventory refuses invalid selectors before I/O', async () => {
  let called = false;
  const repository = createInventoryRepository({ reader: { read: async () => { called = true; return []; } } });
  for (const options of [{ workspaceId: 'guess' }, { workspaceId, limit: 101 }, { workspaceId, limit: 0 }, { workspaceId, offset: -1 }, { workspaceId, offset: Number.MAX_SAFE_INTEGER }]) {
    await assert.rejects(repository.list(options));
  }
  await assert.rejects(repository.get({ workspaceId, itemId: 'bad' }));
  assert.equal(called, false);
});

test('item reads return null for absent/invisible rows and reject another item', async () => {
  let rows = [];
  const repository = createInventoryRepository({ reader: { read: async () => rows } });
  assert.equal(await repository.get({ workspaceId, itemId }), null);
  const page = await repository.list({ workspaceId });
  assert.deepEqual(page.items, []); assert.equal(page.nextOffset, null);
  rows = [row({ id: '20000000-0000-0000-0000-000000000099' })];
  await assert.rejects(repository.get({ workspaceId, itemId }), { code: 'invalid_response' });
});

test('sessions are passed per read with no retained credentials or cached rows', async () => {
  const tokens = [];
  const repository = createInventoryRepository({ reader: reader(async (_url, options) => {
    tokens.push(options.headers.Authorization);
    return response(tokens.length === 1 ? [row()] : []);
  }) });
  assert.equal((await repository.list({ workspaceId, accessToken: 'first' })).items.length, 1);
  assert.equal((await repository.list({ workspaceId, accessToken: 'second' })).items.length, 0);
  await assert.rejects(repository.list({ workspaceId }), { code: 'authentication_required' });
  assert.deepEqual(tokens, ['Bearer first', 'Bearer second']);
});
