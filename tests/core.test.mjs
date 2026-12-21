import test from 'node:test';
import assert from 'node:assert/strict';
import { DataChannel, formatMetric, contentURL } from '../dist/core/data.js';
import { barPositions, clampPosition, normalizePanel } from '../dist/core/layout.js';
import { createLocalRepository } from '../dist/platform/storage.js';
import { DOCK_EDGES, tabOffsets, tabPositions } from '../dist/core/docking.js';

test('one channel supplies consistent snapshots, patches preserve unrelated fields', () => {
  const channel = new DataChannel({ sales: 10, orders: 2 });
  const first = [], second = [];
  const unsubscribe = channel.subscribe(value => first.push(value));
  channel.subscribe(value => second.push(value));
  channel.update({ sales: 30 });
  assert.deepEqual(first, second);
  assert.deepEqual(channel.snapshot, { sales: 30, orders: 2 });
  assert.equal(Object.isFrozen(channel.snapshot), true);
  unsubscribe();
  channel.update({ orders: 3 });
  assert.equal(first.length, 2);
  assert.equal(second.length, 3);
  assert.throws(() => channel.update(null), TypeError);
});
test('channel abort detaches subscriptions; already aborted signal never subscribes', () => {
  const channel = new DataChannel();
  const controller = new AbortController();
  let calls = 0;
  channel.subscribe(() => calls++, { signal: controller.signal });
  controller.abort();
  channel.update({ value: 1 });
  channel.subscribe(() => calls++, { signal: controller.signal });
  assert.equal(calls, 1);
});
test('metric formatting distinguishes text, numbers, invalid input and currency', () => {
  assert.equal(formatMetric('Keep going'), 'Keep going');
  assert.equal(formatMetric(2840, 'currency'), '$2,840');
  assert.equal(formatMetric(1234, 'number'), '1,234');
  assert.equal(formatMetric('bad', 'number'), '—');
  assert.equal(formatMetric('', 'currency'), '—');
  assert.equal(formatMetric(null, 'currency'), '—');
  assert.equal(formatMetric(20, 'currency', 'invalid'), '—');
});
test('content URLs allow relative HTTP pages and reject executable schemes/credentials', () => {
  assert.equal(contentURL('./tool', 'https://example.com/base/'), 'https://example.com/base/tool');
  for (const value of ['javascript:alert(1)', 'data:text/html,hi', 'file:///secret', 'https://user:pass@example.com']) {
    assert.throws(() => contentURL(value, 'https://example.com'), TypeError);
  }
});
test('panels remain inside owner bounds, including undersized owner', () => {
  assert.deepEqual(clampPosition(-20, 900, 300, 200, 800, 600), { x: 0, y: 372 });
  assert.deepEqual(clampPosition(1000, -4, 300, 200, 800, 600), { x: 500, y: 0 });
  assert.deepEqual(clampPosition(20, 20, 300, 200, 100, 100), { x: 0, y: 0 });
  assert.throws(() => clampPosition(NaN, 0, 10, 10, 100, 100), TypeError);
});
test('persisted layout rejects malformed IDs, CSS injection and unsupported edges', () => {
  assert.equal(normalizePanel({ id: '<script>' }), null);
  assert.equal(normalizePanel(null), null);
  const state = normalizePanel({ id: 'notes', x: 'url(evil)', y: '-10px', edge: 'diagonal', open: 'false', hidden: true });
  assert.equal(state.x, null); assert.equal(state.y, null); assert.equal(state.edge, null);
  assert.equal(state.open, false); assert.equal(state.hidden, true);
  assert.equal(normalizePanel({ id: 'notes', x: '25%', edge: 'right' }).edge, 'right');
  assert.equal(normalizePanel({ id: 'notes', minimized: true }).minimized, true);
  assert.equal(normalizePanel({ id: 'notes', minimized: 'true' }).minimized, false);
});
test('repository round trips snapshots and reports blocked/corrupt storage', () => {
  const values = new Map();
  const repository = createLocalRepository(() => ({ getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) }));
  assert.equal(repository.read().value, null);
  assert.equal(repository.write({ version: 2, note: 'Keep this' }).error, null);
  assert.equal(repository.read().value.note, 'Keep this');
  values.set('base-workspace-v1', '{broken');
  assert.ok(repository.read().error);
  const blocked = createLocalRepository(() => { throw new Error('Denied'); });
  assert.ok(blocked.read().error);
  assert.ok(blocked.write({}).error);
});
test('edge metadata and measured tab packing work without demo-specific indices', () => {
  for (const edge of Object.values(DOCK_EDGES)) {
    assert.ok(Object.isFrozen(edge));
    assert.ok(['x', 'y'].includes(edge.axis));
    assert.equal(DOCK_EDGES[edge.opposite].opposite, edge.anchor);
    assert.equal(DOCK_EDGES[edge.opposite].sign, -edge.sign);
  }
  assert.deepEqual(tabOffsets([40, 90, 30], { start: 12, gap: 6 }), [12, 58, 154]);
  assert.deepEqual(tabOffsets([], { start: 0, gap: 0 }), []);
  assert.throws(() => tabOffsets([NaN]), TypeError);
  assert.throws(() => tabOffsets([10], { gap: -1 }), TypeError);
});

