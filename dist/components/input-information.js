import { InformationRecord, InputInfoSettings, inputInfoSettings, copyFieldValue, fieldValueText } from '../core/input-information.js';
import { previewPosition } from '../core/summary.js';
import { Notebook, entryText, noteOutput } from '../core/notes.js';
import { nativeFieldAdapter } from '../platform/field-input.js';
import { element } from '../atoms/ui.js';
import { button } from '../atoms/inputs.js';
import { informationRow } from '../atoms/information-row.js';
import { createNoteWidget } from './note-widget.js';

const styleURL = new URL('./input-information.css', import.meta.url).href;
function styles(document) { if (!document.querySelector('link[data-input-info-styles]')) document.head.append(element('link', { rel: 'stylesheet', href: styleURL, 'data-input-info-styles': '' })); }
function textAdapter(target, adapter) {
  if (!adapter || typeof adapter.read !== 'function' || typeof adapter.write !== 'function') throw new TypeError('A custom atom needs explicit read and write adapters');
  return {
    editable: () => true, type: 'text',
    createEditor: value => element('textarea', { value: fieldValueText(value) }),
    readEditor: editor => editor.value,
    useText: (editor, text, insertion) => { editor.value = insertion === 'append' ? editor.value + text : text; },
    validate() {}, ...adapter,
  };
}
/** Hover inspection + deliberate editing, with no application IDs or storage. */
export function attachInputInformation(target, { key, label = key, help = '', settings = new InputInfoSettings(), adapter, history, overrides = {}, inputSession, annotationSession, noteOptions = {} } = {}) {
  if (!(target instanceof HTMLElement)) throw new TypeError('An information anchor is required');
  label = String(label); help = String(help);
  const field = adapter ? textAdapter(target, adapter) : nativeFieldAdapter(target), record = history || new InformationRecord({ key, label, value: field.read() });
  const input = inputSession || { notebook: new Notebook(), assets: new Map() }, annotation = annotationSession || { notebook: new Notebook(), assets: new Map() };
  const abort = new AbortController(), document = target.ownerDocument; styles(document);
  const popup = element('section', { id: `information-${crypto.randomUUID()}`, popover: 'manual', role: 'dialog', 'aria-label': `${label} information`, 'data-input-info': '', 'data-state': 'preview' });
  const trigger = button('ⓘ', { 'data-info-trigger': '', 'aria-label': `${label} information and input`, 'aria-haspopup': 'dialog', 'aria-controls': popup.id, 'aria-expanded': 'false' });
  trigger.style.alignSelf = 'flex-end';
  const interactiveOwner = target.closest('label,button,a');
  if (interactiveOwner && interactiveOwner !== target) interactiveOwner.after(trigger); else target.after(trigger);
  document.body.append(popup);
  let config, state = 'hidden', showTimer, closeTimer, targetHovered = false, popupHovered = false, pinned = false, widget, editor, expected, editorKind, suppress = false, disposed = false, activeApply, generation = 0, cachedDraft, closing, dismissed = false, captureProvenance = null;
  const on = (node, event, callback, options = {}) => node.addEventListener(event, callback, { ...options, signal: abort.signal });
  const isOpen = () => popup.matches(':popover-open');
  const editable = () => config.enabled && field.editable();
  const report = message => { const status = popup.querySelector('.info-error'); if (status) status.textContent = message; };
  const emit = (name, detail) => target.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
  function refresh() { if (!suppress) record.observe(field.read(), { source: 'field' }); if (state === 'preview') renderPreview(); }
  function position() {
    if (!isOpen()) return;
    if (!target.isConnected) { void close(); return; }
    const anchor = target.getBoundingClientRect(), size = popup.getBoundingClientRect(), where = previewPosition(anchor, size, { width: innerWidth, height: innerHeight });
    if (state === 'preview' && anchor.top - size.height - 8 >= 8) where.top = anchor.top - size.height - 8;
    popup.style.left = `${where.left}px`; popup.style.top = `${where.top}px`;
  }
  function inheritTheme() { const computed = getComputedStyle(target); for (const name of computed) if (name.startsWith('--')) popup.style.setProperty(name, computed.getPropertyValue(name)); popup.style.colorScheme = computed.colorScheme; }
  function header(title) { return element('header', {}, [element('strong', {}, title), button('×', { 'aria-label': 'Close information', onClick: () => close(true) })]); }
  function renderPreview() {
    const current = field.read(), canEdit = editable();
    popup.replaceChildren(header(label), informationRow({ label: 'Value', value: current, editable: canEdit, doubleClick: config.doubleClick, onEdit: () => edit() }), help ? element('p', { className: 'info-help' }, help) : null, element('p', { className: 'info-help' }, canEdit ? 'Double-click the value, press Enter on it, or choose Edit. F2 opens input from the field.' : 'This field is read-only or disabled.'), element('div', { className: 'info-error', role: 'status' }));
    if (config.history) { const model = record.snapshot; popup.append(element('details', {}, [element('summary', {}, `Original & history (${model.changes.length})`), element('div', { className: 'info-history' }, [`Original: ${fieldValueText(model.original)}`, ...model.changes.map(change => `${change.at} · ${change.source}\n${fieldValueText(change.before)} → ${fieldValueText(change.after)}`)].join('\n\n'))])); }
    if (config.annotations) popup.append(button(`Field notes (${annotation.notebook.snapshot.entries.length})`, { onClick: () => edit('annotation') }));
    position();
  }
  function hasInformation() { const value = field.read(); return value !== null && value !== '' && (!Array.isArray(value) || value.length) || Boolean(help) || record.snapshot.changes.length || config.annotations && annotation.notebook.snapshot.entries.length; }
  function show({ explicit = false, focus = false } = {}) {
    clearTimeout(showTimer); clearTimeout(closeTimer);
    if (disposed || !config.enabled || !target.isConnected || !['hidden', 'preview'].includes(state) || dismissed && !explicit) return;
    if (explicit) dismissed = false;
    if (!explicit && !hasInformation()) return;
    record.observe(field.read(), { source: 'field' }); state = 'preview'; popup.dataset.state = state; pinned = explicit; inheritTheme(); renderPreview(); if (!isOpen()) popup.showPopover(); trigger.setAttribute('aria-expanded', 'true'); position();
    if (focus) popup.querySelector('button[data-info-value],button')?.focus({ preventScroll: true });
  }
  const scheduleClose = () => { clearTimeout(closeTimer); if (state !== 'preview' || pinned) return; closeTimer = setTimeout(() => { if (!targetHovered && !popupHovered && !popup.contains(document.activeElement) && document.activeElement !== target && document.activeElement !== trigger) void close(); }, config.hideDelay); };
  const scheduleShow = () => { clearTimeout(closeTimer); clearTimeout(showTimer); if (state === 'hidden') showTimer = setTimeout(() => show(), config.delay); };
  function close(restoreFocus = false) {
    if (state === 'applying') return Promise.resolve();
    if (closing) return closing;
    clearTimeout(showTimer); clearTimeout(closeTimer); generation++;
    const wasEditing = state === 'editing';
    dismissed = restoreFocus;
    try { if (editor && expected && editorKind === 'value') cachedDraft = { value: copyFieldValue(field.readEditor(editor)), revision: expected.revision, provenance: captureProvenance }; } catch {}
    state = 'closing';
    closing = (async () => {
      if (widget) { await widget.dispose(); widget = undefined; }
      state = 'hidden'; popup.dataset.state = 'preview'; pinned = false; editor = undefined;
      if (isOpen()) popup.hidePopover(); trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus || wasEditing && popup.contains(document.activeElement)) { target.focus({ preventScroll: true }); if (document.activeElement !== target) trigger.focus({ preventScroll: true }); }
    })().finally(() => { closing = undefined; });
    return closing;
  }
  async function edit(kind = 'value') {
    if (closing) await closing;
    if (state === 'editing') return;
    if (disposed || !target.isConnected || state === 'applying' || !config.enabled || kind === 'value' && !editable() || kind === 'annotation' && !config.annotations) return;
    dismissed = false;
    const ticket = ++generation; clearTimeout(closeTimer); clearTimeout(showTimer);
    if (widget) { await widget.dispose(); widget = undefined; }
    if (disposed || ticket !== generation) return;
    refresh(); expected = { value: copyFieldValue(field.read()), revision: record.snapshot.revision }; state = 'editing'; editorKind = kind; pinned = true; popup.dataset.state = state; inheritTheme();
    const status = element('div', { className: 'info-error', role: 'status' });
    const actions = element('div', { className: 'info-actions' });
    popup.replaceChildren(header(kind === 'annotation' ? `${label} · field notes` : `${label} · edit value`));
    if (kind === 'value') {
      captureProvenance = cachedDraft?.revision === expected.revision ? cachedDraft.provenance : null;
      editor = field.createEditor(cachedDraft?.revision === expected.revision ? cachedDraft.value : expected.value); editor.classList.add('info-proposed'); editor.setAttribute('aria-label', 'Proposed field value');
      popup.append(element('label', {}, ['Proposed field value', editor]), element('p', { className: 'info-help' }, 'Apply changes this field. Cancel leaves it unchanged. The original and applied history remain available.'));
      actions.append(button('Apply to field', { variant: 'primary', onClick: () => { void apply(); } }), button('Cancel', { onClick: () => close(true) }));
      if (config.multimodal) {
        widget = createNoteWidget({ ...noteOptions, ...input, inputMethods: config.inputMethods });
        const use = button(config.insertion === 'append' ? 'Append captured text to draft' : 'Use captured text in draft', { onClick: () => { try { const book = input.notebook.snapshot, entries = book.entries.filter(entry => !entry.archived && entryText(entry).trim()), text = noteOutput({ ...book, entries }); if (!text.trim()) throw new Error('Type or transcribe a capture first. Unconverted ink/photos are retained, not inserted as placeholder text.'); field.useText(editor, text, config.insertion); captureProvenance = { notebookId: book.id, entries: entries.map(entry => ({ entryId: entry.id, revisionId: entry.activeRevisionId })) }; report('Captured text copied into the draft. Review it, then Apply.'); } catch (error) { report(error.message); } } });
        popup.append(element('details', { className: 'info-capture' }, [element('summary', {}, 'Other input methods · originals retained'), widget, use]));
      }
    } else {
      editor = undefined; widget = createNoteWidget({ ...noteOptions, ...annotation, inputMethods: config.inputMethods }); popup.append(widget, element('p', { className: 'info-help' }, 'These notes attach to this field. They do not replace its value.')); actions.append(button('Done', { onClick: () => close(true) }));
    }
    popup.append(status, actions); if (!isOpen()) popup.showPopover(); trigger.setAttribute('aria-expanded', 'true'); position(); (editor || popup.querySelector('textarea,button'))?.focus({ preventScroll: true });
  }
  function apply() {
    if (state !== 'editing' || editorKind !== 'value') return Promise.resolve();
    state = 'applying'; popup.dataset.state = state; popup.querySelectorAll('button').forEach(control => control.disabled = true); editor.disabled = true; editor.inert = true; if (widget) widget.inert = true;
    activeApply = (async () => {
      try {
        if (!target.isConnected || !editable()) throw new Error('This field is unavailable, read-only or disabled');
        const proposed = copyFieldValue(field.readEditor(editor));
        await widget?.stopInputs();
        const validation = await field.validate(proposed);
        if (validation === false || typeof validation === 'string' && validation) throw new Error(typeof validation === 'string' ? validation : 'The field did not accept this value');
        record.observe(field.read(), { source: 'field' }); record.assertCurrent(expected);
        if (!target.isConnected || !editable()) throw new Error('This field is unavailable, read-only or disabled');
        suppress = true;
        try { await field.write(proposed, { expected: expected.value, revision: expected.revision }); } finally { suppress = false; }
        const value = copyFieldValue(field.read()); record.commit(value, expected, { source: 'information editor', provenance: captureProvenance });
        cachedDraft = undefined; editor = undefined; state = 'editing'; emit('information-apply', { key, value, previous: expected.value, revision: record.snapshot.revision });
        await close(true);
      } catch (error) { state = 'editing'; popup.dataset.state = state; popup.querySelectorAll('button').forEach(control => control.disabled = false); if (editor) { editor.disabled = false; editor.inert = false; } if (widget) widget.inert = false; record.observe(field.read(), { source: 'field' }); report(error.message); if (!config.enabled) await close(); }
    })().finally(() => { activeApply = undefined; });
    return activeApply;
  }
  const resize = new ResizeObserver(position); resize.observe(popup);
  const skin = new MutationObserver(() => { if (isOpen()) { inheritTheme(); position(); } });
  for (let owner = target; owner; owner = owner.parentElement) skin.observe(owner, { attributes: true, attributeFilter: ['data-theme', 'data-density', 'style', 'class'] });
  on(target, 'pointerenter', () => { dismissed = false; targetHovered = true; if (config.hover) scheduleShow(); });
  on(target, 'pointerleave', () => { dismissed = false; targetHovered = false; clearTimeout(showTimer); scheduleClose(); });
  on(target, 'focusin', () => { if (config.focus) scheduleShow(); });
  on(target, 'focusout', () => { dismissed = false; clearTimeout(showTimer); scheduleClose(); });
  on(target, 'change', () => { if (!suppress) refresh(); });
  on(target, 'input', () => { if (!suppress && state === 'preview') renderPreview(); });
  on(target, 'keydown', event => { if (event.key === 'F2' && config.enabled) { event.preventDefault(); void edit(); } });
  on(trigger, 'click', () => { if (state === 'hidden') show({ explicit: true, focus: true }); else if (state === 'preview') { pinned = true; popup.querySelector('button[data-info-value],button')?.focus({ preventScroll: true }); } else if (state === 'editing') editor?.focus({ preventScroll: true }); });
  on(trigger, 'focusout', scheduleClose);
  on(popup, 'pointerenter', () => { popupHovered = true; clearTimeout(closeTimer); });
  on(popup, 'pointerleave', () => { popupHovered = false; scheduleClose(); });
  on(popup, 'focusout', scheduleClose);
  on(document, 'keydown', event => { if (event.key === 'Escape' && isOpen()) { event.preventDefault(); event.stopPropagation(); if (state !== 'applying') void close(true); } }, { capture: true });
  on(document, 'pointerdown', event => { if (state === 'preview' && !event.composedPath().includes(popup) && !event.composedPath().includes(target) && !event.composedPath().includes(trigger)) void close(); }, { capture: true });
  on(document, 'scroll', position, { capture: true }); on(window, 'resize', position);
  const unsubscribe = settings.subscribe(value => {
    const merged = { ...value, ...overrides };
    for (const name of ['enabled', 'hover', 'focus', 'doubleClick', 'history', 'multimodal', 'annotations']) merged[name] = value[name] && overrides[name] !== false;
    merged.inputMethods = value.inputMethods.filter(method => !overrides.inputMethods || overrides.inputMethods.includes(method));
    if (!merged.inputMethods.length) { merged.multimodal = false; merged.inputMethods = ['type']; }
    config = inputInfoSettings(merged); trigger.hidden = !config.enabled;
    if (!config.enabled && state !== 'applying') void close(); else if (state === 'preview') renderPreview();
  });
  const offInput = input.notebook.subscribe(book => emit('information-session-change', { key, kind: 'input', notebook: book, assets: new Map(input.assets) }));
  const offAnnotation = annotation.notebook.subscribe(book => emit('information-session-change', { key, kind: 'annotation', notebook: book, assets: new Map(annotation.assets) }));
  const dispose = async () => { if (disposed) return; disposed = true; await activeApply; await close(); unsubscribe(); offInput(); offAnnotation(); abort.abort(); resize.disconnect(); skin.disconnect(); popup.remove(); trigger.remove(); };
  return { target, trigger, popup, record, inputSession: input, annotationSession: annotation, settings, show, edit, apply, close, refresh, dispose, get state() { return state; } };
}
