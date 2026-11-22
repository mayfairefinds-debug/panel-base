import '../components/preview.js';
import { element, image } from '../atoms/ui.js';
import { button, input, select, field, toggle, slider, stepper, fileDropZone } from '../atoms/inputs.js';
import { stack, grid, tabs } from '../atoms/layout.js';
import { pagination } from '../atoms/navigation.js';
import { banner, spinner, modal } from '../atoms/overlays.js';
import { MediaCapture, mediaError } from '../platform/peripherals.js';
import { typeOptions, typeCatalog, intakeFormFields, itemTypes, detailFields, materialTests, itemSources, conditionOptions } from './legacy/src/item-types.js';
import { WEIGHT_UNITS, weightToGrams, gramsToWeight } from './legacy/src/measurements.mjs';
import { photoFromFile, photoFromCanvas, frame, focusPoint, requestFocus } from './legacy/src/camera.js';
import { returnNeedsChoice, workingItemFromSaved } from './legacy/src/working-item.mjs';
import { productClassifications, productClassification } from './marketplace-policy.js';

/** Base controls around the existing quick-intake draft and Send to AI contract. */
export function createIntakeView({ source, loadSavedPhoto, formHost }) {
  const root = element('section', { 'aria-label': 'Quick inventory entry', className: 'merchant-intake' });
  const message = element('div', { 'aria-live': 'polite' }), body = formHost || element('div'), captureArea = element('div', { className: 'merchant-cameras' });
  if(formHost){formHost.classList.add('merchant-intake');root.setAttribute('aria-label','Inventory cameras');root.append(captureArea);}else root.append(message,captureArea,body);
  let structure = '', renderedItemId, processing = 0, controls = [], customizer, selectedTabs, visibleType, photoKey = '', photoHost, submit, fields, persistence, captureAll, addCamera, cameraRow, photoRequest = new AbortController();
  const cameras = [], urls = new Set();
  function releasePhotos() { photoRequest.abort(); photoRequest = new AbortController(); for (const url of urls) URL.revokeObjectURL(url); urls.clear(); }
  function stopInputs() { for (const camera of cameras) { camera.media.cancel(); camera.video.srcObject = null; camera.status.textContent = 'Camera off';camera.start.hidden=false;camera.capture.disabled=true;camera.settings.hide(); } }
  function report(error) { message.replaceChildren(banner(error.message || String(error), { tone: 'danger' })); }
  async function collectPhotos(produce) {
    const id = source.state.draft?.id;
    if (source.state.phase !== 'ready' || source.state.draft.frozen) return;
    processing++; if (submit) submit.disabled = true;
    try { await source.addPhotos(await produce(), id); } catch (error) { report(error); }
    finally { processing--; if (submit) submit.disabled = source.state.phase !== 'ready' || processing > 0; }
  }
  function control(node, read, change) {
    controls.push({ node, read });
    node.addEventListener(node.tagName === 'SELECT' ? 'change' : 'input', () => { try { change(node.value); node.setCustomValidity(''); } catch (error) { node.setCustomValidity(error.message); node.reportValidity(); } });
    return node;
  }
  function customize(adding = false) {
    customizer?.dispose();
    const state = source.state, id = adding ? `custom_${crypto.randomUUID().replaceAll('-', '').slice(0, 10)}` : state.draft.itemType;
    const config = typeOptions(state.settings.intake.types), catalog = typeCatalog(config), original = catalog[id];
    const name = input({ required: true, maxLength: 35, value: original?.label || '', 'aria-label': 'Tab name', disabled: id === 'auto' });
    const choices = Object.values(itemTypes).filter(type => type.label !== 'Auto').map(type => type.label);
    const initialCategory = original?.category || (original && choices.includes(original.label) ? original.label : '');
    if (initialCategory && !choices.includes(initialCategory)) choices.push(initialCategory);
    const category = select([{ value: '', label: 'Use tab name' }, ...choices], { value: initialCategory, label: 'Tab category', disabled: id === 'auto' });
    const chosen = new Set(config.profiles[id]?.entryFields || ['magnet', 'metalTest']), checkboxes = [];
    const choiceHost = element('div', { className: 'merchant-field-choices' });
    const choicesNodes = Object.entries(intakeFormFields).map(([key, info]) => { const node = toggle(info.label, { checked: chosen.has(key) }); checkboxes.push([key, node.querySelector('input')]); return node; });
    function showChoices(page) { choiceHost.replaceChildren(...choicesNodes.slice((page-1)*6,page*6)); }
    showChoices(1);
    const editor = element('form', { 'aria-label': adding ? 'Create intake tab' : 'Customize intake tab' }, [
      field('Tab name', name), ...(id !== 'auto' ? [field('Category for new items', category)] : []),
      element('p', {}, 'Paid each and measured weight stay visible. Choose the other fields for this tab.'),
      choiceHost, pagination({ page: 1, pages: Math.ceil(choicesNodes.length/6), onChange: showChoices }),
    ]);
    const status = element('div', { role: 'status' }); editor.append(status);
    const save = button(adding ? 'Create tab' : 'Save tab', { type: 'submit', variant: 'primary' }); editor.append(save);
    editor.addEventListener('submit', async event => {
      event.preventDefault(); if (!editor.reportValidity() || save.disabled) return;
      const current = source.state; if (!current.settings || current.draft.id !== state.draft.id) return;
      save.disabled = true;
      const next = structuredClone(current.settings), types = typeOptions(next.intake.types);
      if (adding) {
        if (types.custom.length >= 8) { status.textContent = 'Up to eight custom tabs are supported.'; save.disabled = false; return; }
        types.custom.push({ id, label: name.value.trim(), category: category.value || name.value.trim(), fields: [] });
      } else if (id !== 'auto') {
        const tab = types.custom.find(tab => tab.id === id); tab.label = name.value.trim(); tab.category = category.value || name.value.trim();
      }
      types.profiles[id] = { ...types.profiles[id], entryFields: checkboxes.filter(([, node]) => node.checked).map(([key]) => key) };
      types.lastType = id; next.intake.types = types;
      await source.saveSettings(next);
      if (source.state.settingsError) { status.textContent = source.state.settingsError; save.disabled = false; return; }
      if (source.state.draft?.id === state.draft.id) { source.selectType(id); customizer?.dispose(); customizer = null; }
    });
    customizer = modal({ title: adding ? 'Create an intake tab' : 'Customize this tab', content: editor }); customizer.show();
  }
  function optional(key, type) {
    const common = ['name', 'quantity', 'size', 'notes', 'storage', 'magnet'].includes(key), property = key === 'storage' ? 'bin' : key;
    const read = state => (common ? state.draft[property] || '' : state.draft.typeDetails?.[type]?.[key] || '') || (key === 'origin' ? 'unknown' : '');
    const change = value => common ? source.edit({ [property]: value }) : source.editDetail(type, key, value);
    if (key === 'quantity' && source.state.settings.intake.quantityControl === 'stepper') {
      const wrapper = stepper({ min: 1, max: 1000000, value: Number(read(source.state)) || 1, label: 'Quantity' });
      const number = control(wrapper.querySelector('input'), read, change), group = field('Quantity', number);
      group.insertBefore(wrapper, number); wrapper.insertBefore(number, wrapper.lastChild); return group;
    }
    let node;
    const choices = key === 'magnet' ? [{ value: '', label: 'Not tested' }, 'Not attracted', 'Attracted', 'Slight attraction'] : key === 'metalTest' ? [{ value: '', label: 'Not tested' }, ...materialTests] : key === 'origin' ? Object.entries(itemSources).map(([value, label]) => ({ value, label })) : key === 'condition' ? [{ value: '', label: 'Not assessed' }, ...conditionOptions] : null;
    if (choices) node = select(choices, { label: intakeFormFields[key].label });
    else node = input({ type: key === 'notes' ? 'textarea' : key === 'quantity' ? 'number' : 'text', maxLength: key === 'notes' ? 5000 : key === 'construction' ? 1500 : 500,
      ...(key === 'quantity' ? { min: 1, max: 1000000, step: 1 } : {}), inputMode: ['decimal', 'count'].includes(detailFields[key]?.kind) ? 'decimal' : undefined,
      rows: key === 'notes' ? 3 : undefined, 'aria-label': intakeFormFields[key].label });
    return field(intakeFormFields[key].label, control(node, read, change), { hint: detailFields[key]?.help });
  }
  function cameraSlot(index) {
    const media = new MediaCapture(), video = element('video', { autoplay: true, muted: true, playsInline: true, tabindex: 0, 'aria-label': `Camera ${index + 1} preview · click to focus` });
    const status = element('p', { role: 'status' }, 'Camera off'), saved = source.state.settings.cameraIds[index] || '';
    const picker = select([{ value: '', label: 'System default' }, ...(saved ? [{ value: saved, label: 'Saved camera' }] : [])], { value: saved, label: `Camera ${index + 1}` });
    const zoom = slider({ min: 1, max: 4, step: .1, value: source.state.settings.zoom[index] || 1, label: `Camera ${index + 1} zoom` });
    async function refresh() {
      try {
        const devices = (await media.devices()).filter(device => device.kind === 'videoinput');
        const value = picker.value; picker.replaceChildren(element('option', { value: '' }, 'System default'), ...devices.map((device, n) => element('option', { value: device.deviceId }, device.label || `Camera ${n + 1}`)));
        if ([...picker.options].some(option => option.value === value)) picker.value = value;
      } catch (error) { status.textContent = mediaError(error); }
    }
    const start = button('Enable', { 'aria-label':`Enable camera ${index + 1}`, onClick: async () => {
      if (source.state.phase !== 'ready' || source.state.draft.frozen) return;
      const id = source.state.draft.id; status.textContent = 'Waiting for camera permission…';
      try {
        const stream = await media.open('video', picker.value);
        if (!root.isConnected || source.state.draft?.id !== id || source.state.phase !== 'ready') { media.cancel(); return; }
        video.srcObject = stream; await video.play();start.hidden=true;capture.disabled=false; status.textContent = 'Camera on'; await refresh();
      } catch (error) { if (error.name !== 'AbortError') status.textContent = mediaError(error); }
    } });
    picker.addEventListener('change', () => {
      media.cancel(); video.srcObject = null;start.hidden=false;capture.disabled=true; status.textContent = 'Camera off';
      const settings = structuredClone(source.state.settings); settings.cameraIds[index] = picker.value; source.saveSettings(settings);
    });
    video.style.transform = `scale(${zoom.value})`;
    zoom.addEventListener('input', () => { video.style.transform = `scale(${zoom.value})`; });
    zoom.addEventListener('change', () => { const settings = structuredClone(source.state.settings); settings.zoom[index] = Number(zoom.value); source.saveSettings(settings); });
    async function focus(point) {
      if (!point) return;
      try { const result = await requestFocus(media.stream?.getVideoTracks()[0], point, navigator.mediaDevices?.getSupportedConstraints?.()); status.textContent = result.message; }
      catch (error) { status.textContent = mediaError(error); }
    }
    video.addEventListener('click', event => focus(focusPoint(video.getBoundingClientRect(), event.clientX, event.clientY, Number(zoom.value))));
    video.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); focus({ x: .5, y: .5 }); } });
    const capture = button('Capture', { 'aria-label':`Capture camera ${index + 1}`,disabled:true, onClick: async () => {
      await collectPhotos(async () => [await photoFromCanvas(frame(video, Number(zoom.value)))]);
    } });
    const settings=element('base-preview',{interactive:true,label:`Camera ${index+1} settings`});
    const configure=button('⚙',{'aria-label':`Camera ${index+1} settings`,onClick:()=>{settings.show(configure);picker.focus();}});
    settings.append(stack([field(`Camera ${index+1}`,picker),button('Refresh devices',{onClick:refresh}),field('Zoom',zoom),button(`Stop camera ${index+1}`,{onClick:()=>{media.cancel();video.srcObject=null;start.hidden=false;capture.disabled=true;status.textContent='Camera off';settings.hide();}})],{className:'merchant-camera-settings'}));
    const slot = { media, video, status, picker, zoom, start, capture,settings }; cameras.push(slot);
    return element('div', { className: 'merchant-camera','aria-label':`Camera ${index+1} tile` }, [
      element('div',{className:'merchant-camera-preview'},video),stack([element('span',{},`Camera ${index+1}`),configure],{direction:'row',className:'merchant-camera-heading'}),
      status,stack([start,capture],{direction:'row',className:'merchant-camera-actions'}),settings]);
  }

  function renderPhotos(state) {
    const key = state.draft.photos.map(photo => photo.id).join('|'); if (key === photoKey) return; photoKey = key; releasePhotos();
    photoHost.replaceChildren(...state.draft.photos.map((photo, index) => {
      const blob = new Blob([Uint8Array.from(atob(photo.original || photo.ai || ''), char => char.charCodeAt(0))], { type: 'image/jpeg' });
      const url = photo.original ? URL.createObjectURL(blob) : photo.url; if (photo.original) urls.add(url);
      const move = direction => { const photos = [...source.state.draft.photos]; [photos[index], photos[index + direction]] = [photos[index + direction], photos[index]]; source.edit({ photos }); };
      const picture = image(url, { alt: `Product photo ${index + 1}` });
      const enlarge = button(picture, { 'aria-label': `Enlarge photo ${index + 1}`, onClick: () => {
        const src = figure.querySelector('img')?.src; if (!src) return;
        customizer?.dispose(); customizer = modal({ title: `Product photo ${index + 1}`, content: image(src, { alt: `Product photo ${index + 1}`, style: { maxWidth: '80vw', maxHeight: '70dvh', objectFit: 'contain' } }) }); customizer.show();
      } });
      const figure = element('figure', {}, [enlarge, element('figcaption', {}, `Photo ${index + 1}${index < 4 ? ' · AI' : ''}`),
        stack([button('←', { 'aria-label': `Move photo ${index + 1} earlier`, disabled: index === 0, onClick: () => move(-1) }),
          button('→', { 'aria-label': `Move photo ${index + 1} later`, disabled: index === state.draft.photos.length - 1, onClick: () => move(1) }),
          button('Remove', { disabled: photo.saved, title: photo.saved ? 'Existing inventory photos are retained' : undefined, 'aria-label': `Remove photo ${index + 1}`, onClick: () => source.edit({ photos: source.state.draft.photos.filter(value => value.id !== photo.id) }) })], { direction: 'row' })]);
      if (photo.saved && loadSavedPhoto) {
        const signal = photoRequest.signal, itemId = state.draft.id;
        loadSavedPhoto({ itemId, photoId: photo.id, signal }).then(blob => {
          if (signal.aborted || source.state.draft?.id !== itemId || !figure.isConnected) return;
          const value = URL.createObjectURL(blob); urls.add(value); picture.replaceWith(image(value, { alt: `Product photo ${index + 1}` }));
        }).catch(() => {});
      }
      return figure;
    }));
  }
  root.update = state => {
    message.replaceChildren(...(state.message ? [banner(state.message, { tone: state.phase === 'error' ? 'danger' : 'info' })] : []),
      ...(state.settingsError ? [banner(state.settingsError, { tone: 'warning' }), button('Retry saving tab settings', { onClick: () => source.saveSettings(source.state.settings) })] : []));
    if (!state.draft) {
      structure = ''; stopInputs(); cameras.length = 0; captureArea.replaceChildren(); releasePhotos(); customizer?.dispose(); customizer = null;
      body.replaceChildren(...(formHost?[message]:[]),state.phase === 'loading' ? spinner('Loading your intake settings') : element('p', {}, 'Sign in and choose your workspace to add inventory.')); return;
    }
    const config = typeOptions(state.settings.intake.types), catalog = typeCatalog(config);
    const key = `${state.draft.id}:${JSON.stringify([config.custom, config.profiles, state.settings.intake.weightUnit, state.settings.intake.costControl])}`;
    if (structure !== key) {
      if (renderedItemId && renderedItemId !== state.draft.id) { customizer?.dispose(); customizer = null; }
      renderedItemId = state.draft.id; structure = key; controls = []; photoKey = ''; releasePhotos();
      if (!cameras.length) {
        captureAll = button('Capture enabled cameras', { onClick: async () => {
          const enabled = cameras.filter(camera => camera.media.stream);
          if (!enabled.length) { report(new Error('Enable a camera first.')); return; }
          await collectPhotos(() => Promise.all(enabled.map(camera => photoFromCanvas(frame(camera.video, Number(camera.zoom.value))))));
        } });
        cameraRow=element('div',{className:'merchant-camera-row','aria-label':'Intake cameras',tabIndex:0});
        addCamera=button('+',{'aria-label':'Add camera',title:'Add a camera (up to three)',onClick:()=>{if(source.state.phase!=='ready'||source.state.draft.frozen||cameras.length>=3)return;const tile=cameraSlot(cameras.length);cameraRow.insertBefore(tile,addCamera);root.update(source.state);tile.scrollIntoView({block:'nearest',inline:'end'});}});
        cameraRow.append(cameraSlot(0),addCamera);captureArea.replaceChildren(cameraRow,captureAll);
      }
      const cost = control(input({ inputMode: 'decimal', required: true, 'aria-label': 'Paid each ($)' }), state => state.draft.cost, value => source.edit({ cost: value }));
      const unit = select(Object.entries(WEIGHT_UNITS).map(([value, data]) => ({ value, label: data.label })), { value: state.settings.intake.weightUnit, label: 'Weight unit' });
      const weight = control(input({ inputMode: 'decimal', required: true, 'aria-label': 'Measured weight' }), state => gramsToWeight(state.draft.weight, unit.value), value => source.edit({ weight: weightToGrams(value, unit.value) }));
      unit.addEventListener('change', () => { weight.value = gramsToWeight(source.state.draft.weight, unit.value); const settings = structuredClone(source.state.settings); settings.intake.weightUnit = unit.value; source.saveSettings(settings); });
      const form = element('form', { 'aria-label': 'Quick inventory entry' });
      fields = element('fieldset');
      fields.append(stack([field('Paid each ($)', cost), field('Measured weight', weight), field('Unit', unit)], { direction: 'row', className: 'merchant-intake-core' }));
      const kind = control(select(Object.entries(productClassifications).map(([value, label]) => ({ value, label })), { label: 'Product classification' }), state => state.draft.classification ?? productClassification({ inspection_results: { pricing_details: state.draft.typeDetails?.[state.draft.itemType] } }), value => source.edit({ classification: value }));
      fields.append(field('Product classification', kind, { hint: 'Handmade selects Etsy after approval when its connector is available, connected and enabled.' }));
      if (state.settings.intake.weightControl === 'slider') {
        const grams = slider({ min: 0, max: state.settings.intake.weightMax, step: .001, label: 'Measured grams slider' });
        control(grams, state => { grams.max = Math.max(state.settings.intake.weightMax, Number(state.draft.weight || 0)); return state.draft.weight || '0'; }, value => source.edit({ weight: value === '0' ? '' : weightToGrams(value) }));
        fields.append(field('Measured grams', grams));
      }
      if (state.settings.intake.costControl === 'presets') fields.append(stack(['1', '2', '5', '10'].map(amount => button(`$${amount}`, { onClick: () => source.edit({ cost: amount }) })), { direction: 'row' }));
      selectedTabs = tabs(config.enabled.map(id => ({ id, label: catalog[id].label,
        content: grid([...(id !== 'auto' ? [element('p', { className: 'merchant-muted', style: { gridColumn: '1 / -1' } }, `Category: ${catalog[id].category || catalog[id].label}`)] : []),
          ...config.profiles[id].entryFields.map(key => optional(key, id))], { min: '220px', className: 'merchant-intake-fields' }) })), {
        selected: config.enabled.includes(state.draft.itemType) ? state.draft.itemType : 'auto', onChange: id => { visibleType = id; source.selectType(id); },
      });
      selectedTabs.querySelector('[role=tablist]').setAttribute('aria-label', 'Item details tabs');
      fields.append(selectedTabs, stack([button('+ Create tab', { disabled: config.custom.length >= 8, onClick: () => customize(true) }), button('Customize tab', { onClick: () => customize() })], { direction: 'row' }));
      const fileInput = fileDropZone({ accept: 'image/jpeg,image/png,image/webp', multiple: true, label: 'Add product photos', onFiles: async files => {
        await collectPhotos(() => { if (files.length + source.state.draft.photos.length > 10) throw new Error('Keep up to ten product photos.'); return Promise.all(files.map(photoFromFile)); });
      } });
      photoHost = element('div', { className: 'merchant-intake-photos', 'aria-label': 'Product photos' });
      fields.append(fileInput, element('p', { className: 'merchant-muted' }, 'Keep up to ten photos. The first four go to AI; all stay with the item.'), photoHost);
      submit = button(state.draft.frozen ? 'Retry send' : 'Send to AI', { type: 'submit', variant: 'primary' });
      persistence = element('output', { 'aria-live': 'polite' });
      const clear = button('Clear current item', { onClick: async () => {
        if (source.state.phase !== 'ready') return;
        customizer?.dispose();
        const accepted = await new Promise(resolve => {
          const decision = modal({ title: 'Clear current item?', content: 'Discard this local working draft and its photos? Any item already saved to inventory is retained.',
            footer: [button('Cancel', { onClick: () => decision.close('cancel') }), button('Clear draft', { variant: 'danger', onClick: () => decision.close('confirm') })],
            onClose: result => { decision.dispose(); if (customizer === decision) customizer = null; resolve(result === 'confirm'); } });
          customizer = decision; decision.show();
        });
        if (accepted) await source.clearDraft();
      } });
      form.append(fields, stack([submit, clear, persistence], { direction: 'row', className: 'merchant-intake-actions' }));
      form.addEventListener('submit', event => { event.preventDefault(); if (!processing && form.reportValidity()) source.send(); });
      body.replaceChildren(...(formHost?[message]:[]),form);
    }
    fields.disabled = state.phase === 'busy' || state.draft.frozen;
    if (visibleType !== state.draft.itemType && config.enabled.includes(state.draft.itemType)) { visibleType = state.draft.itemType; selectedTabs.select(visibleType); }
    submit.disabled = state.phase !== 'ready' || processing > 0; submit.textContent = state.phase === 'busy' ? 'Sending…' : state.draft.frozen ? 'Retry send' : 'Send to AI';
    persistence.textContent = state.persistence === 'saved' ? 'Draft saved on this device' : state.persistence === 'saving' ? 'Saving draft…' : state.persistence === 'failed' ? 'Draft not saved' : '';
    for (const camera of cameras){const disabled=state.phase!=='ready'||state.draft.frozen;camera.start.disabled=camera.picker.disabled=camera.zoom.disabled=disabled;camera.capture.disabled=disabled||!camera.media.stream;}
    addCamera.disabled=state.phase!=='ready'||state.draft.frozen||cameras.length>=3;
    captureAll.disabled = state.phase !== 'ready' || state.draft.frozen;
    for (const { node, read } of controls) if (document.activeElement !== node) node.value = read(state);
    renderPhotos(state);
  };
  root.formView = body;
  root.stopInputs = () => { stopInputs(); customizer?.dispose(); customizer = null; };
  root.returnItem = async data => {
    const state = source.state;
    if (state.phase !== 'ready') return;
    const config = typeOptions(state.settings.intake.types);
    const incoming = workingItemFromSaved(data, typeCatalog(config), config.enabled);
    if (returnNeedsChoice(state.draft, incoming)) {
      customizer?.dispose();
      const accepted = await new Promise(resolve => {
        const decision = modal({ title: 'Replace the current working draft?', content: 'Keep the current draft, or replace it with this saved item. Existing inventory and research are retained.',
          footer: [button('Keep current draft', { onClick: () => decision.close('cancel') }), button('Return saved item', { onClick: () => decision.close('confirm') })],
          onClose: result => { decision.dispose(); if (customizer === decision) customizer = null; resolve(result === 'confirm'); } });
        customizer = decision; decision.show();
      });
      if (!accepted) return;
    }
    try { await source.installReturned(data, state.draft.id); } catch (error) { report(error); }
  };
  root.dispose = () => { root.stopInputs(); releasePhotos(); root.replaceChildren(); if(formHost)formHost.replaceChildren(); };
  root.update(source.state); return root;
}
