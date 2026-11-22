/** Content relationships are notebook data, never panel-layout preferences. */
export const emptyNoteStructure = () => ({ version: 1, regions: [], links: [], sheets: [], cuts: [] });
export const sourceText = entry => entry.revisions.find(item => item.id === entry.activeRevisionId)?.text ?? entry.source.text ?? '';
export function versionText(entry, revisionId) {
  if (revisionId === null) return entry.source.text ?? '';
  const revision = entry.revisions.find(item => item.id === revisionId);
  if (!revision) throw new Error('Saved text version is missing');
  return revision.text;
}
export function noteRectangle(value) {
  if (!value || !['x', 'y', 'w', 'h'].every(key => Number.isFinite(value[key])) || value.x < 0 || value.y < 0 || value.w <= 0 || value.h <= 0 || value.x + value.w > 1.00000001 || value.y + value.h > 1.00000001) throw new TypeError('Select a nonempty area inside the note');
  return { x: value.x, y: value.y, w: value.w, h: value.h };
}
export function noteSelection(entry, selection, { historical = false } = {}) {
  if (!entry) throw new Error('Note not found');
  if (selection?.kind === 'text') {
    const { start, end, revisionId } = selection;
    if (!historical && revisionId !== entry.activeRevisionId) throw new Error('This selection is stale. Select the current content again.');
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= end || end > versionText(entry, revisionId).length) throw new TypeError('Select existing text first');
    return { kind: 'text', start, end, revisionId };
  }
  if (selection?.kind === 'rect' && ['ink', 'image'].includes(entry.kind)) return { kind: 'rect', ...noteRectangle(selection) };
  throw new TypeError('Select saved text, ink or an image');
}
export function validateNoteStructure(value, entries) {
  const result = structuredClone(value ?? emptyNoteStructure()), entryMap = new Map(entries.map(entry => [entry.id, entry]));
  if (result.version !== 1 || ['regions', 'links', 'sheets', 'cuts'].some(key => !Array.isArray(result[key]) || result[key].length > 10000)) throw new TypeError('Invalid note relationships');
  const ids = new Set(entries.map(entry => entry.id));
  const identify = item => { if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id)) throw new TypeError('Invalid or duplicate relationship ID'); ids.add(item.id); };
  const regions = new Map();
  for (const region of result.regions) {
    identify(region); const entry = entryMap.get(region.entryId);
    if (!entry || typeof region.label !== 'string' || region.label.length > 200) throw new TypeError('Invalid region source');
    if (region.selection?.kind === 'rect') noteSelection(entry, region.selection);
    else {
      const revision = region.selection?.revisionId;
      const historical = revision === null ? entry.source.text ?? '' : entry.revisions.find(item => item.id === revision)?.text;
      if (typeof historical !== 'string') throw new TypeError('Unknown region revision');
      noteSelection(entry, region.selection, { historical: true });
    }
    if (region.parentId !== null && typeof region.parentId !== 'string') throw new TypeError('Invalid region parent');
    if (region.cutIds !== undefined && (!Array.isArray(region.cutIds) || new Set(region.cutIds).size !== region.cutIds.length || region.cutIds.some(id => !result.cuts.some(cut => cut.id === id && cut.from === entry.id)))) throw new TypeError('Invalid saved region cuts');
    if (region.strokeIndices !== undefined && (entry.kind !== 'ink' || !Array.isArray(region.strokeIndices) || new Set(region.strokeIndices).size !== region.strokeIndices.length || region.strokeIndices.some(index => !Number.isInteger(index) || index < 0 || index >= entry.source.ink.strokes.length))) throw new TypeError('Invalid saved region strokes');
    regions.set(region.id, region);
  }
  for (const region of result.regions) {
    const seen = new Set([region.id]); let child = region;
    while (child.parentId !== null) {
      const parent = regions.get(child.parentId);
      if (!parent || parent.entryId !== region.entryId || seen.has(parent.id)) throw new TypeError('Invalid or cyclic note tree');
      if (child.selection.kind === parent.selection.kind && (child.selection.kind !== 'text' || child.selection.revisionId === parent.selection.revisionId)) {
        const a = parent.selection, b = child.selection;
        if (a.kind === 'text' && (b.start < a.start || b.end > a.end) || a.kind === 'rect' && (b.x < a.x - 1e-8 || b.y < a.y - 1e-8 || b.x + b.w > a.x + a.w + 1e-8 || b.y + b.h > a.y + a.h + 1e-8)) throw new TypeError('Child selection lies outside its parent');
      }
      seen.add(parent.id); child = parent;
    }
  }
  const pairs = new Set();
  for (const link of result.links) { identify(link); const pair = [link.from, link.to].sort().join('\0'); if (!entryMap.has(link.from) || !entryMap.has(link.to) || link.from === link.to || pairs.has(pair)) throw new TypeError('Invalid or duplicate note connection'); pairs.add(pair); }
  for (const sheet of result.sheets) { identify(sheet); if (typeof sheet.label !== 'string' || !sheet.label.trim() || sheet.label.length > 200 || !Array.isArray(sheet.members) || sheet.members.length < 2 || new Set(sheet.members).size !== sheet.members.length || sheet.members.some(id => !entryMap.has(id))) throw new TypeError('Choose at least two distinct notes for a sheet'); }
  for (const cut of result.cuts) {
    identify(cut); const entry = entryMap.get(cut.from);
    if (!entry || !entryMap.has(cut.to) || cut.from === cut.to || !cut.selection) throw new TypeError('Invalid cut lineage');
    noteSelection(entry, cut.selection, { historical: true });
    if (cut.strokeIndices !== undefined && (entry.kind !== 'ink' || !Array.isArray(cut.strokeIndices) || !cut.strokeIndices.length || new Set(cut.strokeIndices).size !== cut.strokeIndices.length || cut.strokeIndices.some(index => !Number.isInteger(index) || index < 0 || index >= entry.source.ink.strokes.length))) throw new TypeError('Invalid moved strokes');
  }
  return result;
}

/** Segment/rectangle intersection also catches strokes crossing with endpoints outside. */
export function touchingStroke(stroke, rect, width, height) {
  const x0 = rect.x * width, y0 = rect.y * height, x1 = (rect.x + rect.w) * width, y1 = (rect.y + rect.h) * height;
  const inside = p => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
  if (stroke.points.some(inside)) return true;
  for (let i = 1; i < stroke.points.length; i++) {
    const a = stroke.points[i - 1], b = stroke.points[i], dx = b.x - a.x, dy = b.y - a.y;
    let lo = 0, hi = 1, intersects = true;
    for (const [p, q] of [[-dx, a.x - x0], [dx, x1 - a.x], [-dy, a.y - y0], [dy, y1 - a.y]]) {
      if (p === 0) { if (q < 0) { intersects = false; break; } }
      else { const t = q / p; if (p < 0) lo = Math.max(lo, t); else hi = Math.min(hi, t); if (lo > hi) { intersects = false; break; } }
    }
    if (intersects) return true;
  }
  return false;
}
