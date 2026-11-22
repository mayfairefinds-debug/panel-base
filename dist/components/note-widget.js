import { Notebook, noteOutput, entryText } from '../core/notes.js';
import { element, text } from '../atoms/ui.js';
import { tabs, stack } from '../atoms/layout.js';
import { button, input, field, select, toggle, fileDropZone } from '../atoms/inputs.js';
import { banner } from '../atoms/overlays.js';
import { devicePicker, captureStatus } from '../atoms/peripherals.js';
import { inkSVG } from '../atoms/ink.js';
import { MediaCapture, mediaError, cameraFrame } from '../platform/peripherals.js';
import { recognizeInput, recognitionCapabilities } from '../platform/recognition.js';
import { download } from '../platform/export.js';

const widgetStyleURL = new URL('./note-widget.css', import.meta.url).href;
const filename = title => (title || 'note').replace(/[^a-z0-9 _-]/gi, '-').slice(0, 90);
function originalFilename(source) {
  const name = String(source.name || 'original').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/^\.+/, '').trim().slice(0, 160) || 'original';
  const extension = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/wav': 'wav' })[(source.mime || '').split(';')[0]];
  return extension && !/\.[a-z0-9]{2,6}$/i.test(name) ? `${name}.${extension}` : name;
}
/** Portable note application. A panel and a repository are optional owners. */
export function createNoteWidget({ notebook = new Notebook(), assets = new Map(), media = new MediaCapture(), recognize = recognizeInput, capabilities = recognitionCapabilities, inputMethods = ['type', 'ink', 'audio', 'camera', 'files'] } = {}) {
  if (!Array.isArray(inputMethods) || !inputMethods.length || inputMethods.some(method => !['type', 'ink', 'audio', 'camera', 'files'].includes(method))) throw new TypeError('Select supported note input methods');
  const root = element('section', { 'data-note-widget': '', 'aria-label': 'Versatile notes' });
  root.append(element('link', { rel: 'stylesheet', href: widgetStyleURL }));
  const abort = new AbortController(), feedback = element('div', { className: 'note-feedback', role: 'status' }), status = captureStatus();
  const typing = input({ type: 'textarea', 'aria-label': 'Type a note', placeholder: 'A thought, a task, a whole page…', value: notebook.snapshot.draft.text });
  const ink = element('base-ink-pad'); ink.value = notebook.snapshot.draft.ink;
  const output = element('pre', { className: 'note-preview', tabindex: 0, 'aria-label': 'Configured note output' });
  const sources = element('div', { className: 'note-source-list', role: 'group', 'aria-label': 'Original captures' }), inspector = element('div', { className: 'note-original' });
  const video = element('video', { className: 'note-camera', autoplay: true, muted: true, playsInline: true, 'aria-label': 'Camera preview', hidden: true });
  const audioClock = element('output', {}, 'Not recording'), engine = element('div', { className: 'note-device-readout' }, 'Local recognition: checking…');
  const search = input({ type: 'search', placeholder: 'Find captures', 'aria-label': 'Find captures' });
  let state = 'idle', selectedId, clock, started, recognitionAbort, recording = false, disposed = false, lastEntries, lastOutputs, objectURLs = [], microphone = '', camera = '', savedRevisionDraft = '', currentRevisionEntry, audioStop;
  const pendingCaptures = new Set();
  function retainTask(task) { pendingCaptures.add(task); task.then(() => pendingCaptures.delete(task), () => pendingCaptures.delete(task)); return task; }
  const show = (message, tone = 'info') => feedback.replaceChildren(banner(message, { tone }));
  const cancelConversion = button('Cancel conversion', { hidden: true, onClick: () => recognitionAbort?.abort() });
  const stateChanged = value => { state = value; status.update({ state }); record.disabled = state !== 'idle'; stop.disabled = !recording; openCamera.disabled = state !== 'idle'; shutter.disabled = state !== 'preview'; closeCamera.disabled = state !== 'preview'; cancelConversion.hidden = state !== 'processing'; root.querySelectorAll('[data-note-convert]').forEach(control => control.disabled = state !== 'idle'); root.dispatchEvent(new CustomEvent('note-capture-state', { bubbles: true, detail: { state } })); };
  const action = fn => async () => { if (disposed || root.inert) return; try { await fn(); } catch (error) { if (error.name !== 'AbortError') show(mediaError(error), 'danger'); } };
  const captureAsset = (kind, blob, name = '') => {
    if (!(blob instanceof Blob) || !blob.size) throw new Error('There is no original data to keep');
    if (blob.size > 32e6) throw new Error('Use attachments smaller than 32 MB in this lightweight notebook');
    if ([...assets.values()].reduce((sum, value) => sum + value.size, 0) + blob.size > 64e6) throw new Error('This lightweight notebook supports up to 64 MB of original attachments; start another notebook');
    const assetId = crypto.randomUUID(); assets.set(assetId, blob);
    try { const id = notebook.capture(kind, { assetId, mime: blob.type, name: name || `${kind} capture` }); selectedId = id; renderSources(); return id; } catch (error) { assets.delete(assetId); throw error; }
  };
  async function readFile(file) {
    if (disposed) throw new DOMException('Widget disposed', 'AbortError');
    const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('audio/') ? 'audio' : 'file';
    const id = captureAsset(kind, file, file.name);
    if (file.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(file.name)) { const content = await file.text(); if (!disposed) notebook.revise(id, content, { origin: 'import', provider: 'Text file decode' }); }
    show('Original file retained. Add a transcript or annotation when needed.');
  }
  const importFile = file => retainTask(readFile(file));
  const updateDevices = async () => { try { const devices = await media.devices(); if (!disposed) { micPicker.update(devices); cameraPicker.update(devices); } } catch (error) { show(mediaError(error), 'warning'); } };
  const micPicker = devicePicker({ kind: 'audioinput', onChange: value => microphone = value, onRefresh: updateDevices });
  const cameraPicker = devicePicker({ kind: 'videoinput', onChange: value => camera = value, onRefresh: updateDevices });
  async function convert(id) {
    const entry = notebook.snapshot.entries.find(item => item.id === id); if (!entry || !['audio', 'ink', 'image'].includes(entry.kind)) throw new Error('Select an audio, ink or image original');
    if (recognitionAbort) throw new Error('Wait for the current conversion, or cancel it');
    const settings = notebook.snapshot.settings;
    if (settings.recognition === 'online' && !onlineConsent.checked) throw new Error('Review the endpoint and opt in before sending this original');
    recognitionAbort = new AbortController(); stateChanged('processing');
    try {
      const result = await recognize({ kind: entry.kind, source: entry.source, blob: assets.get(entry.source.assetId), language: settings.language, mode: settings.recognition, endpoint: settings.onlineEndpoint, consent: onlineConsent.checked, signal: recognitionAbort.signal });
      if (disposed || recognitionAbort.signal.aborted) return;
      currentRevisionEntry = undefined; notebook.revise(id, result.text, { origin: ({ audio: 'speech', ink: 'handwriting', image: 'ocr' })[entry.kind], provider: result.provider }); selectedId = id; renderSources(); show('New text revision saved. The original is unchanged.', 'success');
    } finally { recognitionAbort = undefined; onlineConsent.checked = false; if (!disposed) stateChanged('idle'); }
  }
  function stopAudio(transcribe = false) {
    if (audioStop) return audioStop;
    if (!recording) return Promise.resolve(); recording = false; clearInterval(clock); stop.disabled = true;
    audioStop = (async () => {
      try { const blob = await media.stopRecording(); const id = captureAsset('audio', blob, `Voice ${new Date().toLocaleTimeString()}`); audioClock.value = 'Original audio retained'; stateChanged('idle'); if (transcribe && !disposed) await convert(id); } finally { if (!disposed && state !== 'processing') stateChanged('idle'); }
    })().finally(() => { audioStop = undefined; });
    return audioStop;
  }
  function stopCamera() { if (state === 'preview') { media.cancel(); video.srcObject = null; video.hidden = true; stateChanged('idle'); } }
  const record = button('Record voice', { onClick: action(async () => { stateChanged('requesting'); try { await media.record(microphone, { onLimit: () => stopAudio(true).catch(error => show(error.message, 'danger')) }); if (disposed) { media.cancel(); return; } recording = true; started = Date.now(); stateChanged('recording'); clock = setInterval(() => audioClock.value = `${Math.floor((Date.now() - started) / 1000)}s / 120s`, 250); await updateDevices(); } catch (error) { stateChanged('idle'); throw error; } }) });
  const stop = button('Stop & transcribe', { disabled: true, onClick: action(() => stopAudio(true)) });
  const keepAudio = button('Stop, keep audio only', { onClick: action(() => stopAudio(false)) });
  const openCamera = button('Start camera', { onClick: action(async () => { stateChanged('requesting'); try { const stream = await media.open('video', camera); if (disposed) { media.cancel(); return; } video.srcObject = stream; video.hidden = false; await video.play(); stateChanged('preview'); await updateDevices(); } catch (error) { media.cancel(); stateChanged('idle'); throw error; } }) });
  const shutter = button('Keep photo', { disabled: true, onClick: action(() => retainTask((async () => { const blob = await cameraFrame(video); captureAsset('image', blob, `Photo ${new Date().toLocaleTimeString()}`); show('Photo original kept. You can annotate it or use an opted-in OCR provider.', 'success'); })())) });
  const closeCamera = button('Stop camera', { disabled: true, onClick: stopCamera });
  const captureText = button('Keep typed original', { variant: 'primary', onClick: action(() => { selectedId = notebook.capture('text', { text: typing.value }); typing.value = ''; renderSources(); }) });
  const captureInk = button('Keep ink original', { variant: 'primary', onClick: action(() => { selectedId = notebook.capture('ink', { ink: ink.value }); ink.value = notebook.snapshot.draft.ink; renderSources(); }) });
  const writeAndConvert = button('Write → typed', { 'data-note-convert': '', onClick: action(async () => { selectedId = notebook.capture('ink', { ink: ink.value }); ink.value = notebook.snapshot.draft.ink; renderSources(); await convert(selectedId); }) });
  const captureTabs = tabs([
    { id: 'type', label: 'Type', content: stack([typing, captureText]) },
    { id: 'ink', label: 'Write / draw', content: stack([ink, element('div', { className: 'note-actions' }, [button('Undo stroke', { onClick: () => ink.undo() }), button('Redo', { onClick: () => ink.redo() }), button('Clear draft', { onClick: () => ink.clear() }), captureInk, writeAndConvert])]) },
    { id: 'audio', label: 'Voice', content: stack([micPicker, element('div', { className: 'note-actions' }, [record, stop, keepAudio]), audioClock, text('Stop to keep the original audio. Transcription adds a separate text revision.', { kind: 'caption' })]) },
    { id: 'camera', label: 'Camera', content: stack([cameraPicker, video, element('div', { className: 'note-actions' }, [openCamera, shutter, closeCamera])]) },
    { id: 'files', label: 'Files', content: fileDropZone({ multiple: true, label: 'Drop images, recordings, text or other files', onFiles: files => { retainTask((async () => { for (const file of files) await importFile(file); })()).catch(error => { if (error.name !== 'AbortError') show(error.message, 'danger'); }); } }) },
  ].filter(tab => inputMethods.includes(tab.id)), { onChange: id => { if (id !== 'camera') stopCamera(); if (id !== 'audio' && recording) stopAudio(false).catch(error => show(error.message, 'danger')); } });
  typing.addEventListener('input', () => notebook.draft({ text: typing.value }));
  ink.addEventListener('ink-change', event => notebook.draft({ ink: event.detail }));

  const settings = notebook.snapshot.settings;
  const format = select(['markdown', 'text'], { value: settings.format, label: 'Output format', onChange: event => notebook.configure({ format: event.target.value }) });
  const layout = select(['paragraphs', 'bullets', 'checklist'], { value: settings.layout, label: 'Output layout', onChange: event => notebook.configure({ layout: event.target.value }) });
  const language = input({ value: settings.language, 'aria-label': 'Recognition language', onChange: action(() => notebook.configure({ language: language.value })) });
  const recognition = select([{ value: 'local', label: 'On device (default)' }, { value: 'online', label: 'Configured online provider' }], { value: settings.recognition, label: 'Recognition processing', onChange: event => { notebook.configure({ recognition: event.target.value }); onlineConsent.checked = false; } });
  const endpoint = input({ type: 'url', value: settings.onlineEndpoint, placeholder: 'Blank = browser speech; or https://your-server/recognize', 'aria-label': 'Online recognition endpoint', onChange: () => notebook.configure({ onlineEndpoint: endpoint.value }) });
  const onlineConsent = input({ type: 'checkbox', 'aria-label': 'Allow sending this original to the selected online recognizer' });
  const template = input({ type: 'textarea', value: settings.template, 'aria-label': 'Output template', onInput: action(() => notebook.configure({ template: template.value })) });
  const outputHistory = element('details', {}, element('summary', {}, 'Saved output snapshots (0)'));
  const config = element('details', { className: 'note-settings' }, [element('summary', {}, 'Output & input settings'), element('div', { className: 'note-settings-grid' }, [field('Format', format), field('Layout', layout), toggle('Include capture time', { checked: settings.includeTime, onChange: event => notebook.configure({ includeTime: event.target.checked }) }), toggle('Include original text', { checked: settings.includeOriginals, onChange: event => notebook.configure({ includeOriginals: event.target.checked }) }), toggle('Trim output whitespace', { checked: settings.trimWhitespace, onChange: event => notebook.configure({ trimWhitespace: event.target.checked }) }), field('Language tag', language), field('Recognition', recognition), field('Optional online endpoint', endpoint), element('div', { className: 'wide' }, [element('label', {}, [onlineConsent, ' Allow sending this original to the selected online recognizer (one conversion)']), element('p', { className: 'note-hint' }, 'Off by default. Local ink and speech use installed device recognizers. Blank endpoint uses browser speech for audio. Ink/photos need a configured server adapter. No API secrets belong here.')]), element('div', { className: 'wide' }, field('Output template', template, { hint: 'Text tokens: {{title}}, {{body}}, {{date}}, {{count}}. No code is evaluated.' }))])]);
  root.append(element('div', { className: 'note-toolbar' }, [text('Capture → original → revisions → output', { kind: 'mono' }), cancelConversion, status]), feedback, element('div', { className: 'note-columns' }, [element('section', { className: 'note-capture' }, [captureTabs, engine, element('h3', {}, 'Originals & revisions'), search, sources, inspector]), element('section', { className: 'note-output' }, [element('div', { className: 'note-actions' }, [element('h3', {}, 'Your output'), button('Copy', { onClick: action(async () => { await navigator.clipboard.writeText(noteOutput(notebook.snapshot)); show('Output copied', 'success'); }) }), button('Download', { onClick: () => download(new Blob([noteOutput(notebook.snapshot)], { type: 'text/plain;charset=utf-8' }), `${filename(notebook.snapshot.title)}.${notebook.snapshot.settings.format === 'markdown' ? 'md' : 'txt'}`) }), button('Keep output snapshot', { onClick: () => notebook.keepOutput() })]), output, config, outputHistory]) ]));

  function renderInspector() {
    objectURLs.forEach(url => URL.revokeObjectURL(url)); objectURLs = [];
    const entry = notebook.snapshot.entries.find(item => item.id === selectedId);
    if (!entry) { inspector.replaceChildren(text('Keep a capture, then inspect its original and revisions here.', { kind: 'caption' })); return; }
    const original = entry.kind === 'ink' ? inkSVG(entry.source.ink) : entry.kind === 'text' ? element('pre', {}, entry.source.text) : element('div');
    if (entry.source.assetId) { const blob = assets.get(entry.source.assetId); if (blob) { const url = URL.createObjectURL(blob); objectURLs.push(url); if (entry.kind === 'audio') original.append(element('audio', { controls: true, src: url, 'aria-label': 'Original recording' })); else if (entry.kind === 'image') original.append(element('img', { src: url, alt: entry.source.name || 'Original photo' })); original.append(button('Download original', { onClick: () => download(blob, originalFilename(entry.source)) })); } else original.append(banner('Original attachment is unavailable', { tone: 'danger' })); }
    const revisions = select([{ value: '', label: 'Original' }, ...entry.revisions.map((revision, i) => ({ value: revision.id, label: `r${i + 1} · ${revision.origin} · ${revision.provider}` }))], { value: entry.activeRevisionId || '', label: 'Active text revision', onChange: event => { currentRevisionEntry = undefined; notebook.activate(entry.id, event.target.value || null); } });
    const editor = input({ type: 'textarea', 'aria-label': 'Modified text revision', value: notebook.snapshot.draft.revisions[entry.id]?.text ?? (currentRevisionEntry === entry.id ? savedRevisionDraft : entryText(entry)), placeholder: 'Correct a transcript, type a manual transcription, or annotate this original…' });
    currentRevisionEntry = entry.id; savedRevisionDraft = editor.value; editor.addEventListener('input', () => { savedRevisionDraft = editor.value; notebook.draftRevision(entry.id, editor.value); });
    const actions = element('div', { className: 'note-actions' }, [button('Save new revision', { onClick: () => { const content = editor.value, parentId = notebook.snapshot.draft.revisions[entry.id]?.parentId; currentRevisionEntry = undefined; notebook.revise(entry.id, content, { parentId }); show('Revision saved. Earlier text and the original remain.', 'success'); } }), button('Discard editing draft', { onClick: () => { notebook.draftRevision(entry.id, null); currentRevisionEntry = undefined; renderInspector(); } }), ['audio', 'ink', 'image'].includes(entry.kind) ? button(entry.kind === 'ink' ? 'Recognize handwriting' : entry.kind === 'audio' ? 'Transcribe audio' : 'Recognize image text', { 'data-note-convert': '', disabled: state !== 'idle', onClick: action(() => convert(entry.id)) }) : null, button(entry.archived ? 'Unarchive' : 'Archive (keep original)', { onClick: () => notebook.archive(entry.id, !entry.archived) })]);
    const originalBlock = element('details', { open: true, tabindex: -1 }, [element('summary', {}, `Original · ${entry.kind} · ${entry.createdAt}`), original]);
    inspector.replaceChildren(element('strong', {}, entry.source.name || `${entry.kind} capture`), button('↑', { 'aria-label': 'Open original', title: 'Open original', onClick: () => { originalBlock.open = true; originalBlock.focus(); originalBlock.scrollIntoView({ block: 'nearest' }); } }), originalBlock, revisions, element('div', { className: 'note-revision-editor' }, [editor, actions]));
  }
  function renderSources() {
    const query = search.value.toLowerCase(), entries = notebook.snapshot.entries.filter(entry => !query || `${entry.source.text || ''} ${entryText(entry)} ${entry.kind} ${entry.source.name || ''}`.toLowerCase().includes(query));
    sources.replaceChildren(...entries.toReversed().map(entry => button([
      element('span', {}, `${entry.archived ? 'Archived · ' : ''}${entry.kind === 'text' ? (entry.source.text.slice(0, 45) || 'Text') : entry.source.name || entry.kind}`),
      element('small', {}, `${entry.revisions.length} revisions`),
    ], { 'aria-pressed': String(entry.id === selectedId), onClick: () => { selectedId = entry.id; currentRevisionEntry = undefined; renderSources(); } })));
    renderInspector();
  }
  search.addEventListener('input', renderSources);
  const unsubscribe = notebook.subscribe(book => {
    output.textContent = noteOutput(book) || 'Your configured output will appear here.';
    if (book.entries !== lastEntries) { lastEntries = book.entries; renderSources(); }
    if (book.outputs !== lastOutputs) { lastOutputs = book.outputs; outputHistory.replaceChildren(element('summary', {}, `Saved output snapshots (${book.outputs.length})`), ...book.outputs.toReversed().map(snapshot => element('details', {}, [element('summary', {}, snapshot.createdAt), element('pre', { className: 'note-preview' }, snapshot.text)]))); }
    root.dispatchEvent(new CustomEvent('note-summary', { bubbles: true, detail: { label: book.title, icon: 'note', items: [{ id: 'captures', label: 'Captures', value: book.entries.length, format: 'number' }, { id: 'words', label: 'Words', value: noteOutput(book).split(/\s+/).filter(Boolean).length, format: 'number' }], status: { label: state === 'recording' ? 'Recording' : 'Originals retained', tone: state === 'recording' ? 'danger' : 'success', live: state === 'recording' } } }));
  });
  capabilities({ signal: abort.signal }).then(info => { if (!disposed) { engine.title = info.speechIssue || info.error || ''; engine.textContent = `${info.engine || 'On-device recognition'} · ink ${info.ink || info.browserInk ? 'available' : 'unavailable'} · speech ${info.audio ? 'available' : info.browserAudioUnchecked ? 'not checked (checked on conversion)' : 'unavailable'}`; } }).catch(error => { if (!disposed && error.name !== 'AbortError') engine.textContent = error.message; });
  navigator.mediaDevices?.addEventListener('devicechange', updateDevices, { signal: abort.signal });
  root.notebook = notebook; root.assets = assets; root.importFile = importFile;
  root.cancelRecognition = () => recognitionAbort?.abort();
  root.stopInputs = async () => {
    recognitionAbort?.abort();
    if (recording || audioStop) { try { await stopAudio(false); } catch (error) { if (error.name !== 'AbortError') throw error; } }
    stopCamera(); if (state === 'requesting') { media.cancel(); stateChanged('idle'); }
    while (pendingCaptures.size) await Promise.all([...pendingCaptures]);
  };
  Object.defineProperty(root, 'captureActive', { get: () => Boolean(recording || audioStop || pendingCaptures.size || state === 'preview' || state === 'requesting') });
  root.dispose = async () => { if (disposed) return; root.inert = true; await root.stopInputs().catch(error => show(error.message, 'danger')); disposed = true; abort.abort(); media.dispose(); clearInterval(clock); unsubscribe(); objectURLs.forEach(url => URL.revokeObjectURL(url)); };
  stateChanged('idle'); return root;
}
