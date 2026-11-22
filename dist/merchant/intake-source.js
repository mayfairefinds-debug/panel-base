import { intakeValues, MAX_PHOTOS, AI_PHOTO_LIMIT } from './legacy/domain.mjs';
import { preferences } from './legacy/preferences.mjs';
import { typeOptions, typeCatalog, profileDefaults } from './legacy/src/item-types.js';
import { verifySavedForms } from './legacy/src/settings-sync.mjs';
import { workingItemFromSaved } from './legacy/src/working-item.mjs';

/** Same item/photo IDs and send stages as the existing application. */
export function createIntakeSource({ client, drafts, beforeResearch, onChange = () => {}, onSent = () => {} }) {
  let session, controller, generation = 0, disposed = false, saves = Promise.resolve(), settingsSaves = Promise.resolve();
  let state = Object.freeze({ phase: 'disconnected', draft: null, settings: null, message: '', persistence: '', settingsError: '' });
  const clone = value => structuredClone(value);
  function publish(patch) { state = Object.freeze({ ...state, ...patch }); onChange(state); }
  function persist(value, key = session.key) {
    const snapshot = clone(value); if (session?.key === key) publish({ persistence: 'saving' });
    const pending = saves.catch(() => {}).then(() => drafts.writeDraft(key, snapshot)); saves = pending;
    pending.then(() => { if (session?.key === key && saves === pending) publish({ persistence: 'saved' }); }, () => {
      if (session?.key === key && saves === pending) publish({ persistence: 'failed', message: 'Local photo storage failed. Keep this page open; your item is still here.' });
    });
    return pending;
  }
  function call(path, options = {}) { return client.call(path, { ...session, signal: controller.signal, ...options }); }
  function nextDraft(settings, type = settings.intake.types.lastType) {
    const config = typeOptions(settings.intake.types), catalog = typeCatalog(config);
    return drafts.newDraft({ ...settings.defaults, itemType: type, itemTypeLabel: catalog[type]?.category || catalog[type]?.label || '', typePreset: profileDefaults(config, type) });
  }
  function edit(patch) {
    if (state.phase !== 'ready' || state.draft.frozen) return;
    const draft = { ...clone(state.draft), ...clone(patch) }; publish({ draft, message: '' }); persist(draft).catch(() => {});
  }
  async function saveSettings(value) {
    if (!session || disposed || state.phase === 'busy') return;
    const settings = preferences({ ...value, updatedAt: Date.now() }), current = generation, actor = { ...session }, signal = controller.signal;
    publish({ settings, settingsError: '' });
    const pending = settingsSaves.catch(() => {}).then(async () => {
      signal.throwIfAborted();
      const result = await client.call('/preferences', { ...actor, signal, method: 'PUT', body: settings });
      verifySavedForms(settings, result);
      if (!disposed && current === generation && settingsSaves === pending) publish({ settingsError: '' });
    });
    settingsSaves = pending;
    try { await pending; }
    catch (error) { if (!disposed && current === generation) publish({ settingsError: error.message || 'Form choices have not saved. Retry before leaving this page.' }); }
  }
  return Object.freeze({
    get state() { return state; },
    async connect(value) {
      if (disposed) throw new Error('Intake is disposed');
      generation++; controller?.abort(); controller = new AbortController();
      session = { ...value, key: `${value.userId}:${value.workspaceId}` }; const current = generation;
      publish({ phase: 'loading', draft: null, settings: null, message: '', persistence: '', settingsError: '' });
      try {
        await Promise.all([saves.catch(() => {}), settingsSaves.catch(() => {})]);
        if (disposed || current !== generation) return;
        const [result, stored] = await Promise.all([call('/preferences'), drafts.readDraft(session.key)]);
        if (disposed || current !== generation) return;
        const settings = preferences(result.preferences), draft = stored || nextDraft(settings);
        publish({ phase: 'ready', settings, draft, persistence: stored ? 'saved' : '' });
      } catch (error) { if (!disposed && current === generation) publish({ phase: 'error', message: error.message }); }
    },
    edit,
    editDetail(type, key, value) { edit({ typeDetails: { ...state.draft.typeDetails, [type]: { ...state.draft.typeDetails?.[type], [key]: value } } }); },
    selectType(type) {
      if (!state.settings || state.phase !== 'ready' || state.draft.frozen || type === state.draft.itemType) return;
      const config = typeOptions(state.settings.intake.types), catalog = typeCatalog(config);
      if (!config.enabled.includes(type)) return;
      edit({ itemType: type, itemTypeLabel: catalog[type].category || catalog[type].label,
        typeDetails: { ...state.draft.typeDetails, [type]: state.draft.typeDetails[type] || profileDefaults(config, type) } });
      saveSettings({ ...state.settings, intake: { ...state.settings.intake, types: { ...config, lastType: type } } });
    },
    saveSettings,
    async installReturned(data, expectedId) {
      if (state.phase !== 'ready' || !session || state.draft.id !== expectedId) throw new Error('The working item changed. Open Return to intake again.');
      if (data.item.workspace_id !== session.workspaceId) throw new Error('This item belongs to another workspace.');
      const current = generation, config = typeOptions(state.settings.intake.types), draft = workingItemFromSaved(data, typeCatalog(config), config.enabled);
      // Signed/private URLs and credentials never become durable draft data.
      draft.photos = draft.photos.map(({ url, ...photo }) => photo);
      publish({ phase: 'busy', message: 'Returning saved item…' });
      try { await persist(draft); }
      catch (error) { if (!disposed && current === generation) publish({ phase: 'ready' }); throw error; }
      if (!disposed && current === generation) publish({ phase: 'ready', draft, message: 'Same item returned. Existing photos and research are retained.' });
    },
    async clearDraft() {
      if (state.phase !== 'ready' || !session) return;
      const current = generation, draft = nextDraft(state.settings, state.draft.itemType);
      await persist(draft);
      if (!disposed && current === generation) publish({ draft, message: '' });
    },
    async addPhotos(photos, expectedId) {
      if (state.phase !== 'ready' || state.draft.frozen || state.draft.id !== expectedId) return;
      if (state.draft.photos.length + photos.length > MAX_PHOTOS) throw new Error(`Keep up to ${MAX_PHOTOS} photos per item.`);
      edit({ photos: [...state.draft.photos, ...photos] }); await saves;
    },
    async send() {
      if (state.phase !== 'ready' || !session) return;
      const value = clone(state.draft), current = generation, actor = { ...session }, signal = controller.signal;
      const guard = () => { signal.throwIfAborted(); if (disposed || current !== generation) throw new DOMException('Session changed', 'AbortError'); };
      const invoke = async (path, options = {}) => { guard(); const result = await client.call(path, { ...actor, signal, ...options }); guard(); return result; };
      const remember = async draft => { guard(); publish({ draft }); await persist(draft, actor.key); guard(); };
      try { intakeValues({ ...value, photoCount: value.photos.length }); }
      catch (error) { publish({ message: error.message }); return; }
      publish({ phase: 'busy', message: 'Saving item…' });
      try {
        if(!value.frozen&&beforeResearch&&!await beforeResearch(value.existingItem?value.id:null)){guard();publish({phase:'ready',message:'Check the token cost before sending to AI.'});return;}
        guard();
        let frozen = { ...value, photoOrderRequestId: value.photoOrderRequestId || crypto.randomUUID(), frozen: true };
        await remember(frozen);
        const result = await invoke('/intake', { method: 'POST', body: { ...frozen, photos: undefined, photoCount: value.photos.length } });
        if (!result.alreadySent) {
          frozen = { ...frozen, version: result.item.version }; await remember(frozen);
          for (let i = 0; i < value.photos.length; i++) {
            if (value.photos[i].saved) continue;
            const order = value.photos.filter(photo => photo.saved).length + value.photos.slice(0, i).filter(photo => !photo.saved).length;
            publish({ message: `Uploading photo ${i + 1} of ${value.photos.length}…` });
            await invoke(`/items/${value.id}/photos/${value.photos[i].id}`, { method: 'PUT', body: { ...value.photos[i], version: result.item.version, ai: order < AI_PHOTO_LIMIT ? value.photos[i].ai : undefined, order } });
          }
          const ordered = await invoke(`/items/${value.id}/photos`, { method: 'PATCH', body: { version: result.item.version, requestId: frozen.photoOrderRequestId, ids: value.photos.map(photo => photo.id) } });
          frozen = { ...frozen, version: ordered.version }; await remember(frozen);
          if(beforeResearch&&!await beforeResearch(value.id))throw Error('Check the updated token cost before sending to AI.');
          publish({ message: 'Sending to AI…' }); await invoke(`/items/${value.id}/research`, { method: 'POST', body: {} });
        }
        if (disposed || current !== generation) return;
        const settings = preferences({ ...state.settings, defaults: { cost: value.cost, quantity: value.quantity, bin: value.bin } });
        const draft = nextDraft(settings, value.itemType); await remember(draft);
        publish({ phase: 'ready', draft, settings, message: 'Sent to AI. Review its progress in the queue.' });
        await saveSettings(settings); if (!disposed && current === generation) onSent(result.item.id);
      } catch (error) {
        if (disposed || current !== generation) return;
        publish({ phase: 'ready', message: `${error.message} Use Retry send to resume this same item.` });
      }
    },
    disconnect() { generation++; controller?.abort(); session = null; publish({ phase: 'disconnected', draft: null, settings: null, message: '', persistence: '', settingsError: '' }); },
    dispose() { generation++; controller?.abort(); session = null; disposed = true; state = Object.freeze({ phase: 'disconnected', draft: null, settings: null, message: '', persistence: '', settingsError: '' }); },
  });
}
