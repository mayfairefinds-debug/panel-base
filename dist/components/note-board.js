import { element } from '../atoms/ui.js';
import { button, input, select } from '../atoms/inputs.js';
import { svgElement } from '../atoms/svg.js';
import { createNoteView } from './note-view.js';
import { PanelWorkspace } from './workspace.js';
import './panels.js';

/** Portable multi-note composition; notebook/repository ownership stays with its host. */
export function createNoteBoard({ notebook, assets = new Map() }) {
  const root = element('section', { 'data-note-board': '' }), abort = new AbortController(), feedback = element('output', { role: 'status' });
  const toolbar = element('div', { className: 'note-board-toolbar' }), choices = element('div', { className: 'note-board-choices', 'aria-label': 'Notes to combine' });
  const name = input({ 'aria-label': 'Sheet name', placeholder: 'Sheet name', maxlength: 200 });
  const from = select([], { label: 'Connect from note' }), to = select([], { label: 'Connect to note' });
  const owner = element('div', { className: 'note-board-owner' }), lines = svgElement('svg', { 'aria-hidden': 'true', class: 'note-board-lines' });
  const connections = element('details', {}, [element('summary', {}, 'Connections'), element('div', { className: 'note-board-connections' })]);
  const panels = new Map(), views = new Map(), selected = new Set();
  let disposed = false, gesture, frame, previousEntries, previousSheets, previousLinks;
  const on = (target, type, callback) => target.addEventListener(type, callback, { signal: abort.signal });
  const attempt = run => { if (disposed) return; try { run(); feedback.textContent = ''; } catch (error) { feedback.textContent = error.message; } };
  function openNote(id) { const panel = panels.get(id); if (panel) { panel.restore(); panel.scrollIntoView({ block: 'nearest' }); } }
  const combine = button('Combine selected notes', { onClick: () => attempt(() => { const id = notebook.combineNotes(name.value.trim() || 'Combined sheet', [...selected]); name.value = ''; selected.clear(); openNote(id); renderChoices(); }) });
  toolbar.append(name, combine, from, to, button('Connect notes', { onClick: () => attempt(() => notebook.connectNotes(from.value, to.value)) }));
  owner.append(lines);
  root.append(element('link', { rel: 'stylesheet', href: new URL('./note-board.css', import.meta.url).href }), toolbar, feedback, element('p', { className: 'note-board-help' }, 'Select text to make a box. Drag over ink/images to select an area. Ctrl + selection cuts it into a separate note. Drag a Connect handle to another note, or use the connection selectors.'), choices, connections, owner);
  const workspace = new PanelWorkspace(owner, { stackBelow: 600 });
  function newView(entryId) { const view = createNoteView({ notebook, entryId, assets, onCut: id => openNote(id) }); views.set(view, entryId); return view; }
  function addPanel(id, title, children) {
    const index = panels.size, panel = element('base-panel', { id: `note-panel-${crypto.randomUUID()}`, title, icon: 'note', resizable: true, style: { '--x': `${12 + index % 2 * 390}px`, '--y': `${12 + Math.floor(index / 2) * 470}px`, '--w': '375px', '--h': '450px' } }, children);
    panel.dataset.noteId = id; panels.set(id, panel); owner.append(panel);
    on(panel, 'panel-change', event => { if (['Closed', 'Minimized'].includes(event.detail.action)) for (const view of views.keys()) if (panel.contains(view)) view.closeSurfaces(); scheduleLines(); });
    return panel;
  }
  function renderChoices() {
    choices.replaceChildren(...notebook.snapshot.entries.map(item => {
      const checkbox = input({ type: 'checkbox', checked: selected.has(item.id), 'aria-label': `Select ${noteTitle(item)}`, onChange: event => event.target.checked ? selected.add(item.id) : selected.delete(item.id) });
      return element('span', {}, [element('label', {}, [checkbox, noteTitle(item)]), button('Open', { 'aria-label': `Open ${noteTitle(item)}`, onClick: () => openNote(item.id) })]);
    }));
  }
  function scheduleLines() { if (!frame && !disposed) frame = requestAnimationFrame(() => { frame = undefined; drawLines(); }); }
  function drawLines() {
    const rect = owner.getBoundingClientRect(); lines.setAttribute('width', owner.clientWidth); lines.setAttribute('height', owner.clientHeight);
    const point = id => { const panel = panels.get(id); if (!panel || panel.hidden) return; const p = panel.getBoundingClientRect(); return { x: p.left + p.width / 2 - rect.left, y: p.top + 32 - rect.top }; };
    const segments = notebook.snapshot.structure.links.flatMap(link => { const a = point(link.from), b = point(link.to); return a && b ? [svgElement('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: 'var(--accent)', 'stroke-width': 2 })] : []; });
    if (gesture) { const a = point(gesture.from); if (a) segments.push(svgElement('line', { x1: a.x, y1: a.y, x2: gesture.x - rect.left, y2: gesture.y - rect.top, stroke: 'var(--accent)', 'stroke-dasharray': '4 4' })); }
    lines.replaceChildren(...segments);
  }
  function connectHandle(id) {
    const control = button('Connect ↗', { 'aria-label': `Draw connection from ${id}` });
    on(control, 'click', () => { from.value = id; to.focus(); feedback.textContent = 'Choose the destination note, then Connect notes.'; });
    on(control, 'pointerdown', event => { if (event.button !== 0) return; event.stopPropagation(); gesture = { from: id, pointer: event.pointerId, x: event.clientX, y: event.clientY }; });
    return control;
  }
  on(document, 'pointermove', event => { if (gesture?.pointer === event.pointerId) { gesture.x = event.clientX; gesture.y = event.clientY; scheduleLines(); } });
  on(document, 'pointerup', event => {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const pending = gesture; gesture = undefined;
    const destination = event.composedPath().find(node => node?.dataset?.noteId)?.dataset.noteId;
    if (destination && destination !== pending.from && notebook.snapshot.entries.some(item => item.id === destination)) attempt(() => notebook.connectNotes(pending.from, destination));
    scheduleLines();
  });
  const cancelConnection = () => { gesture = undefined; scheduleLines(); };
  on(document, 'pointercancel', cancelConnection); on(document, 'keydown', event => { if (event.key === 'Escape' && gesture) { event.stopPropagation(); cancelConnection(); } });
  function render() {
    const book = notebook.snapshot;
    for (const item of book.entries) if (!panels.has(item.id)) addPanel(item.id, noteTitle(item), [connectHandle(item.id), newView(item.id)]);
    for (const sheet of book.structure.sheets) if (!panels.has(sheet.id)) {
      const sections = sheet.members.map(id => element('section', { className: 'note-sheet-member' }, [element('h3', {}, noteTitle(book.entries.find(item => item.id === id))), newView(id)]));
      const panel = addPanel(sheet.id, sheet.label, [button('Separate sheet', { onClick: () => attempt(() => notebook.separateSheet(sheet.id)) }), ...sections]);
      panel.classList.add('note-sheet-panel');
    }
    for (const [id, panel] of panels) if (!book.entries.some(item => item.id === id) && !book.structure.sheets.some(item => item.id === id)) { for (const view of views.keys()) if (panel.contains(view)) { view.dispose(); views.delete(view); } panel.remove(); panels.delete(id); }
    if (book.entries !== previousEntries || book.structure.sheets !== previousSheets) {
      previousEntries = book.entries; previousSheets = book.structure.sheets;
      renderChoices();
      const fromValue = from.value, toValue = to.value;
      for (const selector of [from, to]) selector.replaceChildren(...book.entries.map(item => element('option', { value: item.id }, noteTitle(item))));
      if (book.entries.some(item => item.id === fromValue)) from.value = fromValue;
      if (book.entries.some(item => item.id === toValue)) to.value = toValue; else if (book.entries.length > 1) to.value = book.entries[1].id;
      owner.style.minHeight = `${Math.max(550, Math.ceil(panels.size / (owner.clientWidth < 600 ? 1 : 2)) * 470 + 24)}px`;
    }
    if (previousLinks !== book.structure.links) {
      previousLinks = book.structure.links;
      connections.lastElementChild.replaceChildren(...book.structure.links.map(link => element('div', {}, [element('span', {}, `${noteTitle(book.entries.find(e => e.id === link.from))} ↔ ${noteTitle(book.entries.find(e => e.id === link.to))}`), button('Remove connection', { onClick: () => attempt(() => notebook.disconnectNotes(link.id)) })])));
    }
    scheduleLines();
  }
  const observer = new ResizeObserver(scheduleLines); observer.observe(owner);
  const unsubscribe = notebook.subscribe(render);
  root.openNote = openNote; root.notebook = notebook;
  root.closeSurfaces = () => { cancelConnection(); for (const view of views.keys()) view.closeSurfaces(); };
  root.dispose = () => { if (disposed) return; root.closeSurfaces(); disposed = true; unsubscribe(); abort.abort(); observer.disconnect(); cancelAnimationFrame(frame); for (const view of views.keys()) view.dispose(); views.clear(); workspace.dispose(); };
  return root;
}
function noteTitle(entry) { return (entry.source.name || entry.source.text?.slice(0, 45) || `${entry.kind} note`).replace(/\s+/g, ' '); }
