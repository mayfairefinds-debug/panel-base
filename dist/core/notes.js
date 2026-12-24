import { normalizeInk } from './ink.js';
export { normalizeInk } from './ink.js';
import { DataChannel } from './data.js';
import { emptyNoteStructure, validateNoteStructure, noteSelection, versionText, touchingStroke, noteRectangle } from './note-structure.js';

export const NOTE_SETTINGS = Object.freeze({
  format: 'markdown', layout: 'paragraphs', includeTime: false,
  includeOriginals: false, trimWhitespace: false, language: 'en-US',
  recognition: 'local', onlineEndpoint: '', template: '{{body}}',
});
const KINDS = new Set(['text', 'ink', 'audio', 'image', 'file']);
const freeze = value => {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
};
function settings(value) {
  const result = { ...NOTE_SETTINGS, ...value };
  if (!['markdown', 'text'].includes(result.format) || !['paragraphs', 'bullets', 'checklist'].includes(result.layout)) throw new TypeError('Invalid output format');
  if (!['local', 'online'].includes(result.recognition)) throw new TypeError('Invalid recognition mode');
  if (['includeTime', 'includeOriginals', 'trimWhitespace'].some(key => typeof result[key] !== 'boolean') || typeof result.onlineEndpoint !== 'string') throw new TypeError('Invalid output or recognition settings');
  if (typeof result.template !== 'string' || result.template.length > 4000) throw new TypeError('Template must be at most 4,000 characters');
  new Intl.Locale(result.language);
  return result;
}
export function createNotebook({ id, title = 'Untitled note', now = new Date().toISOString() } = {}) {
  if (!id) throw new TypeError('Notebook ID required');
  return freeze({ schema: 1, id, title, createdAt: now, updatedAt: now, settings: { ...NOTE_SETTINGS }, draft: { text: '', ink: { width: 1000, height: 360, strokes: [] }, revisions: {} }, entries: [], outputs: [], tags: [] });
}
export function validateNotebook(input) {
  if (!input || input.schema !== 1 || typeof input.id !== 'string' || !input.id || !Array.isArray(input.entries) || input.entries.length > 10000) throw new TypeError('Invalid notebook');
  const book = structuredClone(input), ids = new Set();
  book.settings = settings(book.settings);
  book.outputs ||= [];
  if (!Array.isArray(book.outputs) || book.outputs.some(output => typeof output.text !== 'string' || !Array.isArray(output.sources))) throw new TypeError('Invalid output history');
  book.tags = Array.isArray(book.tags) ? [...new Set(book.tags.map(tag => String(tag).trim().toLowerCase()).filter(Boolean))].slice(0, 100) : [];
  book.title = String(book.title || 'Untitled note').slice(0, 200);
  book.draft = { text: String(book.draft?.text || ''), ink: normalizeInk(book.draft?.ink || { width: 1000, height: 360, strokes: [] }), revisions: book.draft?.revisions || {}, views: book.draft?.views || {} };
  if (typeof book.draft.revisions !== 'object' || Array.isArray(book.draft.revisions) || Object.values(book.draft.revisions).some(draft => !draft || typeof draft.text !== 'string')) throw new TypeError('Invalid revision drafts');
  for (const entry of book.entries) {
    if (!entry || typeof entry.id !== 'string' || ids.has(entry.id) || !KINDS.has(entry.kind) || !entry.source || !Array.isArray(entry.revisions)) throw new TypeError('Invalid note entry');
    ids.add(entry.id);
    if (entry.kind === 'ink') entry.source.ink = normalizeInk(entry.source.ink);
    if (entry.crop) { if (!['ink', 'image'].includes(entry.kind)) throw new TypeError('Invalid cropped note'); entry.crop = noteRectangle(entry.crop); }
    if (entry.strokeIndices !== undefined && (entry.kind !== 'ink' || !Array.isArray(entry.strokeIndices) || new Set(entry.strokeIndices).size !== entry.strokeIndices.length || entry.strokeIndices.some(index => !Number.isInteger(index) || index < 0 || index >= entry.source.ink.strokes.length))) throw new TypeError('Invalid note strokes');
    if (entry.kind === 'text' && typeof entry.source.text !== 'string') throw new TypeError('Text source required');
    if (['audio', 'image', 'file'].includes(entry.kind) && typeof entry.source.assetId !== 'string') throw new TypeError('Asset reference required');
    const revisions = new Set();
    for (const revision of entry.revisions) { if (typeof revision.id !== 'string' || revisions.has(revision.id) || typeof revision.text !== 'string') throw new TypeError('Invalid note revision'); revisions.add(revision.id); }
    if (entry.activeRevisionId !== null && !revisions.has(entry.activeRevisionId)) throw new TypeError('Unknown active revision');
  }
  book.structure = validateNoteStructure(book.structure, book.entries);
  if (typeof book.draft.views !== 'object' || Array.isArray(book.draft.views) || Object.keys(book.draft.views).length > 10000) throw new TypeError('Invalid note view drafts');
  for (const [key, draft] of Object.entries(book.draft.views)) {
    const entry = book.entries.find(item => item.id === draft?.entryId);
    if (!entry || typeof draft.text !== 'string' || key !== noteDraftKey(draft.entryId, draft.regionId) || draft.regionId !== null && !book.structure.regions.some(region => region.id === draft.regionId && region.entryId === entry.id && region.selection.kind === 'text')) throw new TypeError('Invalid note view draft source');
    versionText(entry, draft.expectedRevisionId);
  }
  return freeze(book);
}

