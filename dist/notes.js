import { Notebook, createNotebook, noteOutput } from './core/notes.js';
import { NotebookRepository, notebookBackup, readNotebookBackup } from './platform/notebooks.js';
import { ThemeProvider } from './platform/foundation.js';
import { download } from './platform/export.js';
import { element } from './atoms/ui.js';
import { banner } from './atoms/overlays.js';
import { createNoteWidget } from './components/note-widget.js';
import { createNoteBoard } from './components/note-board.js';
import { PanelWorkspace } from './components/workspace.js';
import './components/panels.js';
import { InputInfoSettings } from './core/input-information.js';
import { inputPreferences } from './platform/input-preferences.js';
import { attachInputInformation } from './components/input-information.js';

const repository = new NotebookRepository(), theme = new ThemeProvider();
const informationSettings = new InputInfoSettings(inputPreferences().load().value);
const panel = document.querySelector('#notes-panel'), title = document.querySelector('#notebook-title'), saved = document.querySelector('#note-save-status'), errors = document.querySelector('#notes-error');
const workspace = new PanelWorkspace(document.querySelector('#notes-workspace'), { stackBelow: 600 });
let widget, board, unsubscribe, revision = 0, dirty = false, saveTimer, saving = Promise.resolve(), captureState = 'idle', switching = false, informationBindings = [];
function lockNotebook(value) { switching = value; document.querySelector('.notes-app').inert = value; }
function errorMessage(error) { errors.replaceChildren(banner(error.message, { tone: 'danger' })); saved.textContent = 'Not saved · backup is available'; }
function summary() { if (!widget) return; const book = widget.notebook.snapshot; panel.summary = { label: book.title, icon: 'note', items: [{ id: 'captures', label: 'Captures', value: book.entries.length, format: 'number' }, { id: 'words', label: 'Words', value: noteOutput(book).trim().split(/\s+/).filter(Boolean).length, format: 'number' }], status: { label: captureState === 'recording' ? 'Recording' : dirty ? 'Saving locally' : 'Originals retained', live: captureState === 'recording', tone: captureState === 'recording' ? 'danger' : 'success' } }; }
async function refreshList() { const list = await repository.list(); document.querySelector('#notebook-list').replaceChildren(...list.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(book => element('button', { type: 'button', 'aria-pressed': String(book.id === widget?.notebook.snapshot.id), onClick: () => switchBook(book.id).catch(errorMessage) }, [book.title || 'Untitled note', element('small', {}, new Date(book.updatedAt).toLocaleDateString())]))); }
function saveNow() {
  clearTimeout(saveTimer);
  saving = saving.catch(() => {}).then(async () => {
    while (dirty && widget) {
      const owner = widget, book = owner.notebook.snapshot; dirty = false; saved.textContent = 'Saving…';
      try { revision = await repository.save(book, owner.assets, { expectedRevision: revision }); errors.replaceChildren(); saved.textContent = 'Saved locally'; await refreshList(); summary(); }
      catch (error) { dirty = true; errorMessage(error); throw error; }
    }
  });
  return saving;
}
async function mount(book, assets = new Map(), storedRevision = 0) {
  await Promise.all(informationBindings.map(binding => binding.dispose())); informationBindings = [];
  unsubscribe?.(); if (board) { board.dispose(); board.remove(); board = undefined; } if (widget) await widget.dispose();
  revision = storedRevision; dirty = false; captureState = 'idle';
  const notebook = new Notebook(book); widget = createNoteWidget({ notebook, assets, inputMethods: informationSettings.snapshot.inputMethods }); panel.replaceChildren(widget); title.value = book.title; panel.setAttribute('title', book.title); if (panel.hidden || panel.hasAttribute('minimized') || panel.hasAttribute('edge') && !panel.hasAttribute('open')) panel.restore();
  board = createNoteBoard({ notebook, assets }); board.hidden = true; document.querySelector('.notes-main').append(board);
  document.querySelector('#notes-workspace').hidden = false;
  informationBindings = [
    attachInputInformation(title, { key: `${book.id}/title`, label: 'Notebook title', help: 'Apply updates this notebook title. Input behavior is configured in the Form input settings.', settings: informationSettings, overrides: { multimodal: false, annotations: false, focus: false } }),
    attachInputInformation(widget.querySelector('[aria-label="Type a note"]'), { key: `${book.id}/draft`, label: 'Typed note draft', help: 'Apply updates this draft. Use the surrounding note tool for voice, ink, camera or files, then keep an original. The note tool is not nested inside itself.', settings: informationSettings, overrides: { multimodal: false, annotations: false, focus: false } }),
  ];
  widget.addEventListener('note-capture-state', event => { captureState = event.detail.state; summary(); });
  let first = true; unsubscribe = notebook.subscribe(value => { panel.setAttribute('title', value.title); if (first) { first = false; return; } dirty = true; saved.textContent = 'Unsaved changes'; summary(); clearTimeout(saveTimer); saveTimer = setTimeout(() => saveNow().catch(() => {}), 350); });
  summary(); saved.textContent = storedRevision ? 'Saved locally' : 'New local notebook';
}
async function switchBook(id) {
  if (switching) return; lockNotebook(true);
  try { if (widget) { await widget.stopInputs(); await saveNow(); } const record = await repository.load(id); await mount(record.book, record.assets, record.revision); await refreshList(); } finally { lockNotebook(false); }
}
document.querySelector('#new-notebook').onclick = async () => { if (switching) return; lockNotebook(true); try { if (widget) { await widget.stopInputs(); await saveNow(); } await mount(createNotebook({ id: crypto.randomUUID(), title: 'Untitled note' })); dirty = true; await saveNow(); } catch (error) { errorMessage(error); } finally { lockNotebook(false); } };
title.addEventListener('input', () => widget?.notebook.title(title.value));
document.querySelector('#notes-theme').onchange = event => theme.update({ theme: event.target.value });
document.querySelector('#restore-note').onclick = () => { board?.closeSurfaces(); if (board) board.hidden = true; document.querySelector('#notes-workspace').hidden = false; panel.restore(); };
document.querySelector('#show-note-board').onclick = async () => { if (switching || !board) return; lockNotebook(true); try { await widget.stopInputs(); await Promise.all(informationBindings.map(binding => binding.close())); document.querySelector('#notes-workspace').hidden = true; board.hidden = false; } catch (error) { errorMessage(error); } finally { lockNotebook(false); } };
panel.addEventListener('panel-change', event => { if (['Closed', 'Minimized'].includes(event.detail.action)) informationBindings.forEach(binding => { void binding.close(); }); if (event.detail.action === 'Closed') widget?.stopInputs().catch(errorMessage); });
document.querySelector('#save-note').onclick = () => saveNow().catch(() => {});
document.querySelector('#backup-notebook').onclick = async () => { if (!widget) return; try { const text = await notebookBackup(widget.notebook.snapshot, widget.assets); download(new Blob([text], { type: 'application/json' }), 'base-notebook-backup.json'); } catch (error) { errorMessage(error); } };
document.querySelector('#import-notebook').onchange = async event => { const file = event.target.files[0]; if (!file || switching) return; lockNotebook(true); try { if (file.size > 100e6) throw new Error('Backup exceeds 100 MB'); const imported = readNotebookBackup(await file.text()); if (widget) { await widget.stopInputs(); await saveNow(); } const book = { ...imported.book, id: crypto.randomUUID(), title: `${imported.book.title} (imported)`, updatedAt: new Date().toISOString() }; await mount(book, imported.assets); dirty = true; await saveNow(); } catch (error) { errorMessage(error); } finally { event.target.value = ''; lockNotebook(false); } };
window.addEventListener('beforeunload', event => { if (dirty || widget?.captureActive) { event.preventDefault(); event.returnValue = ''; } });
window.addEventListener('pagehide', () => { informationBindings.forEach(binding => { void binding.dispose(); }); board?.dispose(); widget?.dispose(); workspace.dispose(); theme.dispose(); clearTimeout(saveTimer); });
lockNotebook(true);
try { const books = await repository.list(); if (books.length) { const latest = books.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0], record = await repository.load(latest.id); await mount(record.book, record.assets, record.revision); } else { await mount(createNotebook({ id: crypto.randomUUID(), title: 'Working notes' })); dirty = true; await saveNow(); } await refreshList(); }
catch (error) { if (!widget) await mount(createNotebook({ id: crypto.randomUUID(), title: 'Unsaved working notes' })); errorMessage(error); }
lockNotebook(false);
document.documentElement.dataset.notesReady = 'true';
