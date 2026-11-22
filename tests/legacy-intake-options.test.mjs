import { test } from 'node:test';
import assert from 'node:assert/strict';
import { intakeOptions, inventoryOptions, stepQuantity } from '../dist/merchant/legacy/src/intake-options.js';
import { preferences } from '../dist/merchant/legacy/preferences.mjs';
test('touch intake keeps storage optional, quantity directly editable, and invalid modes bounded', () => {
  const defaults = intakeOptions(); assert.equal(defaults.fields.storage, false); assert.equal(defaults.quantityControl, 'stepper'); assert.equal(defaults.fields.notes, true);
  assert.equal(intakeOptions({ weightControl: 'slider', weightMax: 99999 }).weightMax, 100);
  assert.equal(intakeOptions({ fields: { notes: false, arbitrary: true } }).fields.notes, false);
  assert.equal(intakeOptions({ fields: { arbitrary: true } }).fields.arbitrary, undefined);
});
test('quantity steppers enforce valid bounds while manual values remain the form source', () => {
  assert.equal(stepQuantity('1', -1), '1'); assert.equal(stepQuantity('1000000', 1), '1000000'); assert.equal(stepQuantity('15', 1), '16'); assert.equal(stepQuantity('', -1), '1');
});
test('inventory column choices are known and locations are deduplicated and bounded per account', () => {
  const normalized = inventoryOptions({ columns: ['location', 'cost', 'location', 'privateFake'], locations: [' Tray 1 ', 'tray 1', '', 25, 'a'.repeat(200)] });
  assert.deepEqual(normalized.columns, ['location', 'cost']); assert.equal(normalized.locations.length, 2); assert.equal(normalized.locations[1].length, 120);
  const saved = preferences({ intake: { weightControl: 'slider', fields: { storage: true } }, inventory: { locations: ['Ring tray'] } });
  assert.equal(saved.intake.weightControl, 'slider'); assert.equal(saved.intake.fields.storage, true); assert.deepEqual(saved.inventory.locations, ['Ring tray']);
});