/** Append-only originals/revisions. Drafts and output preferences are separate. */
export class Notebook extends DataChannel {
  #id; #now;
  constructor(book, { id = () => crypto.randomUUID(), now = () => new Date().toISOString() } = {}) {
    super(validateNotebook(book || createNotebook({ id: id(), now: now() })));
    this.#id = id; this.#now = now;
  }
  #commit(patch) { super.update(freeze({ ...patch, updatedAt: this.#now() })); }
  update() { throw new Error('Use Notebook methods to preserve original/revision invariants'); }
  #structure(patch) {
    const structure = validateNoteStructure({ ...(this.snapshot.structure ?? emptyNoteStructure()), ...patch }, this.snapshot.entries);
    this.#commit({ structure: freeze(structure) });
  }
  connectNotes(from, to) {
    const id = this.#id(); this.#structure({ links: [...this.snapshot.structure.links, { id, from, to }] }); return id;
  }
  disconnectNotes(id) { this.#structure({ links: this.snapshot.structure.links.filter(link => link.id !== id) }); }
  combineNotes(label, members) {
    const id = this.#id(); this.#structure({ sheets: [...this.snapshot.structure.sheets, { id, label: String(label).trim(), members: [...members] }] }); return id;
  }
  separateSheet(id) { this.#structure({ sheets: this.snapshot.structure.sheets.filter(sheet => sheet.id !== id) }); }
  draftView(entryId, regionId, text, expectedRevisionId) {
    const views = { ...this.snapshot.draft.views }, key = noteDraftKey(entryId, regionId);
    if (text === null) delete views[key];
    else Object.defineProperty(views, key, { value: { entryId, regionId, text: String(text), expectedRevisionId }, enumerable: true, configurable: true, writable: true });
    const next = validateNotebook({ ...this.snapshot, draft: { ...this.snapshot.draft, views } }); this.#commit({ draft: next.draft });
  }
  box(entryId, selection, { parentId = null, label = 'In-depth box' } = {}) {
    const entry = this.snapshot.entries.find(item => item.id === entryId), id = this.#id();
    const region = { id, entryId, parentId, label: String(label).slice(0, 200), selection: noteSelection(entry, selection, { historical: parentId !== null }) };
    if (region.selection.kind === 'rect') {
      region.cutIds = this.snapshot.structure.cuts.filter(cut => cut.from === entryId).map(cut => cut.id);
      if (entry.kind === 'ink') {
        region.strokeIndices = visibleStrokeIndices(this.snapshot, entry);
        const ink = entry.source.ink;
        if (!region.strokeIndices.some(index => touchingStroke(ink.strokes[index], region.selection, ink.width, ink.height))) throw new Error('The selected area contains no ink');
      }
    }
    this.#structure({ regions: [...this.snapshot.structure.regions, region] }); return id;
  }
  editBox(id, text, { expectedRevisionId } = {}) {
    const region = this.snapshot.structure.regions.find(item => item.id === id), entry = this.snapshot.entries.find(item => item.id === region?.entryId);
    if (!entry || region.selection.kind !== 'text' || typeof text !== 'string') throw new TypeError('Choose a text box to edit');
    const selection = region.selection;
    if (expectedRevisionId !== selection.revisionId || entry.activeRevisionId !== expectedRevisionId) throw new Error('The source changed. This box keeps its saved version; select current text to edit.');
    const current = entryText(entry), nextText = current.slice(0, selection.start) + text + current.slice(selection.end), revisionId = this.#id();
    if (!text.length) throw new TypeError('A box must retain content; use Cut selection to separate it');
    const revision = { id: revisionId, text: nextText, origin: 'box-edit', provider: 'User', parentId: entry.activeRevisionId, createdAt: this.#now() };
    const entries = this.snapshot.entries.map(item => item.id === entry.id ? { ...item, revisions: [...item.revisions, revision], activeRevisionId: revisionId } : item);
    const regions = this.snapshot.structure.regions.map(item => item.id === id ? { ...item, selection: { ...selection, revisionId, end: selection.start + text.length } } : item);
    const views = { ...this.snapshot.draft.views }; delete views[noteDraftKey(entry.id, id)];
    const next = validateNotebook({ ...this.snapshot, entries, structure: { ...this.snapshot.structure, regions }, draft: { ...this.snapshot.draft, views } });
    this.#commit({ entries: next.entries, structure: next.structure, draft: next.draft }); return revisionId;
  }
  editText(entryId, text, { expectedRevisionId } = {}) {
    const entry = this.snapshot.entries.find(item => item.id === entryId);
    if (!entry || entry.activeRevisionId !== expectedRevisionId) throw new Error('The source changed. Your draft was kept; reopen the current note before applying.');
    return this.revise(entryId, text, { clearViewDraft: true });
  }
  cut(entryId, selection) {
    const entry = this.snapshot.entries.find(item => item.id === entryId), area = noteSelection(entry, selection), now = this.#now(), id = this.#id();
    const child = { id, kind: entry.kind, createdAt: now, source: structuredClone(entry.source), revisions: [], activeRevisionId: null, archived: false };
    let parent = entry;
    if (area.kind === 'text') {
      child.kind = 'text'; child.source = { text: versionText(entry, area.revisionId).slice(area.start, area.end), copiedFrom: { entryId, revisionId: area.revisionId } };
      const text = entryText(entry), revision = { id: this.#id(), text: text.slice(0, area.start) + text.slice(area.end), origin: 'cut', provider: 'User', parentId: entry.activeRevisionId, createdAt: now };
      parent = { ...entry, revisions: [...entry.revisions, revision], activeRevisionId: revision.id };
    } else if (entry.kind === 'ink') {
      const available = visibleStrokeIndices(this.snapshot, entry), ink = entry.source.ink;
      child.strokeIndices = available.filter(index => touchingStroke(ink.strokes[index], area, ink.width, ink.height));
      if (!child.strokeIndices.length) throw new Error('The selected area contains no ink');
      // Full touching strokes move, so the child is not clipped to the selection box.
    } else {
      const crop = entry.crop ?? { x: 0, y: 0, w: 1, h: 1 };
      if (area.x < crop.x || area.y < crop.y || area.x + area.w > crop.x + crop.w + 1e-8 || area.y + area.h > crop.y + crop.h + 1e-8) throw new Error('Select inside the current image');
      if (this.snapshot.structure.cuts.some(cut => cut.from === entryId && cut.selection.kind === 'rect' && rectanglesOverlap(cut.selection, area))) throw new Error('That area overlaps an earlier cut; choose remaining content');
      child.crop = { x: area.x, y: area.y, w: area.w, h: area.h };
    }
    const record = { id: this.#id(), from: entryId, to: id, selection: area, createdAt: now, ...(child.strokeIndices ? { strokeIndices: child.strokeIndices } : {}) };
    const next = validateNotebook({ ...this.snapshot, entries: [...this.snapshot.entries.map(item => item.id === entryId ? parent : item), child], structure: { ...this.snapshot.structure, cuts: [...this.snapshot.structure.cuts, record] } });
    this.#commit({ entries: next.entries, structure: next.structure }); return id;
  }
  title(value) { this.#commit({ title: String(value).slice(0, 200) }); }
  tag(tags) {
    if (!Array.isArray(tags)) throw new TypeError('Tags must be an array');
    this.#commit({ tags: freeze([...new Set(tags.map(tag => String(tag).trim().toLowerCase()).filter(Boolean))].slice(0, 100)) });
  }
  configure(patch) { this.#commit({ settings: freeze(settings({ ...this.snapshot.settings, ...patch })) }); }
  draft(patch) {
    this.#commit({ draft: freeze({ ...this.snapshot.draft, text: patch.text === undefined ? this.snapshot.draft.text : String(patch.text), ink: patch.ink === undefined ? this.snapshot.draft.ink : normalizeInk(patch.ink) }) });
  }
  draftRevision(entryId, text) {
    const entry = this.snapshot.entries.find(item => item.id === entryId); if (!entry) throw new Error('Original entry not found');
    const revisions = { ...this.snapshot.draft.revisions };
    if (text === null) delete revisions[entryId];
    else Object.defineProperty(revisions, entryId, { value: { text: String(text), parentId: Object.hasOwn(revisions, entryId) ? revisions[entryId].parentId : entry.activeRevisionId }, enumerable: true, configurable: true, writable: true });
    this.#commit({ draft: freeze({ ...this.snapshot.draft, revisions }) });
  }
  capture(kind, source) {
    if (!KINDS.has(kind)) throw new TypeError('Unknown capture kind');
    const entry = { id: this.#id(), kind, createdAt: this.#now(), source: structuredClone(source), revisions: [], activeRevisionId: null, archived: false };
    const draft = { ...this.snapshot.draft };
    if (kind === 'text') { if (!source.text?.trim()) throw new TypeError('Write something before capturing'); draft.text = ''; }
    if (kind === 'ink') { entry.source.ink = normalizeInk(source.ink); if (!entry.source.ink.strokes.length) throw new TypeError('Write or draw before capturing'); draft.ink = { width: source.ink.width, height: source.ink.height, strokes: [] }; }
    const next = validateNotebook({ ...this.snapshot, entries: [...this.snapshot.entries, entry], draft });
    this.#commit({ entries: next.entries, draft: next.draft }); return entry.id;
  }
  revise(entryId, text, { origin = 'manual', provider = 'User', parentId, clearViewDraft = false } = {}) {
    if (typeof text !== 'string') throw new TypeError('Revision text required');
    const entry = this.snapshot.entries.find(item => item.id === entryId); if (!entry) throw new Error('Original entry not found');
    const parent = parentId === undefined ? entry.activeRevisionId : parentId;
    if (parent !== null && !entry.revisions.some(revision => revision.id === parent)) throw new Error('Parent revision not found');
    const revision = freeze({ id: this.#id(), text, origin, provider, parentId: parent, createdAt: this.#now() });
    const drafts = { ...this.snapshot.draft.revisions };
    const views = { ...this.snapshot.draft.views }; if (clearViewDraft) delete views[noteDraftKey(entryId, null)];
    if (origin === 'manual' && drafts[entryId]?.text === text) delete drafts[entryId];
    this.#commit({ entries: this.snapshot.entries.map(item => item.id === entryId ? freeze({ ...item, revisions: [...item.revisions, revision], activeRevisionId: revision.id }) : item), draft: freeze({ ...this.snapshot.draft, revisions: drafts, views }) }); return revision.id;
  }
  activate(entryId, revisionId) {
    const entry = this.snapshot.entries.find(item => item.id === entryId);
    if (!entry || revisionId !== null && !entry.revisions.some(revision => revision.id === revisionId)) throw new Error('Revision not found');
    this.#commit({ entries: this.snapshot.entries.map(item => item.id === entryId ? freeze({ ...item, activeRevisionId: revisionId }) : item) });
  }
  archive(entryId, archived = true) { this.#commit({ entries: this.snapshot.entries.map(item => item.id === entryId ? freeze({ ...item, archived }) : item) }); }
  keepOutput() { const book = this.snapshot; this.#commit({ outputs: [...book.outputs, freeze({ id: this.#id(), createdAt: this.#now(), text: noteOutput(book), settings: { ...book.settings }, sources: book.entries.filter(entry => !entry.archived).map(entry => ({ entryId: entry.id, revisionId: entry.activeRevisionId })) })] }); }
}
export function entryText(entry) { return entry.revisions.find(revision => revision.id === entry.activeRevisionId)?.text ?? entry.source.text ?? ''; }
export const noteDraftKey = (entryId, regionId) => JSON.stringify([entryId, regionId]);
export function visibleStrokeIndices(book, entry) {
  const moved = new Set(book.structure.cuts.filter(cut => cut.from === entry.id).flatMap(cut => cut.strokeIndices ?? []));
  return (entry.strokeIndices ?? entry.source.ink.strokes.map((_, index) => index)).filter(index => !moved.has(index));
}
const rectanglesOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export function noteOutput(book) {
  const options = settings(book.settings), markdown = options.format === 'markdown';
  const blocks = book.entries.filter(entry => !entry.archived).map(entry => {
    let body = entryText(entry);
    if (!body) body = `[${entry.kind === 'ink' ? 'Handwritten original' : `${entry.kind} original`}${entry.source.name ? `: ${entry.source.name}` : ''}]`;
    if (options.trimWhitespace) body = body.split('\n').map(line => line.trim()).join('\n').trim();
    if (options.layout !== 'paragraphs') body = body.split('\n').map(line => `${options.layout === 'checklist' ? '- [ ]' : '-'} ${line}`).join('\n');
    if (options.includeTime) body = `${entry.createdAt}\n${body}`;
    if (options.includeOriginals && entry.activeRevisionId !== null) body += `\n\n${markdown ? '**Original**' : 'Original:'}\n${entry.source.text ?? `[${entry.kind} original retained in the notebook backup]`}`;
    return body;
  });
  const body = blocks.join('\n\n');
  const values = { title: book.title, body, date: book.updatedAt, count: String(blocks.length) };
  return options.template.replace(/\{\{(title|body|date|count)\}\}/g, (_, key) => values[key]);
}
