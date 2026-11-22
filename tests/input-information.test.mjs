import test from 'node:test';
import assert from 'node:assert/strict';
import { InformationRecord, InputInfoSettings, inputInfoSettings, copyFieldValue } from '../dist/core/input-information.js';
import { inputPreferences } from '../dist/platform/input-preferences.js';
test('information history preserves original and copied selection values', () => {
  const source = ['a'], record = new InformationRecord({ key: 'category', value: source }); source.push('b'); assert.deepEqual(record.snapshot.original, ['a']);
  const expected = { value: ['a'], revision: 0 }, provenance = { notebookId: 'source', entries: [{ entryId: 'entry', revisionId: null }] };
  record.commit(['b'], expected, { source: 'editor', provenance }); provenance.entries[0].entryId = 'changed';
  assert.deepEqual(record.snapshot.original, ['a']); assert.deepEqual(record.snapshot.value, ['b']); assert.equal(record.snapshot.changes[0].provenance.entries[0].entryId, 'entry'); assert.ok(Object.isFrozen(record.snapshot.changes[0].provenance.entries[0])); assert.throws(() => record.update({ value: [] }));
});
test('concurrent edits, including change-away-and-back, cannot silently overwrite', () => {
  const record = new InformationRecord({ key: 'name', value: 'Original' }), expected = { value: 'Original', revision: 0 };
  record.observe('External'); record.observe('Original'); assert.throws(() => record.commit('Stale', expected), /changed while/); assert.equal(record.snapshot.value, 'Original'); assert.equal(record.snapshot.changes.length, 2);
  assert.equal(record.observe('Original'), false); assert.throws(() => copyFieldValue(NaN)); assert.throws(() => copyFieldValue({ html: '<script>' }));
});
test('shared input settings validate modes, delays and independent method snapshots', () => {
  const methods = ['type', 'ink'], settings = new InputInfoSettings({ inputMethods: methods }); methods.push('camera'); assert.deepEqual(settings.snapshot.inputMethods, ['type', 'ink']);
  settings.update({ enabled: false }); assert.equal(settings.snapshot.enabled, false); assert.throws(() => settings.update({ delay: -1 })); assert.throws(() => settings.update({ inputMethods: [] })); assert.throws(() => inputInfoSettings({ annotations: 'true' })); assert.equal(settings.snapshot.delay, 250);
});
test('preference adapter only persists validated preferences and reports failures', () => {
  let saved; const repository = inputPreferences({ storage: () => ({ getItem: () => saved, setItem: (_, value) => saved = value }) });
  assert.equal(repository.load().value.enabled, true); repository.save(inputInfoSettings({ hover: false })); assert.equal(repository.load().value.hover, false); assert.ok(!saved.includes('fieldValue'));
  saved = '{bad'; assert.ok(repository.load().error); const unavailable = inputPreferences({ storage: () => { throw new Error('blocked'); } }); assert.match(unavailable.save(inputInfoSettings()).error.message, /blocked/);
});
