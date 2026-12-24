import { Notebook, createNotebook, noteOutput } from '../../core/notes.js';
import { NotebookRepository, notebookBackup, readNotebookBackup } from '../../platform/notebooks.js';
import { createNoteWidget } from '../../components/note-widget.js';
import { createNotesExplorer } from './explorer.js';
import { createNotesStats } from './stats.js';
import { download } from '../../platform/export.js';
import { banner } from '../../atoms/overlays.js';
import { InputInfoSettings } from '../../core/input-information.js';
import { inputPreferences } from '../../platform/input-preferences.js';
import { attachInputInformation } from '../../components/input-information.js';

export function createNotesStudio({ activeSpaceKey = 'notes' } = {}) {
  const repository = new NotebookRepository();
  const informationSettings = new InputInfoSettings(inputPreferences().load().value);
  let widget, unsubscribe, revision = 0, dirty = false, saveTimer, saving = Promise.resolve();
  let captureState = 'idle', switching = false, allBooks = [];
  let informationBindings = [];

  function errorMessage(error) { console.error('[notes-studio]', error); }

  async function loadAllBooks() {
    const list = await repository.list();
    allBooks = [];
    for (const meta of list) {
      try { const record = await repository.load(meta.id); allBooks.push(record.book); }
      catch (e) { errorMessage(e); }
    }
    return allBooks;
  }

  function summary() {
    if (!widget) return {};
    const book = widget.notebook.snapshot;
    const words = noteOutput(book).trim().split(/\s+/).filter(Boolean).length;
    return {
      label: book.title, icon: 'note',
      items: [
        { id: 'captures', label: 'Captures', value: book.entries.length, format: 'number' },
        { id: 'words', label: 'Words', value: words, format: 'number' },
      ],
      status: {
        label: captureState === 'recording' ? 'Recording' : dirty ? 'Saving' : 'Saved',
        live: captureState === 'recording',
        tone: captureState === 'recording' ? 'danger' : 'success',
      },
    };
  }

  function saveNow() {
    clearTimeout(saveTimer);
    saving = saving.catch(() => {}).then(async () => {
      while (dirty && widget) {
        const owner = widget, book = owner.notebook.snapshot;
        dirty = false;
        try { revision = await repository.save(book, owner.assets, { expectedRevision: revision }); }
        catch (error) { dirty = true; errorMessage(error); throw error; }
      }
    });
    return saving;
  }

  async function mount(book, assets = new Map(), storedRevision = 0) {
    await Promise.all(informationBindings.map(b => b.dispose()));
    informationBindings = [];
    unsubscribe?.(); if (widget) await widget.dispose();
    revision = storedRevision; dirty = false; captureState = 'idle';

    const notebook = new Notebook(book);
    if (activeSpaceKey && !(book.tags || []).includes(activeSpaceKey)) {
      notebook.tag([...(book.tags || []), activeSpaceKey]);
    }

    widget = createNoteWidget({ notebook, assets, inputMethods: informationSettings.snapshot.inputMethods });

    widget.addEventListener('note-capture-state', event => { captureState = event.detail.state; });
    let first = true;
    unsubscribe = notebook.subscribe(() => {
      if (first) { first = false; return; }
      dirty = true; clearTimeout(saveTimer);
      saveTimer = setTimeout(() => saveNow().catch(() => {}), 350);
    });
  }

  async function switchBook(id) {
    if (switching) return;
    switching = true;
    try {
      if (widget) { await widget.stopInputs(); await saveNow(); }
      const record = await repository.load(id);
      await mount(record.book, record.assets, record.revision);
    } finally { switching = false; }
  }

  async function newBook() {
    if (switching) return;
    switching = true;
    try {
      if (widget) { await widget.stopInputs(); await saveNow(); }
      const book = createNotebook({ id: crypto.randomUUID(), title: 'Untitled note' });
      await mount(book);
      dirty = true; await saveNow();
    } catch (error) { errorMessage(error); }
    finally { switching = false; }
  }

  const explorer = createNotesExplorer({
    repository,
    onSelect: id => switchBook(id),
    onNew: () => newBook(),
  });

  const stats = createNotesStats();

  async function refreshExplorer() {
    const books = await loadAllBooks();
    explorer.refresh(books);
    stats.render(books);
  }

  async function init() {
    const books = await repository.list();
    if (books.length) {
      const latest = books.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
      const record = await repository.load(latest.id);
      await mount(record.book, record.assets, record.revision);
    } else {
      await mount(createNotebook({ id: crypto.randomUUID(), title: 'Working notes' }));
      dirty = true; await saveNow();
    }
    await refreshExplorer();
  }

  async function dispose() {
    clearTimeout(saveTimer);
    await Promise.all(informationBindings.map(b => b.dispose()));
    informationBindings = [];
    explorer.dispose();
    stats.dispose();
    if (widget) await widget.dispose();
  }

  return {
    sections: {
      capture: null,
      explorer: explorer.section,
      stats: stats.section,
    },
    get widget() { return widget; },
    get summary() { return summary(); },
    init,
    refreshExplorer,
    dispose,
  };
}
