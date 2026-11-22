import { element } from './atoms/ui.js';
import { EXTENSIONS } from './extensions.js';
import { extensionDemo } from './extension-demos.js';
import { Notebook, createNotebook } from './core/notes.js';
import { MediaCapture, audioWAV } from './platform/peripherals.js';
import { NotebookRepository, notebookBackup, readNotebookBackup } from './platform/notebooks.js';
import { createNoteWidget } from './components/note-widget.js';
import { createNoteView } from './components/note-view.js';
import { createNoteBoard } from './components/note-board.js';
import { entryText } from './core/notes.js';
import './components/panels.js';
const fixture = document.querySelector('#notes-test-fixture'), results = [], wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const assert = (value, message) => { if (!value) throw new Error(message); };
const find = (root, label) => [...root.querySelectorAll('button')].find(node => node.textContent === label);
const ink = { width: 1000, height: 360, strokes: [{ pointer: 'pen', points: [{ x: 20, y: 10, p: .2, t: 0 }, { x: 20, y: 100, p: .9, t: 100 }] }] };
const capabilities = async () => ({ ink: true, audio: true, engine: 'Fixture only' });
async function until(predicate) { const start = performance.now(); while (!predicate()) { if (performance.now() - start > 15000) throw new Error('Expected update did not occur'); await wait(20); } }
async function test(name, run) { try { await run(); results.push({ name, passed: true }); } catch (error) { results.push({ name, passed: false, error: error.message }); } finally { fixture.replaceChildren(); } const result = results.at(-1); document.querySelector('#notes-test-results').append(element('li', { style: { color: result.passed ? 'var(--success)' : 'var(--danger)' } }, `${result.passed ? 'PASS' : 'FAIL'} ${name}${result.error ? `: ${result.error}` : ''}`)); }
await test('Extension examples mount without requesting hardware', () => { for (const entry of EXTENSIONS) { const demo = extensionDemo(entry); fixture.append(demo.node); assert(demo.node.isConnected, entry.id); demo.dispose(); demo.node.remove(); } });
await test('Ink pad preserves pen pressure, stable coordinates, undo/redo and independent copies', () => { const pad = element('base-ink-pad'); fixture.append(pad); pad.value = ink; const value = pad.value; value.strokes[0].points[0].x = 500; assert(pad.value.strokes[0].points[0].x === 20, 'Mutable source leaked'); pad.undo(); assert(pad.value.strokes.length === 0, 'Undo failed'); pad.redo(); assert(pad.value.strokes[0].points[1].p === .9, 'Pressure lost'); assert(pad.shadowRoot.querySelector('canvas'), 'No capture surface'); });
await test('IndexedDB atomically retains original blobs, drafts and immutable revisions', async () => {
  const name = `base-note-test-${crypto.randomUUID()}`, repository = new NotebookRepository({ name });
  try { const notebook = new Notebook(createNotebook({ id: 'book' })), assets = new Map([['photo', new Blob(['original bytes'], { type: 'image/jpeg' })]]); const id = notebook.capture('image', { assetId: 'photo', mime: 'image/jpeg' }); notebook.revise(id, 'Annotation'); notebook.draft({ ink, text: 'Type draft' }); const revision = await repository.save(notebook.snapshot, assets); const restored = await repository.load('book'); assert(revision === 1 && restored.revision === 1, 'Storage version wrong'); assert(await restored.assets.get('photo').text() === 'original bytes', 'Original changed'); assert(restored.book.entries[0].revisions[0].text === 'Annotation' && restored.book.draft.ink.strokes.length === 1, 'History/draft lost'); } finally { await repository.dispose(); indexedDB.deleteDatabase(name); }
});
await test('Stale saves and missing attachments cannot overwrite a stored notebook', async () => {
  const name = `base-note-test-${crypto.randomUUID()}`, repository = new NotebookRepository({ name }), notebook = new Notebook(createNotebook({ id: 'book', title: 'Original stored title' }));
  try { await repository.save(notebook.snapshot, new Map()); notebook.title('Stale edit'); let conflict = false; try { await repository.save(notebook.snapshot, new Map(), { expectedRevision: 0 }); } catch (error) { conflict = error.name === 'ConflictError'; } assert(conflict, 'Conflict silently overwrote'); assert((await repository.load('book')).book.title === 'Original stored title', 'Stored data changed'); notebook.capture('audio', { assetId: 'missing' }); let failed = false; try { await repository.save(notebook.snapshot, new Map(), { expectedRevision: 1 }); } catch { failed = true; } assert(failed, 'Missing original was saved'); } finally { await repository.dispose(); indexedDB.deleteDatabase(name); }
});
await test('Caller mutation during save cannot bypass notebook revision checks', async () => {
  const name = `base-note-test-${crypto.randomUUID()}`, repository = new NotebookRepository({ name });
  try {
    const notebook = new Notebook(createNotebook({ id: 'book', title: 'Keep stored title' }));
    await repository.save(notebook.snapshot, new Map());
    const proposal = structuredClone(notebook.snapshot); proposal.title = 'Must not overwrite';
    const pending = repository.save(proposal, new Map(), { expectedRevision: 0 });
    proposal.id = 'different-book';
    let conflict = false;
    try { await pending; } catch (error) { conflict = error.name === 'ConflictError'; }
    assert(conflict, 'Mutable caller ID bypassed the revision check');
    assert((await repository.load('book')).book.title === 'Keep stored title', 'Stored notebook was overwritten');
  } finally { await repository.dispose(); indexedDB.deleteDatabase(name); }
});
await test('Real MediaRecorder retains final synthetic audio and releases all tracks', async () => {
  const context = new AudioContext(), destination = context.createMediaStreamDestination(), oscillator = context.createOscillator(); oscillator.connect(destination); oscillator.start(); await context.resume();
  const media = new MediaCapture({ mediaDevices: { getUserMedia: async () => destination.stream } });
  try { await media.record(''); await wait(1400); const blob = await media.stopRecording(); assert(blob.size > 0, 'Final audio missing'); assert(destination.stream.getTracks().every(track => track.readyState === 'ended'), 'Track left live'); const wav = await audioWAV(blob), bytes = new Uint8Array(await wav.arrayBuffer()); assert(String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && bytes.length > 44, 'PCM derivative invalid'); } finally { media.dispose(); oscillator.stop(); await context.close(); }
});
await test('Portable widget creates originals and revisions with safe text rendering', async () => {
  const notebook = new Notebook(), widget = createNoteWidget({ notebook, capabilities }); fixture.append(widget);
  try { const input = widget.querySelector('[aria-label="Type a note"]'); input.value = '<script>original</script>'; input.dispatchEvent(new Event('input')); find(widget, 'Keep typed original').click(); await until(() => notebook.snapshot.entries.length === 1); const editor = widget.querySelector('[aria-label="Modified text revision"]'); editor.value = 'Modified'; editor.dispatchEvent(new Event('input')); find(widget, 'Save new revision').click(); assert(notebook.snapshot.entries[0].source.text === '<script>original</script>', 'Original overwritten'); assert(notebook.snapshot.entries[0].revisions[0].text === 'Modified', 'Revision missing'); assert(!widget.querySelector('script'), 'Text evaluated as markup'); find(widget, 'Keep output snapshot').click(); assert(notebook.snapshot.outputs[0].text === 'Modified', 'Output not retained'); } finally { await widget.dispose(); }
});
await test('Recognition adds a derived revision, keeps original ink, and reports failures without replacing it', async () => {
  const notebook = new Notebook(), id = notebook.capture('ink', { ink }); let fail = false;
  const widget = createNoteWidget({ notebook, capabilities, recognize: async () => { if (fail) throw new Error('Fixture recognizer unavailable'); return { text: 'Typed handwriting', provider: 'Deterministic fixture' }; } }); fixture.append(widget);
  try { widget.querySelector('.note-source-list button').click(); find(widget, 'Recognize handwriting').click(); await until(() => notebook.snapshot.entries[0].revisions.length === 1); assert(notebook.snapshot.entries[0].source.ink.strokes[0].points[1].p === .9, 'Ink original lost'); fail = true; await until(() => !find(widget, 'Recognize handwriting').disabled); find(widget, 'Recognize handwriting').click(); await until(() => widget.querySelector('.note-feedback').textContent.includes('unavailable')); assert(notebook.snapshot.entries[0].revisions.length === 1, 'Failure invented a revision'); assert(notebook.snapshot.entries[0].id === id, 'Source identity changed'); } finally { await widget.dispose(); }
});
await test('Online selection alone cannot send originals; one conversion consumes opt-in', async () => {
  const notebook = new Notebook(), id = notebook.capture('ink', { ink }); notebook.configure({ recognition: 'online', onlineEndpoint: 'https://fixture.example/recognize' }); let calls = 0;
  const widget = createNoteWidget({ notebook, capabilities, recognize: async () => { calls++; return { text: 'Opted-in result', provider: 'Fixture' }; } }); fixture.append(widget);
  try { widget.querySelector('.note-source-list button').click(); find(widget, 'Recognize handwriting').click(); await wait(30); assert(calls === 0, 'Sent before opt-in'); const consent = widget.querySelector('[aria-label="Allow sending this original to the selected online recognizer"]'); consent.checked = true; find(widget, 'Recognize handwriting').click(); await until(() => notebook.snapshot.entries[0].revisions.length === 1); assert(calls === 1 && !consent.checked, 'Consent not consumed'); assert(notebook.snapshot.entries[0].id === id, 'Original changed'); } finally { await widget.dispose(); }
});
await test('Panel minimize, restore and docking preserve the exact note widget and draft', async () => {
  const notebook = new Notebook(), widget = createNoteWidget({ notebook, capabilities }), owner = element('div', { style: { position: 'relative', width: '900px', height: '500px' }, 'data-reduced-motion': 'true' }), panel = element('base-panel', { title: 'Portable notes' }, widget); owner.append(panel); fixture.append(owner);
  try { const input = widget.querySelector('[aria-label="Type a note"]'); input.value = 'Same draft'; input.dispatchEvent(new Event('input')); panel.minimize(); panel.restore(); panel.dock('right'); panel.close(); panel.toggle(); panel.dock('floating'); assert(panel.querySelector('[data-note-widget]') === widget && widget.querySelector('[aria-label="Type a note"]') === input && notebook.snapshot.draft.text === 'Same draft', 'Widget or draft was remounted'); } finally { await widget.dispose(); }
});
await test('Full backup round-trip retains originals and manually edited drafts', async () => { const notebook = new Notebook(), id = notebook.capture('text', { text: 'Original' }); notebook.draftRevision(id, 'Editing draft'); notebook.revise(id, 'Recognized', { origin: 'speech', provider: 'Fixture' }); const copy = readNotebookBackup(await notebookBackup(notebook.snapshot, new Map())); assert(copy.book.entries[0].source.text === 'Original' && copy.book.entries[0].revisions[0].text === 'Recognized' && copy.book.draft.revisions[id].text === 'Editing draft', 'Backup lost original/revision/draft'); });
await test('Stopping a widget waits for audio finalization and in-flight file decoding', async () => {
  class Recorder extends EventTarget { static isTypeSupported() { return true; } state = 'inactive'; mimeType = 'audio/webm'; start() { this.state = 'recording'; } stop() { this.state = 'inactive'; setTimeout(() => { const event = new Event('dataavailable'); event.data = new Blob(['final original']); this.dispatchEvent(event); this.dispatchEvent(new Event('stop')); }, 80); } }
  const notebook = new Notebook(), media = new MediaCapture({ mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) }, Recorder }), widget = createNoteWidget({ notebook, media, capabilities }); fixture.append(widget);
  try { find(widget, 'Record voice').click(); await until(() => widget.querySelector('[data-ui=capture-status]').dataset.state === 'recording'); find(widget, 'Stop, keep audio only').click(); await widget.stopInputs(); assert(notebook.snapshot.entries.some(entry => entry.kind === 'audio'), 'Final audio arrived after handoff'); const file = new File(['file original'], 'delayed.txt', { type: 'text/plain' }); file.text = async () => { await wait(80); return 'Decoded file'; }; const read = widget.importFile(file); await widget.stopInputs(); await read; assert(notebook.snapshot.entries.some(entry => entry.kind === 'file' && entry.revisions[0]?.text === 'Decoded file'), 'File revision arrived after handoff'); } finally { await widget.dispose(); }
});
await test('Boxes open in the same view, edit the parent source and open originals without switching revisions', () => {
  const notebook = new Notebook(), id = notebook.capture('text', { text: 'alpha beta gamma' }), view = createNoteView({ notebook, entryId: id }); fixture.append(view);
  try {
    const editor = view.querySelector('textarea'); editor.setSelectionRange(6, 10); find(view, 'Box selected text').click();
    assert(notebook.snapshot.structure.regions.length === 1, 'Box missing'); const region = notebook.snapshot.structure.regions[0]; view.querySelector(`[data-region-open="${region.id}"]`).click();
    assert(view.querySelector('textarea') === editor && editor.value === 'beta', 'Zoom remounted editor or selected wrong text');
    editor.value = 'BETA'; editor.dispatchEvent(new Event('input')); find(view, 'Apply text').click(); assert(entryText(notebook.snapshot.entries[0]) === 'alpha BETA gamma', 'Child did not edit parent');
    const revision = notebook.snapshot.entries[0].activeRevisionId; view.querySelector('[aria-label="Open original"]').click();
    assert(view.querySelector('[role=dialog]').matches(':popover-open') && view.querySelector('[role=dialog] pre').textContent === 'alpha beta gamma', 'Wrong original');
    assert(notebook.snapshot.entries[0].activeRevisionId === revision, 'Opening original switched revision'); find(view, 'Close original').click();
    find(view, 'Back').click(); assert(editor.value === 'alpha BETA gamma', 'Parent did not show new content');
  } finally { view.dispose(); }
});
await test('Saved boxes stay pinned and stale drafts remain visible without overwriting a later edit', () => {
  const notebook = new Notebook(), id = notebook.capture('text', { text: 'Original words' }), region = notebook.box(id, { kind: 'text', start: 0, end: 8, revisionId: null });
  const view = createNoteView({ notebook, entryId: id }); fixture.append(view);
  try {
    const editor = view.querySelector('textarea'); editor.value = 'Unsaved correction'; editor.dispatchEvent(new Event('input')); notebook.revise(id, 'New text');
    assert(editor.value === 'Unsaved correction', 'External update discarded draft'); find(view, 'Apply text').click(); assert(entryText(notebook.snapshot.entries[0]) === 'New text', 'Stale editor overwrote source');
    assert(view.querySelector('output').textContent.includes('source changed'), 'Missing stale feedback'); find(view, 'Discard draft').click(); view.openRegion(region);
    assert(editor.readOnly && editor.value === 'Original', 'Saved box changed to new text');
  } finally { view.dispose(); }
});
await test('Cut controls create independent note panels while sheets keep shared editable identities', () => {
  const notebook = new Notebook(), a = notebook.capture('text', { text: 'left middle right' }), b = notebook.capture('text', { text: 'Other note' }), board = createNoteBoard({ notebook }); fixture.append(board);
  try {
    const originalView = board.querySelector('[data-note-view]'), editor = originalView.querySelector('textarea'); editor.setSelectionRange(5, 12); find(originalView, 'Cut selected text').click();
    assert(notebook.snapshot.entries.length === 3 && entryText(notebook.snapshot.entries[0]) === 'left right', 'Cut did not move selected content');
    assert(board.querySelectorAll('base-panel').length === 3 && notebook.snapshot.structure.links.length === 0, 'Cut made a link or lost destination');
    const sheet = notebook.combineNotes('Combined', [a, b]); assert(board.querySelectorAll('base-panel').length === 4, 'No sheet panel');
    const sheetPanel = [...board.querySelectorAll('base-panel')].find(panel => panel.dataset.noteId === sheet), sharedEditor = sheetPanel.querySelector('textarea');
    sharedEditor.value = 'Shared correction'; sharedEditor.dispatchEvent(new Event('input')); find(sheetPanel, 'Apply text').click();
    assert(editor.value === 'Shared correction' && notebook.snapshot.entries.length === 3, 'Sheet cloned note content');
    find(sheetPanel, 'Separate sheet').click(); assert(board.querySelectorAll('base-panel').length === 3 && board.querySelector('[data-note-view]') === originalView, 'Separating sheet destroyed original notes');
  } finally { board.dispose(); }
});
await test('Coordinate selection zooms ink and moves complete touching strokes', () => {
  const notebook = new Notebook(), id = notebook.capture('ink', { ink }), view = createNoteView({ notebook, entryId: id }); fixture.append(view);
  try {
    for (const [key, value] of [['x', 0], ['y', 0], ['w', 10], ['h', 50]]) view.querySelector(`[aria-label="Area ${key} percent"]`).value = value;
    find(view, 'Select area').click(); find(view, 'Box selected area').click(); const region = notebook.snapshot.structure.regions[0]; view.querySelector(`[data-region-open="${region.id}"]`).click();
    assert(view.querySelector('.note-view-media svg').getAttribute('viewBox') === '0 0 100 180', 'Region did not zoom source coordinates');
    find(view, 'Back').click(); find(view, 'Select area').click(); find(view, 'Cut selected area').click();
    assert(notebook.snapshot.entries[1].strokeIndices[0] === 0, 'Touching stroke missing from separate note');
    assert(!view.querySelector('.note-view-media svg line'), 'Moved stroke remains in parent');
  } finally { view.dispose(); }
});
await test('Image crops hide current areas while originals and binary backups stay intact', async () => {
  const canvas = document.createElement('canvas'); canvas.width = 80; canvas.height = 40; canvas.getContext('2d').fillRect(0, 0, 80, 40);
  const blob = await new Promise(resolve => canvas.toBlob(resolve)), assets = new Map([['image', blob]]), notebook = new Notebook(), id = notebook.capture('image', { assetId: 'image', mime: 'image/png' });
  const view = createNoteView({ notebook, entryId: id, assets }); fixture.append(view);
  try {
    find(view, 'Select area').click(); find(view, 'Cut selected area').click(); assert(view.querySelector('.note-view-media mask rect[fill="black"]'), 'Cut area remains visible');
    view.querySelector('[aria-label="Open original"]').click(); assert(view.querySelector('[role=dialog] img') && !view.querySelector('[role=dialog] mask'), 'Original was cropped'); find(view, 'Close original').click();
    const copy = readNotebookBackup(await notebookBackup(notebook.snapshot, assets)); assert(copy.assets.get('image').size === blob.size && copy.book.entries[1].crop.w === .5, 'Crop or original lost');
  } finally { view.dispose(); }
});
await test('Notebook storage retains trees, sheets, links and atomic cut lineage together', async () => {
  const name = `base-note-structure-test-${crypto.randomUUID()}`, repository = new NotebookRepository({ name }), notebook = new Notebook(), a = notebook.capture('text', { text: 'alpha beta' }), b = notebook.capture('text', { text: 'second note' });
  try {
    notebook.box(a, { kind: 'text', start: 0, end: 5, revisionId: null }); notebook.connectNotes(a, b); notebook.combineNotes('Sheet', [a, b]); notebook.cut(a, { kind: 'text', start: 6, end: 10, revisionId: null });
    await repository.save(notebook.snapshot, new Map()); const restored = await repository.load(notebook.snapshot.id);
    assert(JSON.stringify(restored.book.structure) === JSON.stringify(notebook.snapshot.structure), 'Relationships lost on reload'); assert(entryText(restored.book.entries[0]) === 'alpha ' && restored.book.entries.length === 3, 'Only half of cut saved');
  } finally { await repository.dispose(); indexedDB.deleteDatabase(name); }
});
await test('View editing drafts restore through backup/remount and disposal closes original inspection', async () => {
  const notebook = new Notebook(), id = notebook.capture('text', { text: 'Original text' }), view = createNoteView({ notebook, entryId: id }); fixture.append(view);
  const editor = view.querySelector('textarea'); editor.value = 'Unfinished view draft'; editor.dispatchEvent(new Event('input')); view.dispose(); view.remove();
  const restored = new Notebook(readNotebookBackup(await notebookBackup(notebook.snapshot, new Map())).book), replacement = createNoteView({ notebook: restored, entryId: id }); fixture.append(replacement);
  try {
    assert(replacement.querySelector('textarea').value === 'Unfinished view draft', 'Draft lost on remount'); find(replacement, 'Apply text').click();
    assert(entryText(restored.snapshot.entries[0]) === 'Unfinished view draft' && !Object.keys(restored.snapshot.draft.views).length, 'Apply did not commit/clear retained draft');
    replacement.querySelector('[aria-label="Open original"]').click(); assert(replacement.querySelector('[role=dialog]').matches(':popover-open'), 'Original did not open'); replacement.dispose(); assert(!replacement.querySelector('[role=dialog]').matches(':popover-open'), 'Disposed original remained open');
  } finally { replacement.dispose(); }
});
if (new URLSearchParams(location.search).has('note-pointer')) await test('Native pointer creates an ink box, Ctrl-cuts a stroke and draws a logical connection', async () => {
  const notebook = new Notebook(), a = notebook.capture('ink', { ink }), b = notebook.capture('text', { text: 'Destination' }), board = createNoteBoard({ notebook }); fixture.append(board);
  window.notePointerSetup = () => { board.scrollIntoView({ block: 'start' }); const view = board.querySelector('[data-note-view]'); view.querySelector('.note-view-media').scrollIntoView({ block: 'center' }); };
  window.notePointerArea = () => { const rect = board.querySelector('.note-view-media').getBoundingClientRect(); return { x: rect.left + rect.width * .005, y: rect.top + rect.height * .005, endX: rect.left + rect.width * .12, endY: rect.top + rect.height * .5 }; };
  window.notePointerBox = () => { find(board.querySelector('[data-note-view]'), 'Box selected area').click(); return notebook.snapshot.structure.regions.length; };
  window.notePointerConnection = () => { const panels = [...board.querySelectorAll('base-panel')]; panels[0].scrollIntoView({ block: 'start' }); const source = panels[0].querySelector('button').getBoundingClientRect(), destination = panels[1].getBoundingClientRect(); return { x: source.left + source.width / 2, y: source.top + source.height / 2, endX: destination.left + destination.width / 2, endY: destination.top + 50 }; };
  window.notePointerDestination = () => { const panel = [...board.querySelectorAll('base-panel')][1]; panel.scrollIntoView({ block: 'center' }); const rect = panel.getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + 50 }; };
  window.notePointerState = () => ({ regions: notebook.snapshot.structure.regions.length, cuts: notebook.snapshot.structure.cuts.length, links: notebook.snapshot.structure.links.length, entries: notebook.snapshot.entries.length });
  document.documentElement.dataset.notePointerReady = 'true';
  try { await until(() => document.documentElement.dataset.notePointerDone); assert(document.documentElement.dataset.notePointerDone === 'pass', document.documentElement.dataset.notePointerError || 'Native pointer failed'); assert(notebook.snapshot.structure.regions.length === 1 && notebook.snapshot.structure.cuts.length === 1 && notebook.snapshot.structure.links.length === 1, 'Native gestures did not update sources'); }
  finally { board.dispose(); for (const key of ['notePointerSetup', 'notePointerArea', 'notePointerBox', 'notePointerConnection', 'notePointerState', 'notePointerDestination']) delete window[key]; }
});
const failures = results.filter(result => !result.passed); document.querySelector('#notes-test-summary').value = `${results.length - failures.length} / ${results.length} passed`; document.documentElement.dataset.notesTestsComplete = 'true'; document.documentElement.dataset.notesTestsFailed = String(failures.length); document.title = `${failures.length ? 'FAIL' : 'PASS'} ${results.length - failures.length}/${results.length} / Notes contracts`;
