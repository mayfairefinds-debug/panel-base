import {popover, contextMenu} from '../../atoms/overlays.js';
import {element, icon, registerIcon} from '../../atoms/ui.js';
import {button, input, field, select, toggle, slider, stepper, colorPicker} from '../../atoms/inputs.js';
import {stack, grid, divider, accordion} from '../../atoms/layout.js';
import {renderSprite, spriteSheet} from '../../core/sprites.js';
import {DRAW_TOOLS, PATTERNS, shapePoints, region, textPoints, patternPoints, stamp, strokePoints, rectIndices, selectionBounds, copyPixels, pasteCells, hexToRGBA, rgbaToHex} from '../../core/pixel-tools.js';
import {rasterCanvas, rasterPNG} from '../../platform/sprite-images.js';
import {download} from '../../platform/export.js';

// Original line icons for the ported SlippSprite tools (20×20 path data only).
const TOOL_ICONS = {
  'draw-draw': 'M4 16l1-4 8-8 3 3-8 8-4 1ZM12 5l3 3',
  'draw-erase': 'M8 16h9M3 12l7-7 6 6-5 5H7l-4-4ZM6 9l5 5',
  'draw-fill': 'M4 10l6-6 6 6-6 6-6-6ZM4 10h12M17 13c0 1.5-1 3-1 3s-1-1.5-1-3',
  'draw-select': 'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4',
  'draw-rect': 'M4 5h12v10H4Z',
  'draw-circle': 'M16 10a6 6 0 1 1-12 0a6 6 0 1 1 12 0Z',
  'draw-line': 'M4 16L16 4',
  'draw-tri': 'M10 4l7 12H3Z',
  'draw-text': 'M5 16l5-12 5 12M7 12h6',
  'draw-pattern': 'M3 3h14v14H3ZM3 8h14M3 13h14M8 3v14M13 3v14',
  'draw-wand': 'M4 16l9-9M13 3v2M16 7h-2M15.5 4.5l-1 1M17 10l-1.5-.5M10 4l.5 1.5',
  'draw-pick': 'M13 3l4 4-2 2-4-4 2-2ZM11 5l-7 7v4h4l7-7',
  'draw-duplicate': 'M7 7h9v9H7ZM4 13V4h9',
  'draw-clear': 'M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10',
  'draw-undo': 'M7 5L3 9l4 4M3 9h9a5 5 0 0 1 0 10h-2',
  'draw-redo': 'M13 5l4 4-4 4M17 9H8a5 5 0 0 0 0 10h2',
  'draw-save': 'M4 3h10l3 3v11H4ZM7 3v5h6V3M7 17v-5h7v5',
  'draw-zoom-in': 'M14 8.5a5.5 5.5 0 1 1-11 0a5.5 5.5 0 1 1 11 0ZM12.5 12.5L17 17M8.5 6v5M6 8.5h5',
  'draw-zoom-out': 'M14 8.5a5.5 5.5 0 1 1-11 0a5.5 5.5 0 1 1 11 0ZM12.5 12.5L17 17M6 8.5h5',
  'draw-fit': 'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4M7 7h6v6H7Z',
  'draw-rotate': 'M15 4v4h-4M15 8a6 6 0 1 0 1 5',
  'draw-flip-h': 'M10 3v14M8 6L3 14h5ZM12 6l5 8h-5Z',
  'draw-more': 'M4 10h.01M10 10h.01M16 10h.01M3 10a1 1 0 1 0 2 0a1 1 0 1 0-2 0M9 10a1 1 0 1 0 2 0a1 1 0 1 0-2 0M15 10a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
  'draw-flip-v': 'M3 10h14M6 8l8-5v5ZM6 12l8 5v-5Z',
};
for (const [name, path] of Object.entries(TOOL_ICONS)) registerIcon(name, path);

const SWATCHES = ['#0a0a0a', '#44aaff', '#ff3366', '#c8ff00', '#ffaa00', '#00cc88', '#cc44ff', '#ffffff', '#000000', '#666666', '#cccccc', '#996633', '#ff99cc', '#3399ff', '#33cc33', '#ffcc00'];
const editableTarget = target => target instanceof Element && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * Draw content for one sprite draft. Each section mounts into its own panel (Canvas, Tools, Color,
 * Layers, Animation). Buttons are display only: each calls a ported function from core/pixel-tools.js
 * and commits through the draft's explicit edit/undo/save boundary.
 */
