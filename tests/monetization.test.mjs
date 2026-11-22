import test from 'node:test';
import assert from 'node:assert/strict';
import { monetizationCatalog } from '../dist/core/monetization.js';
import { EXAMPLE_MONETIZATION_CATALOG } from '../dist/presets/monetization.js';

test('catalog supports copied mixed bundles without wallet, purchase or progression state', () => {
  const source = structuredClone(EXAMPLE_MONETIZATION_CATALOG);
  const catalog = monetizationCatalog({ ...source, balance: 999, ownerUnlimited: true, xp: 1000 });
  source.packs[0].contents[0].quantity = 999;
  assert.equal(catalog.packs[0].contents[0].quantity, 100);
  assert.equal(catalog.packs[2].contents.length, 2);
  assert.ok(Object.isFrozen(catalog.packs[2].contents));
  assert.deepEqual(Object.keys(catalog), ['resources', 'packs']);
  assert.ok(catalog.packs.every(pack => pack.priceLabel === null));
  assert.deepEqual(monetizationCatalog(), { resources: [], packs: [] });
});
test('catalog rejects duplicate and unknown IDs, unsafe amounts and oversized data', () => {
  const source = () => structuredClone(EXAMPLE_MONETIZATION_CATALOG);
  for (const amount of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '100']) {
    const value = source(); value.packs[0].contents[0].quantity = amount;
    assert.throws(() => monetizationCatalog(value), TypeError);
  }
  let value = source(); value.resources.push(value.resources[0]); assert.throws(() => monetizationCatalog(value));
  value = source(); value.packs.push(value.packs[0]); assert.throws(() => monetizationCatalog(value));
  value = source(); value.packs[0].contents[0].resourceId = 'unknown'; assert.throws(() => monetizationCatalog(value));
  value = source(); value.packs[0].contents.push(value.packs[0].contents[0]); assert.throws(() => monetizationCatalog(value));
  value = source(); value.resources[0].label = 'x'.repeat(121); assert.throws(() => monetizationCatalog(value));
  value = source(); value.packs[0].priceLabel = 10; assert.throws(() => monetizationCatalog(value));
  value = source(); value.packs[0].priceLabel = 'x'.repeat(81); assert.throws(() => monetizationCatalog(value));
});
test('host-defined units and display labels do not impose a currency or charging policy', () => {
  const value = monetizationCatalog({ resources: [{ id: 'exports', label: 'Document exports', kind: 'consumable' }], packs: [{ id: 'export-bundle', title: 'Export bundle', contents: [{ resourceId: 'exports', quantity: 20 }], priceLabel: 'Host-supplied display quote' }] });
  assert.equal(value.packs[0].contents[0].resourceId, 'exports');
  assert.equal(value.packs[0].priceLabel, 'Host-supplied display quote');
  assert.equal(Object.hasOwn(value.packs[0], 'amountMinor'), false);
});
