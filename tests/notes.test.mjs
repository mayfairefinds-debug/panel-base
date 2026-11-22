import { recognitionCapabilities } from '../dist/platform/recognition.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Notebook, createNotebook, validateNotebook, noteOutput } from '../dist/core/notes.js';
import { normalizeInk } from '../dist/core/ink.js';
import { MediaCapture } from '../dist/platform/peripherals.js';
import { notebookBackup, readNotebookBackup } from '../dist/platform/notebooks.js';
import { recognizeInput } from '../dist/platform/recognition.js';
import { validateRecognition, windowsRecognize } from '../server/recognition.mjs';
import { recognitionRoute } from '../server/recognition.mjs';
import { createServer } from 'node:http';
import { EXTENSIONS } from '../dist/extensions.js';
const ink = { width: 1000, height: 360, strokes: [{ pointer: 'pen', points: [{ x: 10, y: 10, p: .5, t: 0 }, { x: 10, y: 100, p: 1, t: 12 }] }] };
function notebook() { let id = 0; return new Notebook(createNotebook({ id: 'book', now: '2026-11-10T00:00:00Z' }), { id: () => `id-${++id}`, now: () => '2026-11-10T00:00:01Z' }); }
test('originals remain immutable across manual, recognized and selected revisions', () => {
  const book = notebook(), id = book.capture('text', { text: '  My original\nwith spaces  ' });
  const first = book.snapshot.entries[0]; assert.ok(Object.isFrozen(first.source)); assert.throws(() => first.source.text = 'mutate');
  const revision = book.revise(id, 'Cleaned text', { origin: 'manual' }); book.revise(id, 'Another revision'); book.activate(id, revision);
  assert.equal(first.source.text, '  My original\nwith spaces  '); assert.equal(book.snapshot.entries[0].revisions.length, 2); assert.equal(noteOutput(book.snapshot), 'Cleaned text');
  book.activate(id, null); assert.equal(noteOutput(book.snapshot), first.source.text); assert.throws(() => book.update({ entries: [] })); assert.throws(() => book.activate(id, 'missing'));
});
test('draft capture is atomic; ink pressure/time is retained and normalized defensively', () => {
  const book = notebook(), source = structuredClone(ink); book.draft({ text: 'draft', ink: source }); const id = book.capture('ink', { ink: source }); source.strokes[0].points[0].x = 999;
  assert.equal(book.snapshot.entries[0].source.ink.strokes[0].points[0].x, 10); assert.equal(book.snapshot.draft.ink.strokes.length, 0); assert.equal(book.snapshot.draft.text, 'draft');
  book.revise(id, 'handwriting text', { origin: 'handwriting', provider: 'Fixture' }); assert.equal(book.snapshot.entries[0].source.ink.strokes[0].points[1].p, 1);
  assert.throws(() => normalizeInk({ ...ink, width: 1e9 })); assert.throws(() => normalizeInk({ ...ink, strokes: [{ points: [{ x: NaN, y: 1, p: 1, t: 0 }] }] }));
});
test('output layout/template is text-only and saved output snapshots retain lineage', () => {
  const book = notebook(), id = book.capture('text', { text: ' Raw original ' }); book.revise(id, ' revised ');
  book.configure({ trimWhitespace: true, layout: 'checklist', template: '# {{title}}\n{{body}}\nCount {{count}}', includeOriginals: true });
  const output = noteOutput(book.snapshot); assert.match(output, /- \[ \] revised/); assert.match(output, /Raw original/); book.keepOutput();
  book.configure({ template: '{{body}}', layout: 'paragraphs' }); book.revise(id, 'Later edit');
  assert.equal(book.snapshot.outputs[0].text, output); assert.equal(book.snapshot.outputs[0].sources[0].entryId, id); assert.equal(book.snapshot.entries[0].revisions.length, 2);
  book.archive(id); assert.equal(noteOutput(book.snapshot), ''); assert.equal(book.snapshot.entries.length, 1); assert.throws(() => book.configure({ format: 'html-executable' }));
});
test('full backups preserve binary originals, revisions, drafts and output snapshots', async () => {
  const book = notebook(), assets = new Map([['audio', new Blob([new Uint8Array([0, 1, 255, 17])], { type: 'audio/webm' })]]);
  const id = book.capture('audio', { assetId: 'audio', mime: 'audio/webm', name: 'Recording' }); book.revise(id, 'Transcript'); book.keepOutput(); book.draft({ text: 'Unsaved capture draft' });
  const text = await notebookBackup(book.snapshot, assets), copy = readNotebookBackup(text);
  assert.deepEqual([...new Uint8Array(await copy.assets.get('audio').arrayBuffer())], [0, 1, 255, 17]); assert.equal(copy.book.entries[0].revisions[0].text, 'Transcript'); assert.equal(copy.book.outputs.length, 1); assert.equal(copy.book.draft.text, 'Unsaved capture draft');
  const invalid = JSON.parse(text); invalid.attachments = []; assert.throws(() => readNotebookBackup(JSON.stringify(invalid)), /missing/);
  const bad = structuredClone(book.snapshot); bad.entries[0].activeRevisionId = 'no'; assert.throws(() => validateNotebook(bad));
  const original = notebook(), entry = original.capture('text', { text: 'Root' }); original.draftRevision(entry, 'Draft'); original.revise(entry, 'Generated', { origin: 'speech' }); original.draftRevision(entry, 'Still from original'); assert.equal(original.snapshot.draft.revisions[entry].parentId, null); assert.throws(() => original.revise(entry, 'Orphan', { parentId: 'unknown' }));
});
test('late media permission is cancelled and every track is stopped', async () => {
  let resolve, stops = 0; const stream = { getTracks: () => [{ stop: () => stops++ }] };
  const media = new MediaCapture({ mediaDevices: { getUserMedia: () => new Promise(done => resolve = done) }, Recorder: null });
  const pending = media.open('video'); media.cancel(); resolve(stream); await assert.rejects(pending, { name: 'AbortError' }); assert.equal(stops, 1); assert.equal(media.stream, undefined);
});
test('recording waits for final data before resolving and releases the microphone', async () => {
  let stops = 0;
  class Recorder extends EventTarget { static isTypeSupported() { return true; } state = 'inactive'; mimeType = 'audio/webm'; start() { this.state = 'recording'; } stop() { this.state = 'inactive'; queueMicrotask(() => { const event = new Event('dataavailable'); event.data = new Blob(['last chunk']); this.dispatchEvent(event); this.dispatchEvent(new Event('stop')); }); } }
  const media = new MediaCapture({ mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => stops++ }] }) }, Recorder });
  await media.record(''); const original = await media.stopRecording(); assert.equal(await original.text(), 'last chunk'); assert.equal(stops, 1); assert.equal(media.stream, undefined); media.dispose();
});
test('online recognition cannot send without opt-in and validates its endpoint', async () => {
  let calls = 0; const savedFetch = globalThis.fetch; globalThis.fetch = async () => { calls++; return { ok: true, json: async () => ({ text: 'Recognized', provider: 'Fixture' }) }; };
  try { const request = { kind: 'ink', source: { ink }, mode: 'online', endpoint: 'https://recognize.example/api' }; await assert.rejects(recognizeInput(request), /opt-in/); assert.equal(calls, 0); await assert.rejects(recognizeInput({ ...request, consent: true, endpoint: 'http://unsafe.example' }), /HTTPS/); assert.equal(calls, 0); assert.equal((await recognizeInput({ ...request, consent: true })).text, 'Recognized'); assert.equal(calls, 1); } finally { globalThis.fetch = savedFetch; }
});
test('native recognition input is bounded data, never a command or path', () => {
  assert.equal(validateRecognition({ kind: 'ink', ink, language: 'en-US' }).ink.strokes.length, 1);
  assert.throws(() => validateRecognition({ kind: 'execute', command: 'anything' })); assert.throws(() => validateRecognition({ kind: 'ink', ink, language: 'en-US; command' })); assert.throws(() => validateRecognition({ kind: 'audio', base64: Buffer.from('not WAV').toString('base64') }));
  assert.ok(['ink-pad', 'device-picker', 'capture-status'].every(id => EXTENSIONS.some(entry => entry.id === id && entry.kind === 'Atom')));
});
test('loopback recognition rejects cross-site, non-JSON and malformed requests before native work', async () => {
  let port; const server = createServer((request, response) => recognitionRoute(request, response, port)); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); port = server.address().port;
  const url = `http://127.0.0.1:${port}`, request = (origin, type, body) => fetch(url, { method: 'POST', headers: { Origin: origin, 'Content-Type': type }, body });
  try { assert.equal((await request('https://other.example', 'application/json', '{}')).status, 403); assert.equal((await request(url, 'text/plain', '{}')).status, 403); assert.equal((await request(url, 'application/json', '{bad')).status, 400); assert.equal((await request(url, 'application/json', JSON.stringify({ kind: 'ink', ink, language: 'en-US; execute' }))).status, 400); } finally { await new Promise(resolve => server.close(resolve)); }
});
test('installed local Windows handwriting recognizes an original synthetic H', { skip: process.platform !== 'win32' }, async context => {
  const capabilities = await windowsRecognize({ kind: 'capabilities' }); if (!capabilities.ink) { context.skip('No installed handwriting recognizer'); return; }
  const strokes = [[[10, 20], [10, 100]], [[70, 20], [70, 100]], [[10, 60], [70, 60]]].map(points => ({ pointer: 'pen', points: points.map(([x, y], t) => ({ x, y, p: .5, t: t * 10 })) }));
  const result = await windowsRecognize({ kind: 'ink', language: 'en-US', ink: { width: 1000, height: 360, strokes } }); assert.equal(result.text.toUpperCase(), 'H'); assert.match(result.provider, /on device/);
});

test('mount-time capability discovery never constructs or probes a native speech engine', async () => {
  let probes = 0;
  class Speech {
    constructor() { throw new Error('Speech must not initialize on mount'); }
    static async available() { probes++; throw new Error('Speech must not probe on mount'); }
  }
  const capabilities = await recognitionCapabilities({ Recognition: Speech, fetcher: async () => Response.json({ ink: false, audio: false, engine: 'Fixture local bridge' }) });
  assert.equal(probes, 0); assert.equal(capabilities.browserAudio, false);
  assert.equal(capabilities.browserAudioUnchecked, true); assert.equal(capabilities.audio, false);
});
