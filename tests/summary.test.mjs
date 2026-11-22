import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSummary, summaryLevel, formatSummaryValue, summaryDescription, trackerPoints, previewPosition } from '../dist/core/summary.js';

test('explicit summary priority, zero/false values and immutable copies are preserved', () => {
  const source = { label: 'Tool', icon: 'chart', items: [{ id: 'first', label: 'Revenue', value: 0, format: 'currency' }, { id: 'second', label: 'Ready', value: false }], tracker: { values: [1, 2] }, status: { label: 'Live', live: true, tone: 'success' } };
  const model = normalizeSummary(source);
  source.items[0].value = 99; source.tracker.values.push(3);
  assert.equal(model.items[0].value, 0);
  assert.equal(model.items[1].value, false);
  assert.deepEqual(model.tracker.values, [1, 2]);
  assert.ok(Object.isFrozen(model.items[0])); assert.ok(Object.isFrozen(model.tracker.values));
  assert.equal(summaryDescription(model), 'Tool. Revenue: $0. Ready: false. Live');
  assert.deepEqual(normalizeSummary({ label: 'Plain tool' }).items, []);
});
test('summary contracts reject malformed models instead of inferring business meaning', () => {
  for (const value of [null, [], { items: 'data' }, { items: [{ value: {} }] }, { items: [{ value: Infinity }] }, { items: [{ id: 'x' }, { id: 'x' }] }, { status: { tone: 'unknown' } }, { tracker: { values: [1, NaN] } }]) {
    assert.throws(() => normalizeSummary(value), TypeError);
  }
  const model = normalizeSummary({ tracker: { values: Array.from({ length: 100 }, (_, index) => index) } });
  assert.equal(model.tracker.values.length, 60); assert.equal(model.tracker.values[0], 40);
});
test('available size selects progressively less information at exact configurable boundaries', () => {
  assert.equal(summaryLevel(0), 'signal'); assert.equal(summaryLevel(63), 'signal');
  assert.equal(summaryLevel(64), 'primary'); assert.equal(summaryLevel(159), 'primary');
  assert.equal(summaryLevel(160), 'compact'); assert.equal(summaryLevel(260), 'preview');
  assert.equal(summaryLevel(85, { primaryAt: 90, compactAt: 180, previewAt: 300 }), 'signal');
  assert.throws(() => summaryLevel(-1), TypeError);
  assert.throws(() => summaryLevel(100, { primaryAt: 200, compactAt: 100, previewAt: 300 }), TypeError);
});
test('small values use compact formatting; full preview retains exact display value', () => {
  const item = { value: 2840, format: 'currency', currency: 'USD' };
  assert.equal(formatSummaryValue(item, true), '$2.8K'); assert.equal(formatSummaryValue(item), '$2,840');
  assert.equal(formatSummaryValue({ value: 'Note <b>text</b>', format: 'text' }), 'Note <b>text</b>');
  assert.equal(formatSummaryValue({ value: null, format: 'number' }), '—');
  assert.equal(formatSummaryValue({ value: 'bad', format: 'currency' }), '—');
});
test('trackers handle empty/constant/single points and remain within small geometry', () => {
  assert.equal(trackerPoints([]), ''); assert.equal(trackerPoints([5]), '50.00,12.00');
  assert.equal(trackerPoints([5, 5]), '0.00,12.00 100.00,12.00');
  for (const point of trackerPoints([0, 10, 0], 20, 2).split(' ')) {
    const [x, y] = point.split(',').map(Number); assert.ok(x >= 0 && x <= 20 && y >= 0 && y <= 2);
  }
  assert.throws(() => trackerPoints([NaN]), TypeError);
});
test('information preview flips above and clamps to viewport at screen edges', () => {
  const viewport = { width: 800, height: 600 }, size = { width: 320, height: 140 };
  assert.deepEqual(previewPosition({ left: 20, top: 20, right: 40, bottom: 40 }, size, viewport), { left: 20, top: 48 });
  assert.deepEqual(previewPosition({ left: 780, top: 570, right: 800, bottom: 590 }, size, viewport), { left: 472, top: 422 });
  assert.throws(() => previewPosition({ left: NaN, top: 0, right: 0, bottom: 0 }, size, viewport), TypeError);
});
