import { element } from '../atoms/ui.js';
import { button, input } from '../atoms/inputs.js';
import { svgElement } from '../atoms/svg.js';
import { inkSVG } from '../atoms/ink.js';
import { entryText, visibleStrokeIndices, noteDraftKey } from '../core/notes.js';
import { versionText } from '../core/note-structure.js';

const styleURL = new URL('./note-view.css', import.meta.url).href;
const whole = { x: 0, y: 0, w: 1, h: 1 };
/** A source-bound view. The host supplies content, assets and new-panel intent. */
export function createNoteView({ notebook, entryId, assets = new Map(), onCut = () => {} }) {
  const root = element('section', { 'data-note-view': '', 'aria-label': 'Note content' });
  const abort = new AbortController(), feedback = element('output', { role: 'status' }), heading = element('strong');
  const navigation = element('div', { className: 'note-view-actions' }), tree = element('div', { className: 'note-view-tree', 'aria-label': 'Note tree' });
  const content = element('div', { className: 'note-view-content' }), media = element('div', { className: 'note-view-media' });
  const textMap = element('div', { className: 'note-view-text-map', 'aria-label': 'Saved text boxes' });
  const editor = input({ type: 'textarea', 'aria-label': 'Note text', placeholder: 'Type or correct the text for this note…' });
  const label = input({ 'aria-label': 'Box name', placeholder: 'Box name', maxlength: 200 });
  const original = element('div', { role: 'dialog', popover: 'auto', 'aria-label': 'Preserved original', className: 'note-view-original' });
  let regionId = null, dirty = false, expectedRevisionId, loadedKey, disposed = false, gesture, selection, mediaKey;
  const urls = new Map();
  const assetURL = (id, blob) => { if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob)); return urls.get(id); };
  const on = (target, name, callback) => target.addEventListener(name, callback, { signal: abort.signal });
  const attempt = fn => { if (disposed) return; try { const result = fn(); feedback.textContent = ''; return result; } catch (error) { feedback.textContent = error.message; } };
  const entry = () => notebook.snapshot.entries.find(item => item.id === entryId);
  const selectedRegion = () => notebook.snapshot.structure.regions.find(item => item.id === regionId);
  const draftRegion = () => selectedRegion()?.selection.kind === 'text' ? regionId : null;
  function closeOriginal() { if (original.matches(':popover-open')) original.hidePopover(); openOriginal.focus(); }
  const openOriginal = button('↑', { 'aria-label': 'Open original', title: 'Open original', onClick: () => {
    original.replaceChildren(element('h3', {}, 'Preserved original'), button('Close original', { onClick: closeOriginal }));
    const item = entry();
    if (item.kind === 'text') original.append(element('pre', {}, item.source.text));
    else if (item.kind === 'ink') original.append(inkSVG(item.source.ink));
    else {
      const blob = assets.get(item.source.assetId);
      if (blob) { const url = assetURL(item.source.assetId, blob); original.append(item.kind === 'image' ? element('img', { src: url, alt: 'Preserved original' }) : item.kind === 'audio' ? element('audio', { src: url, controls: true }) : element('p', {}, `${item.source.name || 'File original'} · ${blob.size} bytes retained in backup`)); }
    }
    original.append(element('small', {}, 'Opening this original does not change the selected text revision.'));
    if (!original.matches(':popover-open')) original.showPopover(); original.querySelector('button').focus();
  } });
  on(original, 'toggle', event => { if (event.newState === 'closed') { original.querySelectorAll('audio').forEach(audio => audio.pause()); if (!disposed) openOriginal.focus(); } });
  const back = button('Back', { onClick: () => navigate(selectedRegion()?.parentId ?? null) });
  function navigate(id) {
    if (dirty) { feedback.textContent = 'Apply or discard your editing draft before changing the view.'; return; }
    regionId = id; loadedKey = undefined; mediaKey = undefined; selection = undefined; render(); editor.focus();
  }
  const discard = button('Discard draft', { onClick: () => { dirty = false; loadedKey = undefined; notebook.draftView(entryId, draftRegion(), null); render(); } });
  const apply = button('Apply text', { onClick: () => attempt(() => {
    const value = editor.value, wasDirty = dirty; dirty = false;
    try { const region = selectedRegion(); if (region?.selection.kind === 'text') notebook.editBox(region.id, value, { expectedRevisionId }); else notebook.editText(entryId, value, { expectedRevisionId }); }
    catch (error) { dirty = wasDirty; throw error; }
    loadedKey = undefined; render(); feedback.textContent = 'Text revision saved. Original retained.';
  }) });
  function textSelection() {
    if (dirty) throw new Error('Apply or discard your editing draft before selecting saved content.');
    const region = selectedRegion(), offset = region?.selection.kind === 'text' ? region.selection.start : 0;
    return { kind: 'text', start: offset + editor.selectionStart, end: offset + editor.selectionEnd, revisionId: expectedRevisionId };
  }
  function createBox(area) { return attempt(() => { const id = notebook.box(entryId, area, { parentId: regionId, label: label.value.trim() || 'In-depth box' }); label.value = ''; feedback.textContent = 'Box saved. Open it from the note tree.'; return id; }); }
  function cut(area) { return attempt(() => { if (dirty) throw new Error('Apply or discard the draft before cutting.'); const id = notebook.cut(entryId, area); onCut(id); feedback.textContent = 'Selection moved to a separate note.'; selection = undefined; return id; }); }
  const boxText = button('Box selected text', { onClick: () => attempt(() => createBox(textSelection())) });
  const cutText = button('Cut selected text', { onClick: () => attempt(() => cut(textSelection())) });
  const boxArea = button('Box selected area', { disabled: true, onClick: () => selection && createBox(selection) });
  const cutArea = button('Cut selected area', { disabled: true, onClick: () => selection && cut(selection) });
  on(editor, 'input', () => { dirty = true; notebook.draftView(entryId, draftRegion(), editor.value, expectedRevisionId); });
  on(editor, 'pointerup', event => { if (event.ctrlKey && editor.selectionEnd > editor.selectionStart) attempt(() => cut(textSelection())); });
  on(editor, 'keydown', event => { if (event.ctrlKey && event.key === 'Enter') { event.preventDefault(); attempt(() => createBox(textSelection())); } });
  navigation.append(back, heading, openOriginal);
  const mediaActions = element('div', { className: 'note-view-actions' }, [boxArea, cutArea]);
  const coordinates = ['x', 'y', 'w', 'h'].map(key => input({ type: 'number', min: key === 'w' || key === 'h' ? 1 : 0, max: 100, step: 1, value: key === 'w' || key === 'h' ? 50 : 0, 'aria-label': `Area ${key} percent` }));
  const selectArea = button('Select area', { onClick: () => attempt(() => {
    const current = selectedRegion()?.selection, crop = current?.kind === 'rect' ? current : entry().crop ?? whole;
    const [x, y, w, h] = coordinates.map(control => Number(control.value) / 100);
    if (coordinates.some(control => !control.checkValidity()) || x + w > 1 || y + h > 1) throw new Error('Enter an area inside 0–100 percent.');
    selection = { kind: 'rect', x: crop.x + x * crop.w, y: crop.y + y * crop.h, w: w * crop.w, h: h * crop.h };
    boxArea.disabled = cutArea.disabled = false; paintSelection();
  }) });
  const areaFields = element('details', { className: 'note-view-coordinates' }, [element('summary', {}, 'Select area by coordinates'), element('div', { className: 'note-view-actions' }, [...coordinates.map((control, i) => element('label', {}, [['Left', 'Top', 'Width', 'Height'][i], control])), selectArea])]);
  const textActions = element('div', { className: 'note-view-actions' }, [apply, discard, boxText, cutText]);
  content.append(media, mediaActions, areaFields, textMap, element('label', {}, ['Text', editor]), textActions, label);
  root.append(element('link', { rel: 'stylesheet', href: styleURL }), navigation, feedback, tree, content, original);
  function paintSelection() {
    media.querySelector('[data-selection]')?.remove();
    if (!selection) return;
    const crop = selectedRegion()?.selection.kind === 'rect' ? selectedRegion().selection : entry().crop ?? whole;
    media.append(element('div', { 'data-selection': '', style: { left: `${(selection.x - crop.x) / crop.w * 100}%`, top: `${(selection.y - crop.y) / crop.h * 100}%`, width: `${selection.w / crop.w * 100}%`, height: `${selection.h / crop.h * 100}%` } }));
  }
  on(media, 'pointerdown', event => {
    if (event.target.closest?.('[data-region-open]') && !event.ctrlKey) return;
    if (event.button !== 0 || !['ink', 'image'].includes(entry().kind)) return;
    event.preventDefault(); const rect = media.getBoundingClientRect();
    gesture = { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)), cut: event.ctrlKey, pointer: event.pointerId };
    media.setPointerCapture(event.pointerId);
  });
  on(media, 'pointermove', event => {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const rect = media.getBoundingClientRect(), x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)), crop = selectedRegion()?.selection.kind === 'rect' ? selectedRegion().selection : entry().crop ?? whole;
    selection = { kind: 'rect', x: crop.x + Math.min(x, gesture.x) * crop.w, y: crop.y + Math.min(y, gesture.y) * crop.h, w: Math.abs(x - gesture.x) * crop.w, h: Math.abs(y - gesture.y) * crop.h };
    paintSelection();
  });
  on(media, 'pointerup', event => {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const shouldCut = gesture.cut; gesture = undefined; if (media.hasPointerCapture(event.pointerId)) media.releasePointerCapture(event.pointerId);
    if (!selection || selection.w < .002 || selection.h < .002) return;
    boxArea.disabled = cutArea.disabled = false; if (shouldCut) cut(selection);
  });
  const cancelGesture = () => { gesture = undefined; selection = undefined; boxArea.disabled = cutArea.disabled = true; paintSelection(); };
  on(media, 'pointercancel', cancelGesture); on(media, 'lostpointercapture', () => { if (gesture) cancelGesture(); });
  on(root, 'keydown', event => { if (event.key === 'Escape' && original.matches(':popover-open')) event.stopPropagation(); if (event.key === 'Escape' && gesture) { event.stopPropagation(); cancelGesture(); } });
  function renderMedia(item, region) {
    if (!['ink', 'image'].includes(item.kind)) { media.hidden = mediaActions.hidden = areaFields.hidden = true; return; }
    media.hidden = mediaActions.hidden = areaFields.hidden = false;
    const crop = region?.selection.kind === 'rect' ? region.selection : item.crop ?? whole;
    const width = item.kind === 'ink' ? item.source.ink.width : 1000, height = item.kind === 'ink' ? item.source.ink.height : 1000;
    const picture = item.kind === 'ink' ? inkSVG({ ...item.source.ink, strokes: (region?.strokeIndices ?? visibleStrokeIndices(notebook.snapshot, item)).map(index => item.source.ink.strokes[index]) }) : svgElement('svg', { role: 'img', 'aria-label': 'Current note image', preserveAspectRatio: 'none' });
    picture.setAttribute('viewBox', `${crop.x * width} ${crop.y * height} ${crop.w * width} ${crop.h * height}`);
    picture.style.cssText = 'display:block;width:100%;height:auto;max-height:none';
    if (item.kind === 'image') {
      const blob = assets.get(item.source.assetId);
      if (!blob) { media.replaceChildren(element('p', {}, 'Original image unavailable')); return; }
      const url = assetURL(item.source.assetId, blob);
      const image = svgElement('image', { href: url, width, height, preserveAspectRatio: 'none' }); picture.append(image);
      const probe = new Image(); probe.onload = () => { if (!disposed && picture.isConnected) picture.style.aspectRatio = `${probe.naturalWidth * crop.w} / ${probe.naturalHeight * crop.h}`; }; probe.src = url;
      const cuts = notebook.snapshot.structure.cuts.filter(cut => cut.from === entryId && cut.selection.kind === 'rect' && (!region?.cutIds || region.cutIds.includes(cut.id)));
      if (cuts.length) {
        const maskId = `mask-${crypto.randomUUID()}`, mask = svgElement('mask', { id: maskId, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width, height }, svgElement('rect', { width, height, fill: 'white' }));
        cuts.forEach(cut => mask.append(svgElement('rect', { x: cut.selection.x * width, y: cut.selection.y * height, width: cut.selection.w * width, height: cut.selection.h * height, fill: 'black' })));
        picture.prepend(svgElement('defs', {}, mask)); image.setAttribute('mask', `url(#${maskId})`);
      }
    }
    media.replaceChildren(picture); paintSelection();
  }
  function render() {
    if (disposed) return;
    const item = entry(); if (!item) return;
    const region = selectedRegion();
    const revisionId = region?.selection.kind === 'text' ? region.selection.revisionId : item.activeRevisionId;
    const text = region?.selection.kind === 'text' ? versionText(item, revisionId).slice(region.selection.start, region.selection.end) : entryText(item);
    const key = `${regionId}/${revisionId}`, changed = loadedKey !== key;
    const retainedDraft = notebook.snapshot.draft.views[noteDraftKey(entryId, draftRegion())];
    if (!retainedDraft && dirty && editor.value === text) { dirty = false; expectedRevisionId = revisionId; loadedKey = key; }
    if (retainedDraft && !dirty) { editor.value = retainedDraft.text; expectedRevisionId = retainedDraft.expectedRevisionId; dirty = true; loadedKey = key; }
    else if (changed && !dirty) { editor.value = text; expectedRevisionId = revisionId; loadedKey = key; }
    editor.readOnly = Boolean(region?.selection.kind === 'text' && revisionId !== item.activeRevisionId);
    apply.disabled = editor.readOnly;
    if (editor.readOnly) feedback.textContent = 'Saved version. The parent has newer text; this box remains available for reading.';
    else if (dirty && expectedRevisionId !== item.activeRevisionId) feedback.textContent = 'The source changed. Your draft is kept; Apply will reject a stale edit.';
    heading.textContent = region?.label ?? item.source.name ?? `${item.kind} note`; back.disabled = !regionId;
    // Native buttons preserve ordinary keyboard navigation through the saved hierarchy.
    tree.replaceChildren(button('Whole note', { 'aria-pressed': String(!regionId), onClick: () => navigate(null) }), ...notebook.snapshot.structure.regions.filter(child => child.entryId === entryId).map(child => {
      let depth = 0, parent = child; const seen = new Set();
      while (parent?.parentId && !seen.has(parent.id)) { seen.add(parent.id); depth++; parent = notebook.snapshot.structure.regions.find(r => r.id === parent.parentId); }
      return button(`${'↳ '.repeat(Math.min(depth + 1, 12))}${child.label}`, { 'aria-pressed': String(child.id === regionId), onClick: () => navigate(child.id) });
    }));
    const nextMediaKey = JSON.stringify([regionId, item.crop, item.strokeIndices, region?.strokeIndices, notebook.snapshot.structure.cuts, notebook.snapshot.structure.regions]);
    if (nextMediaKey !== mediaKey) {
      mediaKey = nextMediaKey; renderMedia(item, region);
      const crop = region?.selection.kind === 'rect' ? region.selection : item.crop ?? whole;
      for (const box of notebook.snapshot.structure.regions.filter(box => box.entryId === entryId && box.parentId === regionId && box.selection.kind === 'rect')) {
        const area = box.selection;
        media.append(button(box.label, { 'data-region-open': box.id, 'aria-label': `Open box ${box.label}`, style: { left: `${(area.x - crop.x) / crop.w * 100}%`, top: `${(area.y - crop.y) / crop.h * 100}%`, width: `${area.w / crop.w * 100}%`, height: `${area.h / crop.h * 100}%` }, onClick: event => { if (!event.ctrlKey) navigate(box.id); } }));
      }
    }
    const offset = region?.selection.kind === 'text' ? region.selection.start : 0;
    const textBoxes = notebook.snapshot.structure.regions.filter(box => box.entryId === entryId && box.parentId === regionId && box.selection.kind === 'text' && box.selection.revisionId === revisionId);
    textMap.hidden = !textBoxes.length; textMap.replaceChildren();
    if (textBoxes.length) {
      const boundaries = [...new Set([0, text.length, ...textBoxes.flatMap(box => [Math.max(0, box.selection.start - offset), Math.min(text.length, box.selection.end - offset)])])].sort((a, b) => a - b);
      for (let i = 1; i < boundaries.length; i++) {
        const start = boundaries[i - 1], end = boundaries[i], box = textBoxes.find(box => box.selection.start <= start + offset && box.selection.end >= end + offset);
        textMap.append(box ? button(text.slice(start, end), { 'data-region-open': box.id, 'aria-label': `Open box ${box.label}`, onClick: () => navigate(box.id) }) : document.createTextNode(text.slice(start, end)));
      }
    }
  }
  const unsubscribe = notebook.subscribe(render);
  root.openRegion = id => { if (id !== null && !notebook.snapshot.structure.regions.some(region => region.id === id && region.entryId === entryId)) throw new Error('Region not found'); navigate(id); };
  root.closeSurfaces = () => { if (original.matches(':popover-open')) original.hidePopover(); cancelGesture(); };
  root.dispose = () => { if (disposed) return; root.closeSurfaces(); disposed = true; unsubscribe(); abort.abort(); urls.forEach(url => URL.revokeObjectURL(url)); urls.clear(); };
  root.entryId = entryId;
  return root;
}
