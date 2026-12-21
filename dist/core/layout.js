import { DOCK_EDGES } from './docking.js';
export const PANEL_PLACEMENTS = Object.freeze(['floating', 'bar', ...Object.keys(DOCK_EDGES)]);
export const PANEL_EDGES = Object.freeze(['floating', ...Object.keys(DOCK_EDGES)]);

/** Clamp pixel coordinates within the owner's available canvas. */
export function clampPosition(x, y, width, height, ownerWidth, ownerHeight) {
  if (![x, y, width, height, ownerWidth, ownerHeight].every(Number.isFinite)) {
    throw new TypeError('Panel bounds require finite numbers');
  }
  return {
    x: Math.max(0, Math.min(x, ownerWidth - width)),
    y: Math.max(0, Math.min(y, ownerHeight - height - 28)),
  };
}

/** Validate persisted layout; treat storage as input, never as trusted DOM. */
export function normalizePanel(state) {
  if (!state || typeof state.id !== 'string' || !/^[a-zA-Z][\w-]{0,99}$/.test(state.id)) return null;
  return {
    id: state.id,
    title: typeof state.title === 'string' ? state.title.slice(0, 100) : 'Untitled',
    edge: PANEL_EDGES.includes(state.edge) && state.edge !== 'floating' ? state.edge : null,
    placement: state.placement === 'bar' ? 'bar' : null,
    barAlign: state.barAlign === 'end' ? 'end' : null,
    barOrder: Number.isFinite(state.barOrder) ? state.barOrder : 0,
    open: state.open === true,
    hidden: state.hidden === true,
    minimized: state.minimized === true,
    x: typeof state.x === 'string' && /^\d+(\.\d+)?(px|%)$/.test(state.x) ? state.x : null,
    y: typeof state.y === 'string' && /^\d+(\.\d+)?(px|%)$/.test(state.y) ? state.y : null,
    freeLayout: state.freeLayout === true,
    ...Object.fromEntries(['w','h'].map(key=>[key,typeof state[key]==='string'&&/^\d+(\.\d+)?(px|%)$/.test(state[key])?state[key]:null])),
    ...Object.fromEntries(['flyoutWidth','flyoutHeight'].map(key=>[key,typeof state[key]==='string'&&/^\d+(\.\d+)?px$/.test(state[key])?state[key]:null])),
    custom: state.custom === true,
    text: typeof state.text === 'string' ? state.text : '',
  };
}

/** Pack inline panels into rows without exceeding a bounded owner's width. */
export function barPositions(widths, available, { gap = 4, rowHeight = 40, inset = 8, endIndex = null } = {}) {
  if (![available, gap, rowHeight, inset, ...widths].every(value => Number.isFinite(value) && value >= 0) || rowHeight === 0) throw new TypeError('Invalid bar dimensions');
  if (endIndex !== null && (!Number.isInteger(endIndex) || endIndex < 0 || endIndex >= widths.length)) throw new TypeError('Invalid bar alignment index');
  const limit = Math.max(0, available - inset * 2), positions = new Array(widths.length);
  let x = inset, y = 0, firstRowEnd = available - inset;
  if (endIndex !== null) {
    const width = Math.min(widths[endIndex], limit);
    const endX = Math.max(inset, available - inset - width);
    positions[endIndex] = { x: endX, y: 0, width };
    firstRowEnd = endX - gap;
  }
  widths.forEach((requested, index) => {
    if (index === endIndex) return;
    const width = Math.min(requested, limit), rowEnd = y === 0 ? firstRowEnd : available - inset;
    if (x + width > rowEnd && (x > inset || y === 0 && endIndex !== null)) { x = inset; y += rowHeight; }
    positions[index] = { x, y, width }; x += width + gap;
  });
  return { positions, height: widths.length ? Math.max(...positions.map(position => position.y)) + rowHeight : rowHeight };
}
