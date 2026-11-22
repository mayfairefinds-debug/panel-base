import test from 'node:test';
import assert from 'node:assert/strict';
import { Notebook, createNotebook, validateNotebook, entryText, visibleStrokeIndices } from '../dist/core/notes.js';
import { touchingStroke } from '../dist/core/note-structure.js';
import { notebookBackup, readNotebookBackup } from '../dist/platform/notebooks.js';

function book() { let id = 0; return new Notebook(createNotebook({ id: 'book' }), { id: () => `n-${++id}` }); }
const selection = (notebook, id, start, end) => ({ kind: 'text', start, end, revisionId: notebook.snapshot.entries.find(e => e.id === id).activeRevisionId });
test('old notebooks gain empty content relationships without losing existing state', () => {
  const source = createNotebook({ id: 'old' }); const restored = validateNotebook(source);
  assert.deepEqual(restored.structure, { version: 1, regions: [], links: [], sheets: [], cuts: [] }); assert.equal(source.structure, undefined);
});
test('a box edits the same parent source and preserves immutable originals and saved versions', () => {
  const notebook = book(), id = notebook.capture('text', { text: 'alpha beta gamma' });
  const region = notebook.box(id, selection(notebook, id, 6, 10)), prior = notebook.snapshot;
  const revision = notebook.editBox(region, 'BETA', { expectedRevisionId: null });
  assert.equal(entryText(notebook.snapshot.entries[0]), 'alpha BETA gamma'); assert.equal(notebook.snapshot.entries[0].source.text, 'alpha beta gamma');
  assert.equal(notebook.snapshot.structure.regions[0].selection.revisionId, revision); assert.equal(prior.structure.regions[0].selection.revisionId, null);
  assert.throws(() => notebook.editBox(region, 'stale', { expectedRevisionId: null }), /source changed/);
});
test('saved boxes remain pinned after later parent edits and cannot overwrite newer text', () => {
  const notebook = book(), id = notebook.capture('text', { text: 'Original words' }), region = notebook.box(id, selection(notebook, id, 0, 8));
  notebook.revise(id, 'New parent text');
  assert.equal(notebook.snapshot.structure.regions[0].selection.revisionId, null);
  assert.throws(() => notebook.editBox(region, 'obsolete', { expectedRevisionId: null }), /source changed/);
  assert.equal(entryText(notebook.snapshot.entries[0]), 'New parent text'); assert.doesNotThrow(() => validateNotebook(notebook.snapshot));
});
test('nested boxes validate containment, source identities and cycles atomically', () => {
  const notebook = book(), id = notebook.capture('text', { text: 'abcdefghij' }), parent = notebook.box(id, selection(notebook, id, 2, 8));
  notebook.box(id, selection(notebook, id, 3, 5), { parentId: parent });
  const before = notebook.snapshot; assert.throws(() => notebook.box(id, selection(notebook, id, 0, 4), { parentId: parent }), /outside/); assert.equal(notebook.snapshot, before);
  const invalid = structuredClone(before); invalid.structure.regions[0].parentId = invalid.structure.regions[1].id; assert.throws(() => validateNotebook(invalid), /cyclic|outside/);
  assert.throws(() => notebook.box(id, selection(notebook, id, 2, 2)), /Select/);
});
test('text cuts atomically move only the selected current content, preserving source/history and independent notes', () => {
  const notebook = book(), id = notebook.capture('text', { text: 'left middle right' }); let changes = 0; const off = notebook.subscribe(() => changes++); changes = 0;
  const moved = notebook.cut(id, selection(notebook, id, 5, 12)); off();
  assert.equal(changes, 1); assert.equal(entryText(notebook.snapshot.entries[0]), 'left right'); assert.equal(notebook.snapshot.entries[0].source.text, 'left middle right');
  const child = notebook.snapshot.entries.find(e => e.id === moved); assert.equal(entryText(child), 'middle '); assert.equal(child.source.copiedFrom.entryId, id);
  assert.equal(notebook.snapshot.structure.links.length, 0); assert.equal(notebook.snapshot.structure.regions.length, 0); assert.equal(notebook.snapshot.structure.cuts.length, 1);
  notebook.revise(moved, 'independent'); assert.equal(entryText(notebook.snapshot.entries[0]), 'left right');
  const snapshot = notebook.snapshot; assert.throws(() => notebook.cut(id, { kind: 'text', start: 0, end: 2, revisionId: null }), /stale/); assert.equal(notebook.snapshot, snapshot);
});
test('cuts preserve older region versions and stale editor drafts cannot overwrite them', () => {
  const notebook = book(), id = notebook.capture('text', { text: 'a b c' }); notebook.box(id, selection(notebook, id, 2, 3)); notebook.draftRevision(id, 'Unfinished draft'); notebook.cut(id, selection(notebook, id, 2, 4));
  assert.equal(notebook.snapshot.draft.revisions[id].text, 'Unfinished draft');
  assert.throws(() => notebook.editText(id, 'stale draft', { expectedRevisionId: null }), /source changed/);
});
const ink = { width: 100, height: 100, strokes: [
  { pointer: 'pen', points: [{ x: 0, y: 50, p: .2, t: 0 }, { x: 100, y: 50, p: .8, t: 10 }] },
  { pointer: 'pen', points: [{ x: 0, y: 0, p: 1, t: 0 }, { x: 10, y: 10, p: 1, t: 10 }] },
] };
test('ink cuts move whole crossing strokes including endpoints outside the rectangle', () => {
  const notebook = book(), id = notebook.capture('ink', { ink }), area = { kind: 'rect', x: .4, y: .4, w: .2, h: .2 };
  assert.ok(touchingStroke(ink.strokes[0], area, 100, 100));
  const region = notebook.box(id, area), child = notebook.cut(id, area);
  assert.deepEqual(visibleStrokeIndices(notebook.snapshot, notebook.snapshot.entries[0]), [1]);
  assert.deepEqual(visibleStrokeIndices(notebook.snapshot, notebook.snapshot.entries.find(e => e.id === child)), [0]);
  assert.deepEqual(notebook.snapshot.entries[0].source.ink.strokes, ink.strokes);
  assert.deepEqual(notebook.snapshot.structure.regions.find(r => r.id === region).strokeIndices, [0, 1]);
  const snapshot = notebook.snapshot; assert.throws(() => notebook.cut(id, area), /no ink/); assert.equal(notebook.snapshot, snapshot);
});
test('image cuts reference unchanged original bytes and reject overlapping or out-of-source moves', async () => {
  const notebook = book(), assets = new Map([['photo', new Blob([new Uint8Array([0, 255, 4])], { type: 'image/png' })]]);
  const id = notebook.capture('image', { assetId: 'photo', mime: 'image/png' }), area = { kind: 'rect', x: .1, y: .2, w: .3, h: .4 }, child = notebook.cut(id, area);
  assert.deepEqual(notebook.snapshot.entries.find(e => e.id === child).crop, { x: .1, y: .2, w: .3, h: .4 });
  assert.equal(notebook.snapshot.entries[0].source.assetId, notebook.snapshot.entries[1].source.assetId);
  const snapshot = notebook.snapshot; assert.throws(() => notebook.cut(id, area), /overlaps/); assert.equal(notebook.snapshot, snapshot);
  assert.throws(() => notebook.cut(child, { ...area, x: .8 }), /inside|nonempty/);
  const copy = readNotebookBackup(await notebookBackup(notebook.snapshot, assets)); assert.deepEqual(copy.book.structure, notebook.snapshot.structure); assert.deepEqual([...new Uint8Array(await copy.assets.get('photo').arrayBuffer())], [0, 255, 4]);
});
test('logical connections and sheets retain canonical note identities and reject invalid memberships', () => {
  const notebook = book(), a = notebook.capture('text', { text: 'one' }), b = notebook.capture('text', { text: 'two' });
  const link = notebook.connectNotes(a, b); assert.throws(() => notebook.connectNotes(b, a), /duplicate/); assert.throws(() => notebook.connectNotes(a, a), /Invalid/);
  const members = [a, b], sheet = notebook.combineNotes('Larger sheet', members); members.push('external');
  notebook.editText(a, 'updated', { expectedRevisionId: null }); assert.equal(notebook.snapshot.entries.length, 2); assert.deepEqual(notebook.snapshot.structure.sheets[0].members, [a, b]);
  assert.throws(() => notebook.combineNotes('Bad', [a, 'missing']), /distinct/);
  notebook.separateSheet(sheet); notebook.disconnectNotes(link); assert.equal(notebook.snapshot.entries.length, 2); assert.equal(entryText(notebook.snapshot.entries[0]), 'updated');
});
test('view drafts survive backups with their expected version and clear only on successful Apply', async () => {
  const notebook = book(), id = notebook.capture('text', { text: 'original' });
  notebook.draftView(id, null, 'unfinished', null);
  const restored = new Notebook(readNotebookBackup(await notebookBackup(notebook.snapshot, new Map())).book);
  assert.equal(Object.values(restored.snapshot.draft.views)[0].text, 'unfinished');
  restored.revise(id, 'external'); assert.throws(() => restored.editText(id, 'unfinished', { expectedRevisionId: null }), /source changed/);
  assert.equal(Object.values(restored.snapshot.draft.views)[0].text, 'unfinished');
  restored.draftView(id, null, null); assert.equal(Object.keys(restored.snapshot.draft.views).length, 0);
  restored.draftView(id, null, 'final', restored.snapshot.entries[0].activeRevisionId);
  restored.editText(id, 'final', { expectedRevisionId: restored.snapshot.entries[0].activeRevisionId }); assert.equal(Object.keys(restored.snapshot.draft.views).length, 0);
});
