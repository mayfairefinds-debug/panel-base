import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLE_PRESETS, exampleSnapshot } from '../dist/presets/examples.js';

test('business presets satisfy one general information contract with deterministic values', () => {
  for (const preset of EXAMPLE_PRESETS) {
    const first = exampleSnapshot(preset.id, 0), next = exampleSnapshot(preset.id, 1, { live: true });
    assert.equal(first.items.length, 3); assert.equal(next.items.length, 3);
    assert.equal(first.status.live, false); assert.equal(next.status.live, true);
    assert.equal(first.tracker.values.at(-1), first.items[0].value);
    assert.equal(next.tracker.values.at(-1), next.items[0].value);
    assert.deepEqual(exampleSnapshot(preset.id, 5), exampleSnapshot(preset.id, 5));
    assert.ok(Object.isFrozen(next));
  }
  assert.equal(exampleSnapshot('sales', 0).items[0].value, 2840);
  assert.equal(exampleSnapshot('queue', 0).items[0].id, 'waiting');
  assert.equal(exampleSnapshot('service', 6).status.tone, 'warning');
  assert.equal(exampleSnapshot('sales', 30).tracker.values.length, 24);
});
test('preset input errors are explicit and cannot resolve prototype names', () => {
  assert.throws(() => exampleSnapshot('__proto__'), RangeError);
  assert.throws(() => exampleSnapshot('sales', -1), RangeError);
  assert.throws(() => exampleSnapshot('sales', 1.5), RangeError);
  assert.throws(() => exampleSnapshot('sales', 0, { live: 'true' }), TypeError);
});