test('bar packing wraps, bounds oversized panels, and validates dimensions', () => {
  const packed = barPositions([100, 100, 100], 240);
  assert.deepEqual(packed.positions, [{ x: 8, y: 0, width: 100 }, { x: 112, y: 0, width: 100 }, { x: 8, y: 40, width: 100 }]);
  assert.equal(packed.height, 80);
  assert.equal(barPositions([500], 200).positions[0].width, 184);
  assert.equal(barPositions([], 200).height, 40);
  assert.equal(barPositions([100], 0).positions[0].width, 0);
  assert.throws(() => barPositions([NaN], 200), TypeError);
  assert.throws(() => barPositions([100], 200, { rowHeight: 0 }), TypeError);
});
test('saved bar placement preserves order without accepting arbitrary placements', () => {
  assert.equal(normalizePanel({ id: 'clock', placement: 'bar', barOrder: 3 }).placement, 'bar');
  assert.equal(normalizePanel({ id: 'clock', placement: 'bar', barOrder: 3 }).barOrder, 3);
  assert.equal(normalizePanel({ id: 'clock', placement: 'url(evil)', barOrder: Infinity }).placement, null);
  assert.equal(normalizePanel({ id: 'clock', barOrder: Infinity }).barOrder, 0);
});

test('end-aligned bar panel stays at the top right while earlier panels wrap', () => {
  const { positions, height } = barPositions([150, 500, 104], 390, { endIndex: 2 });
  assert.deepEqual(positions[2], { x: 278, y: 0, width: 104 });
  assert.deepEqual(positions[0], { x: 8, y: 0, width: 150 });
  assert.deepEqual(positions[1], { x: 8, y: 40, width: 374 });
  assert.equal(height, 80);
  const narrow = barPositions([200, 104], 80, { endIndex: 1 });
  assert.ok(narrow.positions.every(position => position.x + position.width <= 80));
  assert.throws(() => barPositions([10], 200, { endIndex: 1 }), TypeError);
  assert.equal(normalizePanel({ id: 'personal', barAlign: 'end' }).barAlign, 'end');
  assert.equal(normalizePanel({ id: 'personal', barAlign: 'bogus' }).barAlign, null);
});

test('bounded edge tabs wrap lanes without reordering or changing unbounded offsets',()=>{
 assert.deepEqual(tabPositions([80,100,70],{available:220,start:10,gap:5,laneSize:28}),[{offset:10,laneOffset:0},{offset:95,laneOffset:0},{offset:10,laneOffset:33}]);
 assert.deepEqual(tabPositions([80,100],{available:1000,start:10,gap:5}).map(p=>p.offset),tabOffsets([80,100],{start:10,gap:5}));
 assert.throws(()=>tabPositions([10],{available:NaN}),TypeError);
});