export function createDrawWorkspace({session, onDuplicate}) {
  const controller = new AbortController();
  const {signal} = controller;
  let state = session.snapshot, active = state.document.frames[0].id, activeLayer = state.document.layers?.at(-1)?.id ?? null;
  let disposed = false, playTimer = null, time = 0;
  let activeTool = 'draw', anchor = null, gesture = null, hover = null;
  let selection = null;            // sorted pixel indices, or null
  let clipboard = null, carrying = false;

  const status = element('output', {role: 'status', 'aria-live': 'polite'});
  const say = message => { if (!disposed) status.textContent = message; };
  const run = fn => { if (disposed) return false; try { fn(); return true; } catch (e) { say(e.message); return false; } };
  const edit = op => session.edit(state.target, op);
  const doc = () => state.document;
  const layerId = () => { const d = doc(); if (!d.layers) return undefined; return d.layers.some(l => l.id === activeLayer) ? activeLayer : d.layers.at(-1).id; };
  const plane = () => { const d = doc(), f = d.frames.find(x => x.id === active); return d.layers ? f.layers[d.layers.findIndex(l => l.id === layerId())] : f.pixels; };
  const rgba = () => hexToRGBA(color.value);
  const writeCells = (indices, value, message) => {
    if (!indices.length) return false;
    return run(() => { edit({type: 'set-pixels', frameId: active, layerId: layerId(), cells: indices.map(i => [i, value])}); if (message) say(message); });
  };

  // --- Canvas header: name, resolution, grid, duplicate, clear (owner notes: "nothing else in it") ---
  const headerName = element('span', {className: 'draw-header-name'});
  let sizeTarget = state.target;
  const sizeWidth = input({'data-atom': 'input', type: 'number', min: 1, max: 256, required: true, 'aria-label': 'Canvas width'});
  const sizeHeight = input({'data-atom': 'input', type: 'number', min: 1, max: 256, required: true, 'aria-label': 'Canvas height'});
  const sizeStatus = element('output', {role: 'status', 'aria-live': 'polite'});
  const sizeButton = button('', {'data-atom': 'button', className: 'draw-size-button', onClick: () => { sizeTarget = state.target; sizeWidth.value = doc().width; sizeHeight.value = doc().height; sizeStatus.textContent = ''; }});
  const sizeForm = element('form', {}, [field('Width (pixels)', sizeWidth), field('Height (pixels)', sizeHeight), element('p', {}, 'Existing pixels stay at the top left. Painted pixels are never silently cropped.'), button('Apply size', {'data-atom': 'button', 'data-variant': 'primary', type: 'submit'}), sizeStatus]);
  const sizePopover = popover(sizeButton, sizeForm, {label: 'Canvas dimensions'}); sizePopover.node.className = 'draw-size-popover'; sizePopover.node.dataset.atom = 'surface';
  sizeForm.addEventListener('submit', event => { event.preventDefault(); if (!sizeForm.reportValidity()) return; try { session.edit(sizeTarget, {type: 'resize', width: Number(sizeWidth.value), height: Number(sizeHeight.value)}); selection = null; sizePopover.hide(); } catch (error) { sizeStatus.textContent = error.message; } }, {signal});
  // Compact header controls: icon atoms with accessible names so a 16×16 window still fits them.
  const gridInput = {checked: true};
  const gridButton = button([icon('grid')], {'data-atom': 'button', className: 'draw-header-icon', 'aria-label': 'Pixel grid', title: 'Pixel grid', 'aria-pressed': 'true', onClick: () => { gridInput.checked = !gridInput.checked; gridButton.setAttribute('aria-pressed', String(gridInput.checked)); renderCanvas(); }});
  const duplicateButton = button([icon('draw-duplicate')], {'data-atom': 'button', className: 'draw-header-icon', 'aria-label': 'Duplicate', title: 'Duplicate: open a copy of this sprite as a new canvas', onClick: () => { if (!onDuplicate) { say('Duplicate needs the Draw configuration.'); return; } Promise.resolve(onDuplicate(doc())).catch(e => say('Not duplicated: ' + e.message)); }});
  let clearArmed = false;
  const disarm = () => { clearArmed = false; clearButton.setAttribute('aria-label', 'Clear layer'); clearButton.title = 'Clear this layer on this frame (click twice)'; clearButton.dataset.variant = 'default'; };
  const clearButton = button([icon('draw-clear')], {'data-atom': 'button', className: 'draw-header-icon', 'aria-label': 'Clear layer', title: 'Clear this layer on this frame (click twice)', onClick: () => {
    if (!clearArmed) { clearArmed = true; clearButton.setAttribute('aria-label', 'Confirm clear layer'); clearButton.title = 'Click again to clear'; clearButton.dataset.variant = 'danger'; say('Click Clear again to clear this layer.'); setTimeout(disarm, 3000); return; }
    disarm();
    const p = plane(); writeCells(p.map((v, i) => v ? i : -1).filter(i => i >= 0), 0, 'Layer cleared on this frame. Undo restores it.');
  }});
  const iconButton = (name, label, onClick, attrs = {}) => button([icon(name)], {'data-atom': 'button', className: 'draw-header-icon', 'aria-label': label, title: label, onClick, ...attrs});
  const undo = iconButton('draw-undo', 'Undo', () => run(() => session.undo(state.target)), {title: 'Undo (Ctrl+Z)'});
  const redo = iconButton('draw-redo', 'Redo', () => run(() => session.redo(state.target)), {title: 'Redo (Ctrl+Y)'});
  function saveDraft() { if (!disposed) session.save(state.target).catch(e => say(e.message)); }
  const save = iconButton('draw-save', 'Save', saveDraft, {title: 'Save a new version (Ctrl+S)'});
  const zoomBy = factor => { const current = view?.scale ?? zoomLevel; zoomLevel = Math.max(1, Math.min(64, Math.round(current * factor))); fitArtwork = false; renderCanvas(); };
  const zoomIn = iconButton('draw-zoom-in', 'Zoom in', () => zoomBy(1.5));
  const zoomOut = iconButton('draw-zoom-out', 'Zoom out', () => zoomBy(1 / 1.5));
  const fitButton = iconButton('draw-fit', 'Fit artwork', () => { fitArtwork = true; viewport.scrollTo(0, 0); renderCanvas(); });
  const transforms = [['rotate', 'Rotate 90°', 'draw-rotate'], ['flip-h', 'Flip horizontal', 'draw-flip-h'], ['flip-v', 'Flip vertical', 'draw-flip-v']].map(([t, label, name]) => iconButton(name, label, () => { selection = null; run(() => edit({type: 'transform', transform: t})); }));
  const sep = () => element('span', {className: 'draw-header-sep', 'aria-hidden': 'true'});
  // Header controls in priority order; whatever does not fit the window moves into the "More" popover.
  const headerItems = [sep(), undo, redo, save, sep(), zoomOut, zoomIn, fitButton, sep(), ...transforms, sep(), gridButton, duplicateButton, clearButton];
  const overflowRow = element('div', {className: 'draw-header-overflow'});
  const moreButton = iconButton('draw-more', 'More canvas actions', () => {});
  const morePopover = popover(moreButton, overflowRow, {label: 'More canvas actions'}); morePopover.node.className = 'draw-size-popover draw-more-popover'; morePopover.node.dataset.atom = 'surface';
  const header = element('div', {className: 'draw-canvas-header'}, [sizeButton, ...headerItems, moreButton]);
  function fitHeader() {
    if (disposed || !header.isConnected || !header.clientWidth) return;
    const fits = () => header.scrollWidth <= header.clientWidth + 1;
    for (const item of headerItems) header.insertBefore(item, moreButton);
    moreButton.hidden = true;
    if (fits()) { morePopover.hide(); return; }
    moreButton.hidden = false;
    for (let i = headerItems.length - 1; i >= 0 && !fits(); i--) overflowRow.prepend(headerItems[i]);
    moreButton.hidden = !overflowRow.querySelector('button');
  }
  const headerObserver = new ResizeObserver(() => requestAnimationFrame(fitHeader)); headerObserver.observe(header);

  // --- Tools: one atom button per registered tool; the button only selects which function runs ---
  const textInput = input({'data-atom': 'input', value: 'Hello', maxlength: 200, 'aria-label': 'Text to stamp'});
  const pattern = select(PATTERNS.map(p => ({value: p.id, label: p.label})), {'data-atom': 'select', value: 'checker', label: 'Pattern'});
  const textOptions = field('Text', textInput), patternOptions = field('Pattern', pattern);
  const toolButtons = DRAW_TOOLS.map(t => {
    const b = button([icon('draw-' + t.id)], {'data-atom': 'button', 'data-tool': t.id, className: 'draw-tool-button', title: t.title + ' (' + t.key.toUpperCase() + ')', 'aria-label': t.title, 'aria-keyshortcuts': t.key.toUpperCase(), onClick: () => setTool(t.id)});
    return b;
  });
  function setTool(id) {
    if (!DRAW_TOOLS.some(t => t.id === id)) return;
    activeTool = id; anchor = null; gesture = null; if (carrying) { carrying = false; }
    for (const b of toolButtons) { const on = b.dataset.tool === id; b.setAttribute('aria-pressed', String(on)); b.dataset.variant = on ? 'primary' : 'default'; }
    textOptions.hidden = id !== 'text'; patternOptions.hidden = id !== 'pattern';
    renderCanvas();
  }

  // --- Canvas surface ---
  let zoomLevel = 12;
  const canvas = element('canvas', {'aria-label': 'Pixel artwork', tabIndex: 0, style: {imageRendering: 'pixelated', touchAction: 'none', maxWidth: 'none', display: 'block', cursor: 'crosshair'}});
  const viewport = element('div', {className: 'draw-surface', style: {overflow: 'auto', width: '100%', height: '100%', minHeight: '0'}}, canvas);
  let fitArtwork = true, view = null;
  const checker = element('canvas', {width: 24, height: 24}), checkerContext = checker.getContext('2d');
  checkerContext.fillStyle = '#c4c9cc'; checkerContext.fillRect(0, 0, 24, 24);
  checkerContext.fillStyle = '#969da2'; checkerContext.fillRect(0, 0, 12, 12); checkerContext.fillRect(12, 12, 12, 12);
  const canvasTitle = element('p', {className: 'draw-canvas-title'});
  const onion = toggle('Onion skin', {'data-atom': 'toggle'});
  const onionInput = onion.querySelector('input');

  /** Preview cells for the gesture in progress (not yet committed). */
  function previewCells() {
    const d = doc(), w = d.width, h = d.height, size = Number(brushSize.value);
    if (carrying && clipboard && hover) return {cells: pasteCells(clipboard, hover.x, hover.y, w, h), kind: 'paste'};
    if (gesture?.kind === 'stroke') return {indices: stamp(strokePoints(gesture.points), size, w, h), kind: activeTool};
    if (gesture?.kind === 'shape' && gesture.end) return {indices: stamp(shapePoints(activeTool, gesture.start, gesture.end, {shift: gesture.shift}), size, w, h), kind: 'shape'};
    if (gesture?.kind === 'select' && gesture.end) return {selection: rectIndices(gesture.start, gesture.end, w, h)};
    if (activeTool === 'text' && hover && textInput.value) return {indices: stamp(textPoints(textInput.value, hover.x, hover.y), 1, w, h), kind: 'text'};
    return null;
  }
  function outline(context, indices, w, scale, x0, y0) {
    const set = new Set(indices);
    context.save(); context.lineWidth = 1; context.strokeStyle = '#44aaff'; context.setLineDash([3, 2]);
    context.beginPath();
    for (const i of indices) {
      const x = i % w, y = Math.floor(i / w), px = x0 + x * scale, py = y0 + y * scale;
      if (!set.has(i - w) || y === 0) { context.moveTo(px, py + .5); context.lineTo(px + scale, py + .5); }
      if (!set.has(i + w)) { context.moveTo(px, py + scale - .5); context.lineTo(px + scale, py + scale - .5); }
      if (x === 0 || !set.has(i - 1)) { context.moveTo(px + .5, py); context.lineTo(px + .5, py + scale); }
      if (x === w - 1 || !set.has(i + 1)) { context.moveTo(px + scale - .5, py); context.lineTo(px + scale - .5, py + scale); }
    }
    context.stroke(); context.restore();
  }
  // Presentation projection only: document pixels and exports keep their dimensions.
  function renderCanvas(document = doc()) {
    if (disposed) return;
    const availableWidth = viewport.clientWidth, availableHeight = viewport.clientHeight;
    if (!availableWidth || !availableHeight) return;
    const scale = fitArtwork ? Math.min(availableWidth / document.width, availableHeight / document.height) : zoomLevel;
    const width = Math.max(availableWidth, document.width * scale), height = Math.max(availableHeight, document.height * scale);
    const x = (width - document.width * scale) / 2, y = (height - document.height * scale) / 2, W = document.width * scale, H = document.height * scale;
    const ratio = Math.min(window.devicePixelRatio || 1, 4096 / width, 4096 / height);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
    const context = canvas.getContext('2d'); context.setTransform(ratio, 0, 0, ratio, 0, 0); context.imageSmoothingEnabled = false;
    context.fillStyle = context.createPattern(checker, 'repeat'); context.fillRect(x, y, W, H);
    const index = document.frames.findIndex(f => f.id === active);
    if (onionInput.checked && index > 0) { context.globalAlpha = .3; context.drawImage(rasterCanvas(renderSprite(document, {frameId: document.frames[index - 1].id})), x, y, W, H); context.globalAlpha = 1; }
    context.drawImage(rasterCanvas(renderSprite(document, {frameId: active})), x, y, W, H);
    const preview = previewCells();
    if (preview?.indices || preview?.cells) {
      const cells = preview.cells ?? preview.indices.map(i => [i, activeTool === 'erase' ? null : rgba()]);
      for (const [i, v] of cells) {
        context.fillStyle = v === null ? 'rgba(255,255,255,.55)' : rgbaToHex(v); context.globalAlpha = v === null ? 1 : .75;
        context.fillRect(x + (i % document.width) * scale, y + Math.floor(i / document.width) * scale, scale, scale);
      }
      context.globalAlpha = 1;
    }
    if (gridInput.checked && scale >= 6) {
      context.save(); context.strokeStyle = 'rgba(0,0,0,.18)'; context.lineWidth = 1; context.beginPath();
      for (let c = 1; c < document.width; c++) { const px = Math.round(x + c * scale) + .5; context.moveTo(px, y); context.lineTo(px, y + H); }
      for (let r = 1; r < document.height; r++) { const py = Math.round(y + r * scale) + .5; context.moveTo(x, py); context.lineTo(x + W, py); }
      context.stroke(); context.restore();
    }
    const shown = preview?.selection ?? selection;
    if (shown?.length) outline(context, shown, document.width, scale, x, y);
    view = {x, y, width, height, scale};
  }
  const coordinate = (e, {clamp = false} = {}) => {
    if (!view) return null;
    const rect = canvas.getBoundingClientRect(), d = doc();
    let x = Math.floor(((e.clientX - rect.left) / rect.width * view.width - view.x) / view.scale);
    let y = Math.floor(((e.clientY - rect.top) / rect.height * view.height - view.y) / view.scale);
    if (clamp) { x = Math.max(0, Math.min(d.width - 1, x)); y = Math.max(0, Math.min(d.height - 1, y)); }
    else if (x < 0 || y < 0 || x >= d.width || y >= d.height) return null;
    return {x, y};
  };

  // --- Tool functions (each button/shortcut resolves to one of these) ---
  const inSelection = i => selection?.includes(i);
  function clickTool(point, {ctrl = false} = {}) {
    const d = doc(), w = d.width, h = d.height, i = point.y * w + point.x;
    if (activeTool === 'fill') {
      const cells = selection && inSelection(i) ? selection : region(plane(), w, h, point.x, point.y);
      return writeCells(cells, rgba(), 'Filled ' + cells.length + ' pixels.');
    }
    if (activeTool === 'wand') {
      const picked = region(plane(), w, h, point.x, point.y);
      selection = ctrl && selection ? [...new Set([...selection, ...picked])].sort((a, b) => a - b) : picked;
      selectionChanged(); return true;
    }
    if (activeTool === 'text') return writeCells(stamp(textPoints(textInput.value, point.x, point.y), 1, w, h), rgba(), 'Text stamped.');
    if (activeTool === 'pattern') {
      const all = stamp(patternPoints(pattern.value, w, h), 1, w, h);
      return writeCells(selection ? all.filter(inSelection) : all, rgba(), 'Pattern applied' + (selection ? ' inside the selection.' : '.'));
    }
    if (activeTool === 'pick') {
      const v = d.frames.find(f => f.id === active).pixels[i];
      if (!v) { say('That pixel is transparent.'); return false; }
      setColor(rgbaToHex(v)); say('Picked ' + color.value + '.'); return true;
    }
    if (activeTool === 'draw' || activeTool === 'erase') return writeCells(stamp([point], Number(brushSize.value), w, h), activeTool === 'erase' ? 0 : rgba());
    return false;
  }
  function selectionChanged() {
    const b = selection && selectionBounds(selection, doc().width);
    selectionInfo.textContent = b ? b.width + ' × ' + b.height + ' at ' + b.x + ', ' + b.y + ' · ' + selection.length + ' px' : 'No selection';
    partFromSelection.disabled = !selection || state.saving;
    drawSelectionPreview();
    renderCanvas();
  }
  function copySelection({cut = false} = {}) {
    const d = doc(), clip = copyPixels(plane(), d.width, d.height, selection);
    if (!clip) { say('Nothing to copy: the selection is transparent.'); return; }
    clipboard = clip; carrying = true;
    if (cut) writeCells(selection ?? plane().map((_, i) => i), 0);
    say((cut ? 'Cut ' : 'Copied ') + clip.pixels.length + ' pixels. Click the canvas to place them; Esc cancels.');
    renderCanvas();
  }
  function paste() { if (!clipboard) { say('Copy a selection first (Ctrl+C).'); return; } carrying = true; say('Click the canvas to place the copied pixels; Esc cancels.'); renderCanvas(); }
  function deleteSelection() { if (selection) writeCells(selection, 0, 'Selection cleared.'); }
  function cancel() { const had = gesture || anchor || carrying || selection; gesture = null; anchor = null; carrying = false; selection = null; selectionChanged(); if (had) say('Cancelled.'); return Boolean(had); }

  canvas.addEventListener('contextmenu', e => { if (gesture || carrying) e.preventDefault(); }, {signal});
  canvas.addEventListener('pointerdown', e => {
    if (gesture || disposed || e.button !== 0 || state.saving) return;
    const point = coordinate(e); if (!point) return;
    e.preventDefault(); canvas.focus();
    const d = doc();
    if (carrying && clipboard) { run(() => { const cells = pasteCells(clipboard, point.x, point.y, d.width, d.height); if (cells.length) edit({type: 'set-pixels', frameId: active, layerId: layerId(), cells}); }); carrying = false; say('Placed. Ctrl+V places another copy.'); renderCanvas(); return; }
    const tool = DRAW_TOOLS.find(t => t.id === activeTool);
    if (tool.kind === 'stroke') gesture = {kind: 'stroke', pointerId: e.pointerId, target: state.target, frameId: active, points: [point]};
    else if (tool.kind === 'shape') gesture = {kind: 'shape', pointerId: e.pointerId, target: state.target, start: point, end: point, shift: e.shiftKey};
    else if (activeTool === 'select') {
      if (e.ctrlKey || e.metaKey) { const i = point.y * d.width + point.x, set = new Set(selection ?? []); set.has(i) ? set.delete(i) : set.add(i); selection = set.size ? [...set].sort((a, b) => a - b) : null; selectionChanged(); return; }
      gesture = {kind: 'select', pointerId: e.pointerId, target: state.target, start: point, end: point};
    } else { clickTool(point, {ctrl: e.ctrlKey || e.metaKey}); return; }
    try { canvas.setPointerCapture(e.pointerId); } catch {} renderCanvas();
  }, {signal});
  canvas.addEventListener('pointermove', e => {
    if (gesture && gesture.pointerId === e.pointerId) {
      const point = coordinate(e, {clamp: true});
      if (gesture.kind === 'stroke') { const last = gesture.points.at(-1); if (last.x === point.x && last.y === point.y) return; if (gesture.points.length >= 4096) return; gesture.points.push(point); }
      else { gesture.end = point; gesture.shift = e.shiftKey; }
      renderCanvas(); return;
    }
    if (carrying || activeTool === 'text') { const point = coordinate(e); if (point?.x !== hover?.x || point?.y !== hover?.y) { hover = point; renderCanvas(); } }
  }, {signal});
  canvas.addEventListener('pointerleave', () => { if (!gesture && hover) { hover = null; renderCanvas(); } }, {signal});
  canvas.addEventListener('pointerup', e => {
    if (!gesture || gesture.pointerId !== e.pointerId) return;
    const g = gesture, d = doc(); gesture = null;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (g.target !== state.target) { renderCanvas(); return; }
    if (g.kind === 'stroke') writeCells(stamp(strokePoints(g.points), Number(brushSize.value), d.width, d.height), activeTool === 'erase' ? 0 : rgba());
    else if (g.kind === 'shape') writeCells(stamp(shapePoints(activeTool, g.start, g.end, {shift: g.shift}), Number(brushSize.value), d.width, d.height), rgba());
    else if (g.kind === 'select') { selection = rectIndices(g.start, g.end, d.width, d.height); selectionChanged(); return; }
    renderCanvas();
  }, {signal});
  canvas.addEventListener('pointercancel', () => { gesture = null; renderCanvas(); }, {signal});

  /** Keyboard map from SlippSprite (D,E,F,S,R,C,L,T,A,P,W + I pick), plus undo/copy/paste/nudge. Returns true when handled. */
  function handleKey(e) {
    if (disposed || editableTarget(e.target)) return false;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === 'z') { run(() => e.shiftKey ? session.redo(state.target) : session.undo(state.target)); return true; }
    if (mod && k === 'y') { run(() => session.redo(state.target)); return true; }
    if (mod && k === 'c') { copySelection(); return true; }
    if (mod && k === 'x') { copySelection({cut: true}); return true; }
    if (mod && k === 'v') { paste(); return true; }
    if (mod && k === 'a') { const d = doc(); selection = rectIndices({x: 0, y: 0}, {x: d.width - 1, y: d.height - 1}, d.width, d.height); selectionChanged(); return true; }
    if (mod && k === 's') { saveDraft(); return true; }
    if (mod || e.altKey) return false;
    if (k === 'escape') return cancel();
    if ((k === 'delete' || k === 'backspace') && selection) { deleteSelection(); return true; }
    const arrows = {arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1]};
    if (arrows[k]) { const [dx, dy] = arrows[k]; run(() => edit({type: 'shift', frameId: active, layerId: layerId(), dx, dy})); return true; }
    const tool = DRAW_TOOLS.find(t => t.key === k);
    if (tool) { setTool(tool.id); say(tool.title + ' tool.'); return true; }
    return false;
  }
  canvas.addEventListener('keydown', e => { if (handleKey(e)) { e.preventDefault(); e.stopPropagation(); } }, {signal});
  onionInput.addEventListener('change', () => renderCanvas(), {signal});
  textInput.addEventListener('input', () => renderCanvas(), {signal});

  // Keyboard-only alternative: choose a pixel and apply the active tool (shapes take two applies).
  const xStepper = stepper({'data-atom': 'input', value: 0, min: 0, label: 'Pixel X'}), xInput = xStepper.querySelector('input');
  const yStepper = stepper({'data-atom': 'input', value: 0, min: 0, label: 'Pixel Y'}), yInput = yStepper.querySelector('input');
  function applyAtCursor() {
    const point = {x: Number(xInput.value), y: Number(yInput.value)}, d = doc();
    if (point.x < 0 || point.y < 0 || point.x >= d.width || point.y >= d.height) { say('Pixel outside the canvas.'); return; }
    const tool = DRAW_TOOLS.find(t => t.id === activeTool);
    if (tool.kind === 'shape' || activeTool === 'select') {
      if (!anchor) { anchor = {point, target: state.target}; say('Start set at ' + point.x + ', ' + point.y + '; choose the end pixel and apply again.'); return; }
      const start = anchor.point; anchor = null;
      if (activeTool === 'select') { selection = rectIndices(start, point, d.width, d.height); selectionChanged(); return; }
      writeCells(stamp(shapePoints(activeTool, start, point), Number(brushSize.value), d.width, d.height), rgba()); return;
    }
    clickTool(point);
  }

  // --- Selection panel: shows what is selected (actions are hotkeys: Ctrl+C/X/V/A, Delete, Esc) ---
  const selectionInfo = element('p', {}, 'No selection');
  const selectionPreview = element('canvas', {'aria-label': 'Selected pixels', style: {imageRendering: 'pixelated', maxWidth: '100%', display: 'none', background: 'repeating-conic-gradient(#c4c9cc 0 25%,#969da2 0 50%) 0 0/10px 10px'}});
  const selectionHint = element('p', {className: 'draw-hint'}, 'Ctrl+C copy · Ctrl+X cut · Ctrl+V paste · Delete clear · Ctrl+A all · Esc deselect');
  function drawSelectionPreview() {
    const d = doc(), clip = selection && copyPixels(plane(), d.width, d.height, selection);
    if (!clip) { selectionPreview.style.display = 'none'; return; }
    selectionPreview.width = clip.width; selectionPreview.height = clip.height;
    const context = selectionPreview.getContext('2d'), image = context.createImageData(clip.width, clip.height);
    for (const {dx, dy, v} of clip.pixels) { const o = (dy * clip.width + dx) * 4; image.data[o] = v >>> 24; image.data[o + 1] = v >>> 16 & 255; image.data[o + 2] = v >>> 8 & 255; image.data[o + 3] = v & 255; }
    context.putImageData(image, 0, 0);
    const scale = Math.max(1, Math.floor(160 / Math.max(clip.width, clip.height)));
    Object.assign(selectionPreview.style, {display: 'block', width: clip.width * scale + 'px', height: clip.height * scale + 'px'});
  }

  // --- Color panel ---
  const color = colorPicker({'data-atom': 'input', value: '#ff3366', label: 'Pixel color'});
  const brushSize = slider({'data-atom': 'input', value: 1, min: 1, max: 16, label: 'Brush size'});
  const brushReadout = element('output', {}, '1 px');
  brushSize.addEventListener('input', () => { brushReadout.textContent = brushSize.value + ' px'; }, {signal});
  const hex = element('output', {'aria-label': 'Hex color'}, '#ff3366');
  color.addEventListener('input', () => { hex.textContent = color.value; renderCanvas(); }, {signal});
  const setColor = c => { color.value = c; hex.textContent = c; renderCanvas(); };
  const swatchGrid = grid(SWATCHES.map(c => button('', {'data-atom': 'button', className: 'draw-swatch', onClick: () => setColor(c), style: {width: '24px', height: '24px', background: c, padding: '0', borderRadius: '4px', border: '1px solid var(--border,#ccc)'}, 'aria-label': 'Color ' + c, title: c})), {min: '28px'});
  const eyedropper = button('Pick from canvas', {'data-atom': 'button', title: 'Pick color tool (I)', onClick: () => { setTool('pick'); say('Click a pixel on the canvas to pick its color.'); }});

  // --- Layers panel (compact, Adobe-style) ---
  const layerList = element('div', {className: 'draw-layer-list', role: 'list', 'aria-label': 'Layers'});
  const layerOp = (op, message) => run(() => { edit(op); if (message) say(message); });
  const layerContextMenus = [];
  function startRename(row, l) {
    const nameEl = row.querySelector('.draw-layer-name');
    if (!nameEl || nameEl.isContentEditable) return;
    nameEl.contentEditable = 'plaintext-only'; nameEl.focus();
    const range = document.createRange(); range.selectNodeContents(nameEl); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
    const commit = () => { nameEl.contentEditable = 'false'; const name = nameEl.textContent.trim(); if (name && name !== l.name) layerOp({type: 'rename-layer', layerId: l.id ?? 'layer-1', name: name.slice(0, 120)}); else renderAll(state); };
    nameEl.addEventListener('blur', commit, {once: true});
    nameEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); } if (e.key === 'Escape') { nameEl.textContent = l.name; nameEl.blur(); } }, {signal});
  }
  function renderLayers(d) {
    for (const cm of layerContextMenus) cm.dispose(); layerContextMenus.length = 0;
    const rows = d.layers ?? [{id: null, name: 'Layer 1', visible: true}], current = layerId() ?? null;
    layerList.replaceChildren(...[...rows].reverse().map(l => {
      const show = input({type: 'checkbox', 'data-atom': 'input', className: 'draw-layer-eye', style: {flex: 'none', width: '14px', height: '14px', margin: '0'}, checked: l.visible, 'aria-label': 'Show ' + l.name, disabled: !d.layers || state.saving});
      show.checked = l.visible;
      show.addEventListener('change', () => layerOp({type: 'layer-visibility', layerId: l.id, visible: show.checked}));
      const active = l.id === current;
      const nameEl = element('span', {className: 'draw-layer-name', style: {flex: '1', minWidth: '0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'default', fontSize: '12px', lineHeight: '20px', padding: '0 4px', borderRadius: '3px', outline: 'none'}}, l.name);
      const row = element('div', {role: 'listitem', className: 'draw-layer-row' + (active ? ' active' : ''), style: {display: 'flex', gap: '4px', alignItems: 'center', padding: '2px 6px', cursor: 'pointer', borderRadius: '3px', background: active ? 'var(--surface-active, rgba(68,170,255,.15))' : 'transparent', borderLeft: active ? '2px solid var(--accent, #44aaff)' : '2px solid transparent'}}, [show, nameEl]);
      row.addEventListener('click', e => { if (e.target === show || nameEl.isContentEditable || l.id === (layerId() ?? null)) return; /* re-rendering the active row would detach it mid double-click */ activeLayer = l.id; renderAll(state); });
      nameEl.addEventListener('dblclick', () => startRename(row, l));
      const cm = contextMenu(row, [
        {label: 'Rename', action: () => startRename(row, l)},
        {label: 'Duplicate', action: () => { const id = 'layer-' + crypto.randomUUID().slice(0, 8), at = d.layers ? d.layers.findIndex(x => x.id === l.id) + 1 : 1; if (layerOp({type: 'add-layer', id, name: l.name + ' copy', index: at, copyFrom: l.id})) { activeLayer = id; renderAll(state); } }},
        {label: 'Delete', action: () => layerOp({type: 'delete-layer', layerId: l.id}, 'Layer deleted. Undo restores it.'), disabled: !d.layers || d.layers.length < 2},
        {label: 'Merge down', action: () => layerOp({type: 'merge-layer-down', layerId: l.id}), disabled: !d.layers || d.layers.findIndex(x => x.id === l.id) === 0},
      ]);
      layerContextMenus.push(cm);
      return row;
    }));
    const single = !d.layers || d.layers.length < 2, index = d.layers ? d.layers.findIndex(l => l.id === current) : 0;
    layerAddBtn.disabled = (d.layers?.length ?? 1) >= 8 || state.saving;
    layerUpBtn.disabled = single || index === d.layers.length - 1 || state.saving;
    layerDownBtn.disabled = single || index === 0 || state.saving;
  }
  const layerAddBtn = button([icon('plus')], {'data-atom': 'button', className: 'draw-layer-action', 'aria-label': 'Add layer', title: 'Add layer', onClick: () => { const id = 'layer-' + crypto.randomUUID().slice(0, 8), d = doc(), at = d.layers ? d.layers.findIndex(l => l.id === layerId()) + 1 : 1; if (layerOp({type: 'add-layer', id, name: 'Layer ' + ((d.layers?.length ?? 1) + 1), index: at})) { activeLayer = id; renderAll(state); } }});
  const layerUpBtn = button([icon('chevron-up')], {'data-atom': 'button', className: 'draw-layer-action', 'aria-label': 'Move up', title: 'Move up', onClick: () => { const d = doc(), i = d.layers.findIndex(l => l.id === layerId()); layerOp({type: 'move-layer', layerId: layerId(), index: Math.min(d.layers.length - 1, i + 1)}); }});
  const layerDownBtn = button([icon('chevron-down')], {'data-atom': 'button', className: 'draw-layer-action', 'aria-label': 'Move down', title: 'Move down', onClick: () => { const d = doc(), i = d.layers.findIndex(l => l.id === layerId()); layerOp({type: 'move-layer', layerId: layerId(), index: Math.max(0, i - 1)}); }});
  registerIcon('plus', 'M10 4v12M4 10h12');
  registerIcon('chevron-up', 'M5 13l5-5 5 5');
  registerIcon('chevron-down', 'M5 7l5 5 5-5');

  // --- Animation panel: frame strip, playback, onion skin; part animation under Advanced ---
  const strip = element('div', {className: 'draw-frame-strip', role: 'listbox', 'aria-label': 'Frames', style: {display: 'flex', gap: '6px', overflowX: 'auto', padding: '4px 2px'}});
  const durationStepper = stepper({'data-atom': 'input', value: 100, min: 1, max: 60000, label: 'Frame duration ms'}), durationInput = durationStepper.querySelector('input');
  const fps = select([1, 2, 4, 6, 8, 10, 12, 15, 20, 24, 30].map(v => ({value: String(v), label: v + ' fps'})), {'data-atom': 'select', value: '8', label: 'Frames per second'});
  const frameIndex = () => doc().frames.findIndex(f => f.id === active);
  const addFrame = button('Add frame', {'data-atom': 'button', title: 'Copy this frame after it', onClick: () => { const id = crypto.randomUUID(); if (run(() => edit({type: 'add-frame', id, copyFrom: active, duration: Number(durationInput.value), index: frameIndex() + 1}))) { active = id; renderAll(state); } }});
  const blankFrame = button('Blank frame', {'data-atom': 'button', onClick: () => { const id = crypto.randomUUID(); if (run(() => edit({type: 'add-frame', id, duration: Number(durationInput.value), index: frameIndex() + 1}))) { active = id; renderAll(state); } }});
  const removeFrame = button('Remove frame', {'data-atom': 'button', onClick: () => run(() => edit({type: 'delete-frame', frameId: active}))});
  const moveEarlier = button('←', {'data-atom': 'button', 'aria-label': 'Move earlier', title: 'Move earlier in the animation', onClick: () => run(() => edit({type: 'move-frame', frameId: active, index: Math.max(0, frameIndex() - 1)}))});
  const moveLater = button('→', {'data-atom': 'button', 'aria-label': 'Move later', title: 'Move later in the animation', onClick: () => run(() => edit({type: 'move-frame', frameId: active, index: Math.min(doc().frames.length - 1, frameIndex() + 1)}))});
  const setDuration = button('Set duration', {'data-atom': 'button', onClick: () => run(() => edit({type: 'frame-duration', frameId: active, duration: Number(durationInput.value)}))});
  const applyFps = button('Apply fps to all frames', {'data-atom': 'button', onClick: () => run(() => { const ms = Math.round(1000 / Number(fps.value)); edit({type: 'all-frame-durations', duration: ms}); say('Every frame now lasts ' + ms + ' ms.'); })});
  function renderStrip(d) {
    strip.replaceChildren(...d.frames.map((f, i) => {
      const picture = rasterCanvas(renderSprite(d, {frameId: f.id})), scale = Math.max(1, Math.floor(48 / Math.max(d.width, d.height)));
      Object.assign(picture.style, {width: d.width * scale + 'px', height: d.height * scale + 'px', imageRendering: 'pixelated', display: 'block', background: 'repeating-conic-gradient(#c4c9cc 0 25%,#969da2 0 50%) 0 0/8px 8px'});
      const b = button([picture, element('small', {}, (i + 1) + ' · ' + f.duration + 'ms')], {'data-atom': 'button', role: 'option', 'aria-selected': String(f.id === active), 'aria-label': 'Frame ' + (i + 1) + ', ' + f.duration + ' ms', 'data-variant': f.id === active ? 'primary' : 'default', style: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', padding: '4px', flexShrink: '0'}, onClick: () => { active = f.id; anchor = null; renderAll(state); }});
      return b;
    }));
  }

  const playback = select([{value: 'frames', label: 'Frames'}, {value: 'parts', label: 'Moving parts'}], {'data-atom': 'select', value: 'frames', label: 'Playback mode'});
  const timeline = slider({'data-atom': 'input', value: 0, min: 0, max: 0, label: 'Preview frame'});
  const preview = element('canvas', {'aria-label': 'Animation preview', style: {imageRendering: 'pixelated', maxWidth: '100%', background: 'repeating-conic-gradient(#c4c9cc 0 25%,#969da2 0 50%) 0 0/12px 12px'}});
  const baseFrame = select([], {'data-atom': 'select', label: 'Part source frame'});
  const lengthStepper = stepper({'data-atom': 'input', value: 8, min: 1, max: 128, label: 'Part frames'}), lengthInput = lengthStepper.querySelector('input');
  const stepStepper = stepper({'data-atom': 'input', value: 100, min: 1, max: 60000, label: 'Step ms'}), stepInput = stepStepper.querySelector('input');
  const part = select([], {'data-atom': 'select', label: 'Animation part'});
  const partName = input({'data-atom': 'input', value: 'Part', 'aria-label': 'Part name'});
  const rxStepper = stepper({'data-atom': 'input', value: 0, min: 0, label: 'Rect X'}), rxInput = rxStepper.querySelector('input');
  const ryStepper = stepper({'data-atom': 'input', value: 0, min: 0, label: 'Rect Y'}), ryInput = ryStepper.querySelector('input');
  const rwStepper = stepper({'data-atom': 'input', value: 1, min: 1, label: 'Rect W'}), rwInput = rwStepper.querySelector('input');
  const rhStepper = stepper({'data-atom': 'input', value: 1, min: 1, label: 'Rect H'}), rhInput = rhStepper.querySelector('input');
  const pivotX = input({'data-atom': 'input', type: 'number', step: 'any', value: 0, 'aria-label': 'Pivot X'});
  const pivotY = input({'data-atom': 'input', type: 'number', step: 'any', value: 0, 'aria-label': 'Pivot Y'});
  const keyTimeStepper = stepper({'data-atom': 'input', value: 0, min: 0, label: 'Keyframe'}), keyTimeInput = keyTimeStepper.querySelector('input');
  const dx = input({'data-atom': 'input', type: 'number', step: 'any', value: 0, 'aria-label': 'Offset X'});
  const dy = input({'data-atom': 'input', type: 'number', step: 'any', value: 0, 'aria-label': 'Offset Y'});
  const angle = input({'data-atom': 'input', type: 'number', step: 'any', value: 0, 'aria-label': 'Rotation'});

  function drawPreview() {
    if (playback.value === 'parts' && !doc().animation) { preview.width = preview.height = 0; return; }
    const picture = rasterCanvas(renderSprite(doc(), playback.value === 'parts' ? {timeFrame: time} : {frameId: doc().frames[time]?.id ?? active}));
    preview.width = picture.width; preview.height = picture.height;
    preview.getContext('2d').drawImage(picture, 0, 0);
    preview.style.width = Math.min(192, picture.width * Math.max(1, Math.floor(128 / Math.max(picture.width, picture.height)))) + 'px';
  }
  function stop() { clearTimeout(playTimer); playTimer = null; playBtn.textContent = 'Play'; }
  function tick() {
    if (disposed) return;
    const d = doc(), a = d.animation;
    if (playback.value === 'parts' && !a) return;
    const count = playback.value === 'parts' ? a.length : d.frames.length;
    time = ((time % count) + count) % count; timeline.value = time; drawPreview();
    playTimer = setTimeout(() => { time = (time + 1) % count; timeline.value = time; tick(); }, playback.value === 'parts' ? a.stepMs : d.frames[time].duration);
  }
  playback.addEventListener('change', () => { stop(); time = 0; renderAll(state); }, {signal});
  timeline.addEventListener('input', () => { stop(); time = Number(timeline.value); drawPreview(); }, {signal});
  const playBtn = button('Play', {'data-atom': 'button', 'data-variant': 'primary', onClick: () => { if (playTimer) { stop(); return; } tick(); playBtn.textContent = 'Stop'; }});
  const stopBtn = button('Stop', {'data-atom': 'button', onClick: stop});

  const configAnimation = button('Configure', {'data-atom': 'button', onClick: () => { run(() => edit({type: 'animation', frameId: baseFrame.value, length: Number(lengthInput.value), stepMs: Number(stepInput.value)})); stop(); playback.value = 'parts'; time = 0; renderAll(state); }});
  const partFromSelection = button('Use selection as part', {'data-atom': 'button', title: 'Fill the part rectangle and pivot from the current selection', onClick: () => {
    const b = selection && selectionBounds(selection, doc().width); if (!b) { say('Select pixels first (Select or Wand tool).'); return; }
    rxInput.value = b.x; ryInput.value = b.y; rwInput.value = b.width; rhInput.value = b.height; pivotX.value = (b.width - 1) / 2; pivotY.value = (b.height - 1) / 2;
    say('Part rectangle set from the selection. Choose Add part.');
  }});
  const addPart = button('Add part', {'data-atom': 'button', onClick: () => run(() => edit({type: 'part', part: {id: crypto.randomUUID(), name: partName.value, rect: {x: Number(rxInput.value), y: Number(ryInput.value), width: Number(rwInput.value), height: Number(rhInput.value)}, pivotX: Number(pivotX.value), pivotY: Number(pivotY.value), keys: []}}))});
  const removePart = button('Remove part', {'data-atom': 'button', onClick: () => run(() => edit({type: 'delete-part', partId: part.value}))});
  const setKeyframe = button('Set keyframe', {'data-atom': 'button', onClick: () => run(() => edit({type: 'keyframe', partId: part.value, key: {frame: Number(keyTimeInput.value), x: Number(dx.value), y: Number(dy.value), rotation: Number(angle.value)}}))});

  // --- Shared actions ---
  const exportPNG = async mode => {
    try {
      const name = doc().name;
      const raster = mode === 'sprite' ? renderSprite(doc(), {frameId: active}) : spriteSheet(doc(), {mode});
      const blob = await rasterPNG(raster);
      if (!disposed) download(blob, name + '-' + mode + '.png');
      if (mode !== 'sprite' && !disposed) { const {pixels, ...manifest} = raster; download(new Blob([JSON.stringify(manifest, null, 2)], {type: 'application/json'}), name + '-' + mode + '.json'); }
    } catch (e) { say(e.message); }
  };
  const exportSprite = button('Export PNG', {'data-atom': 'button', onClick: () => exportPNG('sprite')});
  const exportSheet = button('Export sheet', {'data-atom': 'button', onClick: () => exportPNG('frames')});
  const exportParts = button('Export parts', {'data-atom': 'button', onClick: () => exportPNG('parts')});

  // --- Render ---
  let durationModel = '', animationModel = '';
  function renderAll(s) {
    if (disposed) return;
    const documentChanged = s.document !== state.document;
    state = s; if (anchor && anchor.target !== s.target) anchor = null; if (gesture && gesture.target !== s.target) gesture = null;
    const d = s.document; if (!d.frames.some(f => f.id === active)) active = d.frames[0].id;
    if (d.layers && !d.layers.some(l => l.id === activeLayer)) activeLayer = d.layers.at(-1).id;
    if (selection && selection.some(i => i >= d.width * d.height)) selection = null;
    headerName.textContent = d.name; sizeButton.textContent = d.width + ' × ' + d.height; sizeButton.setAttribute('aria-label', 'Canvas size ' + d.width + ' by ' + d.height);
    canvasTitle.textContent = d.name + ' · ' + d.width + '×' + d.height + ' · ' + (s.dirty ? 'Draft' : 'Saved');
    if (s.message) say(s.message);
    const current = d.frames.find(f => f.id === active), durationKey = active + ':' + current.duration;
    if (durationModel !== durationKey) { durationModel = durationKey; durationInput.value = current.duration; }
    const animationKey = JSON.stringify(d.animation && [d.animation.baseFrameId, d.animation.length, d.animation.stepMs]);
    if (d.animation && animationKey !== animationModel) { animationModel = animationKey; lengthInput.value = d.animation.length; stepInput.value = d.animation.stepMs; }
    const old = baseFrame.value; baseFrame.replaceChildren(...d.frames.map((f, i) => element('option', {value: f.id}, 'Frame ' + (i + 1)))); baseFrame.value = d.animation?.baseFrameId ?? (d.frames.some(f => f.id === old) ? old : active);
    renderCanvas(d); renderLayers(d); renderStrip(d);
    const selected = part.value;
    part.replaceChildren(...(d.animation?.parts ?? []).map(p => element('option', {value: p.id}, p.name)));
    part.value = d.animation?.parts.some(p => p.id === selected) ? selected : d.animation?.parts[0]?.id || '';
    timeline.max = Math.max(0, (playback.value === 'parts' ? d.animation?.length ?? 1 : d.frames.length) - 1);
    time = Math.min(time, Number(timeline.max)); timeline.value = time; keyTimeInput.max = timeline.max;
    for (const b of [undo, redo, save, addFrame, blankFrame, removeFrame, moveEarlier, moveLater, setDuration, applyFps, ...transforms, exportSprite, exportSheet, exportParts, configAnimation, addPart, removePart, setKeyframe, playBtn, stopBtn, clearButton, duplicateButton, gridButton, zoomIn, zoomOut, fitButton, ...toolButtons]) b.disabled = s.saving;
    undo.disabled = s.saving || !s.canUndo; redo.disabled = s.saving || !s.canRedo; save.disabled = s.saving || !s.saveAvailable;
    removeFrame.disabled = s.saving || d.frames.length < 2; moveEarlier.disabled = s.saving || frameIndex() === 0; moveLater.disabled = s.saving || frameIndex() === d.frames.length - 1;
    xInput.max = d.width - 1; yInput.max = d.height - 1;
    selectionChanged();
    if (documentChanged || !playTimer) drawPreview();
  }

  const resizeObserver = new ResizeObserver(() => renderCanvas()); resizeObserver.observe(viewport);
  const detach = session.subscribe(renderAll);
  setTool('draw');
  const dispose = () => { if (disposed) return; disposed = true; sizePopover.dispose(); morePopover.dispose(); headerObserver.disconnect(); resizeObserver.disconnect(); stop(); gesture = null; detach(); controller.abort(); };

  return {
    header,
    handleKey,
    closeSurfaces: () => { sizePopover.hide(); morePopover.hide(); },
    get tool() { return activeTool; },
    setTool,
    sections: {
      canvas: viewport,
      tools: stack([
        grid(toolButtons, {min: '40px', className: 'draw-tool-grid'}),
        textOptions, patternOptions,
        field('Brush size', brushSize), brushReadout
      ], {gap: '6px', style: {padding: '12px'}}),
      canvases: stack([
        canvasTitle,
        stack([exportSprite, exportSheet], {direction: 'row', gap: '4px'}),
        status,
        accordion([{label: 'Keyboard drawing', content: stack([field('Pixel X', xStepper), field('Pixel Y', yStepper), button('Apply tool', {'data-atom': 'button', onClick: applyAtCursor})], {gap: '6px'})}])
      ], {gap: '6px', style: {padding: '8px 12px 12px'}}),
      selection: stack([selectionInfo, selectionPreview, selectionHint], {gap: '6px', style: {padding: '12px'}}),
      color: stack([
        field('Color', color), hex,
        divider(),
        swatchGrid, eyedropper
      ], {gap: '8px', style: {padding: '12px'}}),
      layers: stack([
        layerList,
        element('div', {className: 'draw-layer-toolbar', style: {display: 'flex', gap: '2px', padding: '4px 6px', borderTop: '1px solid var(--border, #333)'}}, [layerAddBtn, layerUpBtn, layerDownBtn])
      ], {gap: '0', style: {padding: '4px 0'}}),
      animation: stack([
        strip,
        element('div', {className: 'draw-anim-controls', style: {display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', padding: '0 4px'}}, [
          addFrame, blankFrame, removeFrame, moveEarlier, moveLater,
          element('span', {style: {flex: '1'}}),
          fps
        ])
      ], {gap: '4px', style: {padding: '6px'}}),
      preview: stack([
        preview, field('Preview frame', timeline),
        stack([playBtn, stopBtn], {direction: 'row', gap: '4px'}),
        onion,
        field('Playback', playback),
        stack([field('Duration (ms)', durationStepper), setDuration], {gap: '4px'}),
        stack([applyFps], {gap: '4px'}),
        accordion([{label: 'Advanced · moving parts', content: stack([
          field('Source frame', baseFrame), field('Timeline frames', lengthStepper), field('Step (ms)', stepStepper), configAnimation,
          divider(),
          field('Part', part), field('Name', partName), partFromSelection,
          field('Rect X', rxStepper), field('Rect Y', ryStepper), field('Width', rwStepper), field('Height', rhStepper),
          field('Pivot X', pivotX), field('Pivot Y', pivotY),
          addPart, removePart,
          divider(),
          field('Keyframe', keyTimeStepper), field('X', dx), field('Y', dy), field('Rotation', angle), setKeyframe
        ], {gap: '6px'})}]),
        exportParts
      ], {gap: '6px', style: {padding: '12px'}})
    },
    dispose,
    renderAll
  };
}
