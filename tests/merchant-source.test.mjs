import test from 'node:test';
import assert from 'node:assert/strict';
import { createInventorySource } from '../dist/merchant/inventory-source.js';
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };

test('switching workspace clears private records and ignores late responses', async () => {
  const waits = [], states = [];
  const source = createInventorySource({ repository: { list(options) { const wait = deferred(); waits.push({ ...wait, options }); return wait.promise; } }, onChange: state => states.push(state) });
  const first = source.connect({ workspaceId: 'A', accessToken: 'token-A' });
  const second = source.connect({ workspaceId: 'B', accessToken: 'token-B' });
  assert.ok(waits[0].options.signal.aborted); assert.deepEqual(source.state.items, []);
  waits[1].resolve({ items: [{ id: 'B' }], nextOffset: null }); await second;
  waits[0].resolve({ items: [{ id: 'A' }], nextOffset: null }); await first;
  assert.deepEqual(source.state.items, [{ id: 'B' }]);
  assert.ok(Object.isFrozen(source.state) && Object.isFrozen(source.state.items));
  assert.equal(states.at(-1).phase, 'ready');
});

test('disconnect and disposal clear rows and reject late completions', async () => {
  const wait = deferred(); let calls = 0;
  const source = createInventorySource({ repository: { list: () => { calls++; return wait.promise; } } });
  const loading = source.connect({ workspaceId: 'A', accessToken: 'fixture' });
  source.disconnect(); wait.resolve({ items: [{ id: 'private' }], nextOffset: null }); await loading;
  assert.equal(source.state.phase, 'disconnected'); assert.deepEqual(source.state.items, []);
  source.dispose(); await source.refresh(); assert.equal(calls, 1);
  assert.throws(() => source.connect({}), /disposed/);
});

test('pagination deduplicates overlaps and failures clear private records', async () => {
  let page = 0;
  const source = createInventorySource({ repository: { list: async options => {
    page++;
    if (page === 1) return { items: [{ id: 'one' }], nextOffset: 50 };
    if (page === 2) { assert.equal(options.offset, 50); return { items: [{ id: 'one' }, { id: 'two' }], nextOffset: null }; }
    throw Object.assign(new Error('PRIVATE provider detail'), { code: 'access_denied' });
  } } });
  await source.connect({ workspaceId: 'A', accessToken: 'fixture' }); await source.more();
  assert.equal(source.state.items.length, 2); await source.more(); assert.equal(page, 2);
  await source.refresh(); assert.equal(source.state.phase, 'error');
  assert.deepEqual(source.state.items, []); assert.equal(source.state.error, 'access_denied');
});
