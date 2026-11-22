import test from 'node:test';
import assert from 'node:assert/strict';
import { linearScale, logScale, timeScale, bandScale, extent } from '../dist/core/scales.js';
import { formatValue, relativeTime, EventBus } from '../dist/core/format.js';
import { dataDescriptor, inferType, validCharts, autoAtom } from '../dist/core/descriptor.js';
import { queryRows, History } from '../dist/core/collections.js';
import { arcPath, pieSlices, treemap, flowLayout, projectGeo, geoPath } from '../dist/core/geometry.js';
import { compareRates } from '../dist/core/statistics.js';
import { layoutRepository } from '../dist/platform/layouts.js';
import { CHECKLIST, CHECKLIST_LAYERS } from '../dist/checklist.js';
import { BUSINESS_PRESETS } from '../dist/presets/business.js';
import { readFile } from 'node:fs/promises';
test('master sheet has 194 stable unique entries, exact layer counts and existing source files', async () => {
  assert.equal(CHECKLIST.length, 194); assert.equal(new Set(CHECKLIST.map(item => item.id)).size, 194);
  assert.deepEqual(CHECKLIST_LAYERS.map(layer => layer.items.length), [24, 49, 33, 36, 14, 21, 17]);
  await Promise.all([...new Set(CHECKLIST.map(item => item.source))].map(file => readFile(new URL(`../dist/${file}`, import.meta.url))));
});
test('scales support degenerate, reversed, bounded, date and category domains', () => {
  assert.equal(linearScale([0, 100], [0, 10])(50), 5); assert.equal(linearScale([5, 5], [0, 10])(5), 5);
  assert.equal(linearScale([0, 100], [0, 10], { clamp: true })(200), 10);
  assert.equal(linearScale([100, 0], [0, 10]).invert(5), 50); assert.deepEqual(linearScale([0, 4]).ticks(3), [0, 2, 4]);
  assert.ok(Math.abs(logScale([1, 100])(10) - .5) < 1e-10); assert.deepEqual(logScale([100, 1]).ticks(), [100, 10, 1]);
  assert.throws(() => logScale([0, 10])); assert.throws(() => linearScale([NaN, 1])); assert.throws(() => linearScale().ticks(Infinity));
  const time = timeScale(['2026-01-01', '2026-01-03'], [0, 10]); assert.equal(time('2026-01-02'), 5); assert.equal(time.invert(5).toISOString(), '2026-01-02T00:00:00.000Z');
  const band = bandScale(['A', 'A', 'B'], [0, 100], 0); assert.equal(band('B'), 50); assert.equal(band.bandwidth, 50); assert.ok(Number.isNaN(band('C')));
  assert.deepEqual(extent([null, '', 2, 8, Infinity]), [2, 8]);
});
test('formatters retain zero and false, respect locale, units and invalid data', () => {
  assert.equal(formatValue(null), '—'); assert.equal(formatValue(Infinity), '—'); assert.equal(formatValue(false), 'No'); assert.equal(formatValue(0), '0');
  assert.equal(formatValue(.125, { type: 'percent' }), '12.5%'); assert.equal(formatValue(1234, { locale: 'de-DE' }), '1.234');
  assert.match(formatValue(12, { type: 'currency' }), /12/); assert.equal(formatValue(3, { signDisplay: 'always' }), '+3');
  assert.equal(relativeTime('2026-01-01T00:01:00Z', { now: +new Date('2026-01-01T00:00:00Z') }), 'in 1 minute');
});
test('event bus disposes subscriptions, including abort lifecycle', () => {
  const bus = new EventBus(), events = [], abort = new AbortController(); const off = bus.on('data', value => events.push(value));
  bus.on('data', value => events.push(value * 2), { signal: abort.signal }); bus.emit('data', 3); abort.abort(); off(); bus.emit('data', 5); assert.deepEqual(events, [3, 6]);
});
test('descriptor inference and roles preserve a defensive data snapshot and compatible options', () => {
  assert.equal(inferType([null, false, true]), 'boolean'); assert.equal(inferType([0, 2]), 'number'); assert.equal(inferType(['2026-01-01']), 'date'); assert.equal(inferType([[1, 2]]), 'series');
  const rows = [{ label: 'A', value: 0, samples: [1, 2] }], data = dataDescriptor({ rows, x: 'label', y: ['value'] }); rows[0].samples.push(3); rows[0].value = 9;
  assert.equal(data.rows[0].value, 0); assert.deepEqual(data.rows[0].samples, [1, 2]); assert.ok(Object.isFrozen(data.rows[0].samples));
  assert.ok(validCharts(data).includes('pie')); assert.ok(!validCharts(dataDescriptor({ rows: [{ label: 'A', value: -1 }] })).includes('pie')); assert.equal(autoAtom({ type: 'series' }), 'sparkline');
  assert.throws(() => dataDescriptor({ rows: [], fields: {} })); assert.throws(() => dataDescriptor({ rows, y: 'unknown' })); assert.throws(() => dataDescriptor({ links: [{ source: 'a', target: 'b', value: -1 }] }));
  const cyclic = {}; cyclic.self = cyclic; assert.throws(() => dataDescriptor({ rows: [cyclic] }), /cycles/); assert.throws(() => dataDescriptor({ rows: [{ execute: () => {} }] }), /data only/);
});
test('table query sorts without source mutation, filters missing values, clamps pages', () => {
  const rows = [{ id: 'a', value: 2 }, { id: 'b', value: null }, { id: 'c', value: 10 }];
  const sorted = queryRows(rows, { sort: 'value', direction: 'desc', pageSize: 2, page: 1 }); assert.deepEqual(sorted.rows.map(row => row.id), ['c', 'a']); assert.equal(sorted.total, 3);
  assert.equal(queryRows(rows, { query: 'c', fields: ['id'], page: 99 }).page, 1); assert.deepEqual(rows.map(row => row.id), ['a', 'b', 'c']); assert.throws(() => queryRows(rows, { pageSize: 0 }));
});
test('history isolates snapshots and clears redo on a new branch', () => {
  const history = new History({ x: 0 }, { limit: 2 }); history.commit({ x: 1 }); history.commit({ x: 2 }); assert.equal(history.undo().x, 1); assert.equal(history.redo().x, 2);
  const copy = history.value; copy.x = 100; assert.equal(history.value.x, 2); history.undo(); history.commit({ x: 4 }); assert.equal(history.canRedo, false);
});
test('proportional charts conserve weights and reject invalid signs', () => {
  const slices = pieSlices([1, 3, 0]); assert.ok(Math.abs(slices[1].end - slices[0].start - Math.PI * 2) < 1e-10); assert.equal(slices[2].start, slices[2].end); assert.throws(() => pieSlices([-1]));
  assert.ok(!arcPath(0, 0, 10, 5, 0, Math.PI * 2).includes('NaN')); assert.throws(() => arcPath(0, 0, 5, 6, 0, 2));
  const rectangles = treemap([{ value: 1 }, { value: 3 }], { width: 400, height: 200 }); assert.equal(rectangles.reduce((sum, rect) => sum + rect.width * rect.height, 0), 80000); assert.equal(rectangles[0].width, 100);
});
test('flow layout places a DAG in order, conserves link widths and rejects cycles', () => {
  const flow = flowLayout([{ source: 'A', target: 'B', value: 8 }, { source: 'A', target: 'C', value: 2 }, { source: 'B', target: 'D', value: 8 }]);
  const a = flow.nodes.find(node => node.id === 'A'), b = flow.nodes.find(node => node.id === 'B'); assert.ok(a.x < b.x); assert.equal(a.value, 10); assert.ok(flow.nodes.every(node => node.y + node.height <= 220 + 1e-9));
  assert.throws(() => flowLayout([{ source: 'A', target: 'B', value: 1 }, { source: 'B', target: 'A', value: 1 }]), /cycle/);
});
test('geo projection bounds coordinates and supports polygon holes', () => {
  assert.deepEqual(projectGeo(0, 0, 400, 200), [200, 100]); assert.deepEqual(projectGeo(200, -100, 400, 200), [400, 200]);
  assert.equal((geoPath({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [0, 1]], [[.2, .2], [.3, .2], [.2, .3]]] }, 400, 200).match(/Z/g) || []).length, 2);
});
test('layout repository round trips only the caller snapshot and reports storage failure', () => {
  const store = new Map(), repository = layoutRepository({ storage: () => ({ getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) }) });
  repository.save('__proto__', { version: 1 }); assert.deepEqual(repository.names(), ['__proto__']); assert.equal(repository.load('__proto__').version, 1); assert.throws(() => repository.load('missing')); assert.throws(() => repository.save(' ', {}));
  assert.throws(() => layoutRepository({ storage: () => { throw new Error('blocked'); } }).names(), /blocked/);
});
test('business presets remain 17 data configurations with documented statistical bounds', () => {
  assert.equal(BUSINESS_PRESETS.length, 17); assert.equal(new Set(BUSINESS_PRESETS.map(preset => preset.id)).size, 17); for (const preset of BUSINESS_PRESETS) if (preset.descriptor) assert.ok(validCharts(dataDescriptor(preset.descriptor)).includes(preset.type));
  const comparison = compareRates({ successes: 180, trials: 2000 }, { successes: 225, trials: 2050 }); assert.ok(comparison.low < comparison.difference && comparison.high > comparison.difference); assert.equal(comparison.confidence, .95); assert.equal(comparison.sufficient, true); assert.throws(() => compareRates({ trials: 0, successes: 0 }, { trials: 2, successes: 1 }));
});
