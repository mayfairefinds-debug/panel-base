import test from 'node:test';
import assert from 'node:assert/strict';
import { createItemContext } from '../dist/merchant/item-context.js';

test('item context is scoped, changes only selection and deduplicates repeated requests', () => {
  const selected = [], context = createItemContext({ onSelect: value => selected.push(value) });
  assert.equal(context.select({ id: 'one', kind: 'review' }), false);
  context.connect({ userId: 'user', workspaceId: 'workspace' });
  assert.equal(context.select({ id: 'one', kind: 'review' }), true);
  assert.equal(context.select({ id: 'one', kind: 'review' }), true);
  assert.equal(selected.length, 1); assert.deepEqual(context.current, { id: 'one', kind: 'review' });
  const copy = context.current; copy.id = 'mutated'; assert.equal(context.current.id, 'one');
});
test('scope changes invalidate in-flight selection callbacks and clear selected records', () => {
  let isCurrent; const context = createItemContext({ onSelect: (_, meta) => { isCurrent = meta.isCurrent; } });
  context.connect({ userId: 'one', workspaceId: 'a' }); context.select({ id: 'item', kind: 'inventory' });
  assert.equal(isCurrent(), true); context.connect({ userId: 'two', workspaceId: 'b' });
  assert.equal(isCurrent(), false); assert.equal(context.current, null);
  context.select({ id: 'other', kind: 'review' }); context.clear(); assert.equal(context.current, null); assert.equal(isCurrent(), false);
});
test('a host can hold selection during a pending write without mutating context', () => {
  let locked = false, held = 0; const context = createItemContext({ canSelect: () => !locked, onHeld: () => held++ });
  context.connect({ userId: 'user', workspaceId: 'workspace' }); context.select({ id: 'one', kind: 'review' });
  locked = true; assert.equal(context.select({ id: 'two', kind: 'review' }), false);
  assert.equal(context.current.id, 'one'); assert.equal(held, 1);
  locked = false; assert.equal(context.select({ id: 'two', kind: 'review' }), true);
  assert.equal(context.select({ id: '', kind: 'review' }), false); assert.equal(context.select({ id: 'one', kind: 'invented' }), false);
});
