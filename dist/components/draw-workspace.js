import {popover} from '../atoms/overlays.js';
import {element, text} from '../atoms/ui.js';
import {button, input, field, select, toggle, slider, stepper, colorPicker} from '../atoms/inputs.js';
import {stack, grid, divider, accordion} from '../atoms/layout.js';
import {renderSprite, spriteSheet, editSprite} from '../core/sprites.js';
import {rasterCanvas, rasterPNG} from '../platform/sprite-images.js';
import {download} from '../platform/export.js';

const TOOLS = ['pencil', 'erase', 'line', 'rectangle', 'fill', 'circle', 'tri', 'select'];

export function createDrawWorkspace({session}) {
  const controller = new AbortController();
  const {signal} = controller;
  let state = session.snapshot, active = state.document.frames[0].id;
  let anchor = null, disposed = false, stroke = null, playTimer = null, time = 0;

  const run = fn => { if (disposed) return; try { fn(); } catch (e) { status.textContent = e.message; } };
  function edit(op) { return session.edit(state.target, op); }

  const status = element('output', {role: 'status', 'aria-live': 'polite'});
  const headerName=element('span',{className:'draw-header-name'});
  let sizeTarget=state.target;
  const sizeWidth=input({'data-atom':'input',type:'number',min:1,max:256,required:true,'aria-label':'Canvas width'});
  const sizeHeight=input({'data-atom':'input',type:'number',min:1,max:256,required:true,'aria-label':'Canvas height'});
  const sizeStatus=element('output',{role:'status','aria-live':'polite'});
  const sizeButton=button('',{'data-atom':'button',className:'draw-size-button',onClick:()=>{sizeTarget=state.target;sizeWidth.value=state.document.width;sizeHeight.value=state.document.height;sizeStatus.textContent='';}});
  const sizeForm=element('form',{},[field('Width (pixels)',sizeWidth),field('Height (pixels)',sizeHeight),element('p',{},'Existing pixels stay at the top left. Painted pixels are never silently cropped.'),button('Apply size',{'data-atom':'button','data-variant':'primary',type:'submit'}),sizeStatus]);
  const sizePopover=popover(sizeButton,sizeForm,{label:'Canvas dimensions'});sizePopover.node.className='draw-size-popover';sizePopover.node.dataset.atom='surface';
  sizeForm.addEventListener('submit',event=>{event.preventDefault();if(!sizeForm.reportValidity())return;try{session.edit(sizeTarget,{type:'resize',width:Number(sizeWidth.value),height:Number(sizeHeight.value)});sizePopover.hide();}catch(error){sizeStatus.textContent=error.message;}},{signal});
  const header=element('div',{className:'draw-canvas-header'},[headerName,sizeButton]);


  // --- Tool state (button grid instead of dropdown) ---
  let activeTool = 'pencil';
  const toolButtons = TOOLS.map(t => button(t, {'data-atom': 'button',
    onClick: () => { activeTool = t; anchor = null; updateToolButtons(); },
    'aria-pressed': String(t === 'pencil'), 'data-variant': t === 'pencil' ? 'primary' : 'default'
  }));
  function updateToolButtons() {
    toolButtons.forEach((btn, i) => {
      btn.setAttribute('aria-pressed', String(TOOLS[i] === activeTool));
      btn.dataset.active = String(TOOLS[i] === activeTool);
      btn.dataset.variant = TOOLS[i] === activeTool ? 'primary' : 'default';
    });
  }

  // --- Canvas ---
  const zoom = slider({'data-atom': 'input', value: 12, min: 1, max: 32, label: 'Pixel zoom'});
  const gridWrap = toggle('Grid', {'data-atom': 'toggle', checked: true});
  const gridInput = gridWrap.querySelector('input');
  const canvas = element('canvas', {'aria-label': 'Pixel artwork', tabIndex: 0, style: {imageRendering: 'pixelated', touchAction: 'none', maxWidth: 'none', display: 'block'}});
  const viewport = element('div', {className: 'draw-surface', style: {overflow: 'auto', width: '100%', height: '100%', minHeight: '0'}}, canvas);
  let fitArtwork = true, view = null;
  const checker = element('canvas', {width: 24, height: 24}), checkerContext = checker.getContext('2d');
  checkerContext.fillStyle = '#c4c9cc'; checkerContext.fillRect(0, 0, 24, 24);
  checkerContext.fillStyle = '#969da2'; checkerContext.fillRect(0, 0, 12, 12); checkerContext.fillRect(12, 12, 12, 12);
  const canvasTitle = element('p');

  // Presentation projection only: document pixels and exports keep their dimensions.
  function renderCanvas(document = state.document) {
    if (disposed) return;
    const availableWidth = viewport.clientWidth, availableHeight = viewport.clientHeight;
    if (!availableWidth || !availableHeight) return;
    const scale = fitArtwork ? Math.min(availableWidth / document.width, availableHeight / document.height) : Number(zoom.value);
    const width = Math.max(availableWidth, document.width * scale), height = Math.max(availableHeight, document.height * scale);
    const x = (width - document.width * scale) / 2, y = (height - document.height * scale) / 2;
    const ratio = Math.min(window.devicePixelRatio || 1, 4096 / width, 4096 / height);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
    const context = canvas.getContext('2d'); context.setTransform(ratio, 0, 0, ratio, 0, 0); context.imageSmoothingEnabled = false;
    if (gridInput.checked) {
      context.fillStyle = context.createPattern(checker, 'repeat');
      context.fillRect(x, y, document.width * scale, document.height * scale);
    }
    context.drawImage(rasterCanvas(renderSprite(document, {frameId: active})), x, y, document.width * scale, document.height * scale);
    view = {x, y, width, height, scale};
  }
  const coordinate = e => {
    if (!view) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width * view.width - view.x) / view.scale;
    const y = ((e.clientY - rect.top) / rect.height * view.height - view.y) / view.scale;
    if (x < 0 || y < 0 || x >= state.document.width || y >= state.document.height) return null;
    return {x: Math.floor(x), y: Math.floor(y)};
  };

  // --- Tools ---
  const xStepper = stepper({'data-atom': 'input', value: 0, min: 0, label: 'Pixel X'});
  const xInput = xStepper.querySelector('input');
  const yStepper = stepper({'data-atom': 'input', value: 0, min: 0, label: 'Pixel Y'});
  const yInput = yStepper.querySelector('input');

  function paint(point) {
    if (disposed || state.saving) return;
    run(() => {
      const rgba = activeTool === 'erase' ? 0 : ((parseInt(color.value.slice(1), 16) * 256) + 255) >>> 0;
      if (['line', 'rectangle', 'circle', 'tri'].includes(activeTool) && !anchor) {
        anchor = {point, target: state.target};
        status.textContent = 'Start selected; choose end pixel.';
        return;
      }
      const start = anchor?.point ?? point, target = anchor?.target ?? state.target;
      anchor = null;
      const shape = activeTool === 'fill' ? 'fill' : activeTool === 'rectangle' ? 'rectangle' : activeTool === 'circle' ? 'circle' : activeTool === 'tri' ? 'tri' : 'line';
      session.edit(target, {type: 'paint', frameId: active, color: rgba, start, end: point, tool: shape});
    });
  }

  function cancelStroke() {
    if (stroke && canvas.hasPointerCapture(stroke.pointerId)) canvas.releasePointerCapture(stroke.pointerId);
    stroke = null;
  }

  canvas.addEventListener('pointerdown', e => {
    if (stroke || disposed || e.button !== 0 || state.saving) return;
    const point = coordinate(e); if (!point) return;
    e.preventDefault(); canvas.focus();
    if (['pencil', 'erase'].includes(activeTool)) {
      stroke = {pointerId: e.pointerId, target: state.target, frameId: active, points: [point], color: activeTool === 'erase' ? 0 : ((parseInt(color.value.slice(1), 16) * 256) + 255) >>> 0};
      canvas.setPointerCapture(e.pointerId);
    } else paint(point);
  }, {signal});
  canvas.addEventListener('pointermove', e => {
    if (!stroke || stroke.pointerId !== e.pointerId) return;
    const point = coordinate(e), last = stroke.points.at(-1);
    if (!point || last.x === point.x && last.y === point.y) return;
    if (stroke.points.length >= 4096) { cancelStroke(); status.textContent = 'Stroke exceeds the point bound.'; renderAll(state); return; }
    stroke.points.push(point);
    renderCanvas(editSprite(state.document, {type: 'stroke', ...stroke}));
  }, {signal});
  canvas.addEventListener('pointerup', e => {
    if (!stroke || stroke.pointerId !== e.pointerId) return;
    const saved = stroke, point = coordinate(e); if (point) saved.points.push(point); cancelStroke();
    run(() => session.edit(saved.target, {type: 'stroke', frameId: saved.frameId, points: saved.points, color: saved.color}));
  }, {signal});
  canvas.addEventListener('pointercancel', () => { cancelStroke(); renderAll(state); }, {signal});
  canvas.addEventListener('keydown', e => {
    if (disposed) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); run(() => e.shiftKey ? session.redo(state.target) : session.undo(state.target)); return; }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      xInput.value = Math.max(0, Math.min(state.document.width - 1, Number(xInput.value) + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0)));
      yInput.value = Math.max(0, Math.min(state.document.height - 1, Number(yInput.value) + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0)));
      status.textContent = 'Pixel ' + xInput.value + ', ' + yInput.value;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); paint({x: Number(xInput.value), y: Number(yInput.value)});
    } else if (e.key === 'Escape' && (anchor || stroke)) {
      e.preventDefault(); e.stopPropagation(); anchor = null; cancelStroke(); renderAll(state); status.textContent = 'Shape cancelled.';
    }
  }, {signal});
  zoom.addEventListener('input', () => { fitArtwork = false; renderAll(state); }, {signal});
  gridInput.addEventListener('change', () => renderAll(state), {signal});

  // --- Color ---
  const color = colorPicker({'data-atom': 'input', value: '#ff3366', label: 'Pixel color'});
  const brushSize = slider({'data-atom': 'input', value: 1, min: 1, max: 16, label: 'Brush size'});
  const swatches = ['#000000', '#ffffff', '#ff3366', '#ff6633', '#ffcc00', '#33cc33', '#3399ff', '#9933ff', '#ff99cc', '#996633', '#666666', '#cccccc', '#00cccc', '#ff0000', '#00ff00', '#0000ff'];
  const swatchGrid = grid(swatches.map(c => button('', {'data-atom': 'button',
    onClick: () => { color.value = c; },
    style: {width: '24px', height: '24px', background: c, padding: '0', borderRadius: '4px', border: '1px solid var(--border,#ccc)'},
    'aria-label': c
  })), {min: '28px'});
  const eyedropper = button('Pick from canvas', {'data-atom': 'button', onClick: () => {
    status.textContent = 'Click a pixel on the canvas to pick its color.';
    const once = e => {
      const point = coordinate(e); if (!point) return;
      const d = state.document, f = d.frames.find(fr => fr.id === active);
      if (f) {
        const idx = (point.y * d.width + point.x) * 4;
        const r = f.pixels?.[idx], g = f.pixels?.[idx + 1], b = f.pixels?.[idx + 2];
        if (r !== undefined) color.value = '#' + [r, g, b].map(v => (v ?? 0).toString(16).padStart(2, '0')).join('');
      }
      canvas.removeEventListener('pointerdown', once);
      status.textContent = 'Color picked.';
    };
    canvas.addEventListener('pointerdown', once, {once: true});
  }});

  // --- Layers/Frames ---
  const frame = select([], {'data-atom': 'select', label: 'Frame'});
  const durationStepper = stepper({'data-atom': 'input', value: 100, min: 1, max: 60000, label: 'Frame duration ms'});
  const durationInput = durationStepper.querySelector('input');
  const addFrame = button('Add frame', {'data-atom': 'button', onClick: () => { const id = crypto.randomUUID(); run(() => { edit({type: 'add-frame', id, copyFrom: active, duration: Number(durationInput.value)}); active = id; renderAll(state); }); }});
  const removeFrame = button('Remove frame', {'data-atom': 'button', onClick: () => run(() => edit({type: 'delete-frame', frameId: active}))});
  const moveEarlier = button('Move earlier', {'data-atom': 'button', onClick: () => run(() => edit({type: 'move-frame', frameId: active, index: Math.max(0, state.document.frames.findIndex(f => f.id === active) - 1)}))});
  const moveLater = button('Move later', {'data-atom': 'button', onClick: () => run(() => edit({type: 'move-frame', frameId: active, index: Math.min(state.document.frames.length - 1, state.document.frames.findIndex(f => f.id === active) + 1)}))});
  const setDuration = button('Set duration', {'data-atom': 'button', onClick: () => run(() => edit({type: 'frame-duration', frameId: active, duration: Number(durationInput.value)}))});
  frame.addEventListener('change', () => { active = frame.value; anchor = null; renderAll(state); }, {signal});

  // --- Animation ---
  const playback = select([{value: 'frames', label: 'Authored frames'}, {value: 'parts', label: 'Part animation'}], {'data-atom': 'select', value: 'frames', label: 'Playback mode'});
  const timeline = slider({'data-atom': 'input', value: 0, min: 0, max: 0, label: 'Preview frame'});
  const preview = element('canvas', {'aria-label': 'Animation preview', style: {imageRendering: 'pixelated', maxWidth: '100%'}});
  const baseFrame = select([], {'data-atom': 'select', label: 'Part source frame'});
  const lengthStepper = stepper({'data-atom': 'input', value: 8, min: 1, max: 128, label: 'Part frames'});
  const lengthInput = lengthStepper.querySelector('input');
  const stepStepper = stepper({'data-atom': 'input', value: 100, min: 1, max: 60000, label: 'Step ms'});
  const stepInput = stepStepper.querySelector('input');
  const part = select([], {'data-atom': 'select', label: 'Animation part'});
  const partName = input({'data-atom': 'input', value: 'Part', 'aria-label': 'Part name'});
  const rxStepper = stepper({'data-atom': 'input', value: 0, min: 0, label: 'Rect X'}); const rxInput = rxStepper.querySelector('input');
  const ryStepper = stepper({'data-atom': 'input', value: 0, min: 0, label: 'Rect Y'}); const ryInput = ryStepper.querySelector('input');
  const rwStepper = stepper({'data-atom': 'input', value: 1, min: 1, label: 'Rect W'}); const rwInput = rwStepper.querySelector('input');
  const rhStepper = stepper({'data-atom': 'input', value: 1, min: 1, label: 'Rect H'}); const rhInput = rhStepper.querySelector('input');
  const pivotX = input({'data-atom': 'input', type: 'number', step: 'any', value: 0, 'aria-label': 'Pivot X'});
  const pivotY = input({'data-atom': 'input', type: 'number', step: 'any', value: 0, 'aria-label': 'Pivot Y'});
  const keyTimeStepper = stepper({'data-atom': 'input', value: 0, min: 0, label: 'Keyframe'}); const keyTimeInput = keyTimeStepper.querySelector('input');
  const dx = input({'data-atom': 'input', type: 'number', step: 'any', value: 0, 'aria-label': 'Offset X'});
  const dy = input({'data-atom': 'input', type: 'number', step: 'any', value: 0, 'aria-label': 'Offset Y'});
  const angle = input({'data-atom': 'input', type: 'number', step: 'any', value: 0, 'aria-label': 'Rotation'});

  function drawPreview() {
    if (playback.value === 'parts' && !state.document.animation) { preview.width = preview.height = 0; return; }
    const picture = rasterCanvas(renderSprite(state.document, playback.value === 'parts' ? {timeFrame: time} : {frameId: state.document.frames[time]?.id ?? active}));
    preview.width = picture.width; preview.height = picture.height;
    preview.getContext('2d').drawImage(picture, 0, 0);
    preview.style.width = (picture.width * Number(zoom.value)) + 'px';
  }
  function stop() { clearTimeout(playTimer); playTimer = null; }
  function tick() {
    if (disposed) return;
    const d = state.document, a = d.animation;
    if (playback.value === 'parts' && !a) return;
    const count = playback.value === 'parts' ? a.length : d.frames.length;
    time = ((time % count) + count) % count; timeline.value = time; drawPreview();
    playTimer = setTimeout(() => { time = (time + 1) % count; timeline.value = time; tick(); }, playback.value === 'parts' ? a.stepMs : d.frames[time].duration);
  }
  playback.addEventListener('change', () => { stop(); time = 0; renderAll(state); }, {signal});
  timeline.addEventListener('input', () => { stop(); time = Number(timeline.value); drawPreview(); }, {signal});

  const configAnimation = button('Configure', {'data-atom': 'button', onClick: () => { run(() => edit({type: 'animation', frameId: baseFrame.value, length: Number(lengthInput.value), stepMs: Number(stepInput.value)})); stop(); playback.value = 'parts'; time = 0; renderAll(state); }});
  const addPart = button('Add part', {'data-atom': 'button', onClick: () => run(() => edit({type: 'part', part: {id: crypto.randomUUID(), name: partName.value, rect: {x: Number(rxInput.value), y: Number(ryInput.value), width: Number(rwInput.value), height: Number(rhInput.value)}, pivotX: Number(pivotX.value), pivotY: Number(pivotY.value), keys: []}}))});
  const removePart = button('Remove part', {'data-atom': 'button', onClick: () => run(() => edit({type: 'delete-part', partId: part.value}))});
  const setKeyframe = button('Set keyframe', {'data-atom': 'button', onClick: () => run(() => edit({type: 'keyframe', partId: part.value, key: {frame: Number(keyTimeInput.value), x: Number(dx.value), y: Number(dy.value), rotation: Number(angle.value)}}))});
  const playBtn = button('Play', {'data-atom': 'button', onClick: () => { stop(); tick(); }});
  const stopBtn = button('Stop', {'data-atom': 'button', onClick: stop});

  // --- Shared actions ---
  const undo = button('Undo', {'data-atom': 'button', onClick: () => run(() => session.undo(state.target))});
  const redo = button('Redo', {'data-atom': 'button', onClick: () => run(() => session.redo(state.target))});
  const save = button('Save', {'data-atom': 'button', onClick: () => { if (!disposed) session.save(state.target).catch(e => { if (!disposed) status.textContent = e.message; }); }});
  const transforms = ['rotate', 'flip-h', 'flip-v'].map(t => button(t, {'data-atom': 'button', onClick: () => run(() => edit({type: 'transform', transform: t}))}));
  const exportPNG = async mode => {
    try {
      const name = state.document.name;
      const raster = mode === 'sprite' ? renderSprite(state.document, {frameId: active}) : spriteSheet(state.document, {mode});
      const blob = await rasterPNG(raster);
      if (!disposed) download(blob, name + '-' + mode + '.png');
      if (mode !== 'sprite' && !disposed) { const {pixels, ...manifest} = raster; download(new Blob([JSON.stringify(manifest, null, 2)], {type: 'application/json'}), name + '-' + mode + '.json'); }
    } catch (e) { if (!disposed) status.textContent = e.message; }
  };
  const exportSprite = button('Export PNG', {'data-atom': 'button', onClick: () => exportPNG('sprite')});
  const exportSheet = button('Export sheet', {'data-atom': 'button', onClick: () => exportPNG('frames')});
  const exportParts = button('Export parts', {'data-atom': 'button', onClick: () => exportPNG('parts')});

  // --- Render ---
  let durationModel = '', animationModel = '';
  function renderAll(s) {
    if (disposed) return;
    state = s; if (anchor && anchor.target !== s.target) anchor = null; if (stroke && stroke.target !== s.target) cancelStroke();
    const d = s.document; if (!d.frames.some(f => f.id === active)) active = d.frames[0].id;
    headerName.textContent=d.name;sizeButton.textContent=d.width+' × '+d.height;sizeButton.setAttribute('aria-label','Canvas size '+d.width+' by '+d.height);
    canvasTitle.textContent = d.name + ' · ' + d.width + '×' + d.height + ' · ' + (s.dirty ? 'Draft' : 'Saved');
    status.textContent = s.message;
    const durationKey = active + ':' + d.frames.find(f => f.id === active).duration;
    if (durationModel !== durationKey) { durationModel = durationKey; durationInput.value = d.frames.find(f => f.id === active).duration; }
    const animationKey = JSON.stringify(d.animation && [d.animation.baseFrameId, d.animation.length, d.animation.stepMs]);
    if (d.animation && animationKey !== animationModel) { animationModel = animationKey; lengthInput.value = d.animation.length; stepInput.value = d.animation.stepMs; }
    xInput.max = d.width - 1; yInput.max = d.height - 1;
    frame.replaceChildren(...d.frames.map((f, i) => element('option', {value: f.id}, (i + 1) + ' · ' + f.duration + 'ms'))); frame.value = active;
    const old = baseFrame.value; baseFrame.replaceChildren(...d.frames.map((f, i) => element('option', {value: f.id}, 'Frame ' + (i + 1)))); baseFrame.value = d.animation?.baseFrameId ?? (d.frames.some(f => f.id === old) ? old : active);
    renderCanvas(d);
    const selected = part.value;
    part.replaceChildren(...(d.animation?.parts ?? []).map(p => element('option', {value: p.id}, p.name)));
    part.value = d.animation?.parts.some(p => p.id === selected) ? selected : d.animation?.parts[0]?.id || '';
    timeline.max = Math.max(0, (playback.value === 'parts' ? d.animation?.length ?? 1 : d.frames.length) - 1);
    time = Math.min(time, Number(timeline.max)); timeline.value = time; keyTimeInput.max = timeline.max;
    for (const b of [undo, redo, save, addFrame, removeFrame, moveEarlier, moveLater, setDuration, ...transforms, exportSprite, exportSheet, exportParts, configAnimation, addPart, removePart, setKeyframe, playBtn, stopBtn]) b.disabled = s.saving;
    undo.disabled = s.saving || !s.canUndo; redo.disabled = s.saving || !s.canRedo; save.disabled = s.saving || !s.saveAvailable;
    drawPreview();
  }

  const fitButton = button('Fit artwork', {'data-atom': 'button', onClick: () => { fitArtwork = true; viewport.scrollTo(0, 0); renderCanvas(); }});
  const resizeObserver = new ResizeObserver(() => renderCanvas()); resizeObserver.observe(viewport);
  const detach = session.subscribe(renderAll);
  const dispose = () => { if (disposed) return; disposed = true; sizePopover.dispose(); resizeObserver.disconnect(); stop(); cancelStroke(); detach(); controller.abort(); };

  return {
    header,
    closeSurfaces:()=>sizePopover.hide(),
    sections: {
      canvas: viewport,
      tools: stack([
        canvasTitle,
        stack([undo, redo, save], {direction: 'row', gap: '4px'}),
        field('Zoom', zoom), fitButton, gridWrap,
        divider(),
        grid(toolButtons, {min: '72px'}),
        divider(),
        field('Pixel X', xStepper), field('Pixel Y', yStepper),
        button('Apply tool', {'data-atom': 'button', onClick: () => paint({x: Number(xInput.value), y: Number(yInput.value)})}),
        divider(),
        stack(transforms, {direction: 'row', gap: '4px'}),
        divider(),
        exportSprite, exportSheet, status
      ], {gap: '6px', style: {padding: '12px'}}),
      color: stack([
        field('Color', color), field('Brush size', brushSize),
        divider(),
        swatchGrid, eyedropper
      ], {gap: '8px', style: {padding: '12px'}}),
      layers: stack([
        field('Frame', frame), field('Duration (ms)', durationStepper), setDuration,
        divider(),
        stack([addFrame, removeFrame], {direction: 'row', gap: '4px'}),
        stack([moveEarlier, moveLater], {direction: 'row', gap: '4px'})
      ], {gap: '6px', style: {padding: '12px'}}),
      animation: stack([
        field('Playback', playback), field('Preview frame', timeline), preview,
        stack([playBtn, stopBtn], {direction: 'row', gap: '4px'}),
        accordion([{label: 'Part animation', content: stack([
          field('Source frame', baseFrame), field('Timeline frames', lengthStepper), field('Step (ms)', stepStepper), configAnimation,
          divider(),
          field('Part', part), field('Name', partName),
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
