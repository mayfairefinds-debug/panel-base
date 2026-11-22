/** Selected-item photo state. No DOM, URLs, persistence or authorization policy. */
export function createPhotoSource({ repository, onChange = () => {} }) {
  const empty = () => ({ phase: 'disconnected', photos: Object.freeze([]), nextOffset: null, selectedId: null, variant: 'original', blob: null });
  let session = null, listing, download, revision = 0, fileRevision = 0, disposed = false, state = Object.freeze(empty());
  function publish(next) { state = Object.freeze({ ...next, photos: Object.freeze([...next.photos]) }); onChange(state); }
  function cancelFile() { fileRevision++; download?.abort(); }
  function cancel() { revision++; listing?.abort(); cancelFile(); }
  async function select(id, variant = 'original') {
    if (disposed || !session || !state.photos.some(photo => photo.id === id) || !['original', 'ai'].includes(variant)) return;
    cancelFile(); const current = fileRevision; download = new AbortController();
    publish({ ...state, phase: 'loading', selectedId: id, variant, blob: null });
    try {
      const blob = await repository.get({ ...session, photoId: id, variant, signal: download.signal });
      if (disposed || current !== fileRevision) return;
      publish({ ...state, phase: 'ready', blob });
    } catch {
      if (disposed || current !== fileRevision) return;
      publish({ ...state, phase: 'error', blob: null });
    }
  }
  async function load(append = false) {
    if (disposed || !session || append && state.nextOffset === null) return;
    const previous = append ? state.photos : [], offset = append ? state.nextOffset : 0;
    const selectedId = append ? state.selectedId : null, variant = append ? state.variant : 'original';
    cancel(); const current = revision; listing = new AbortController();
    publish({ ...empty(), phase: 'listing', photos: previous });
    try {
      const page = await repository.list({ ...session, offset, signal: listing.signal });
      if (disposed || current !== revision) return;
      const photos = [...new Map([...previous, ...page.photos].map(photo => [photo.id, photo])).values()];
      publish({ ...empty(), phase: photos.length ? 'loading' : 'empty', photos, nextOffset: page.nextOffset });
      if (photos.length) await select(selectedId || photos[0].id, variant);
    } catch {
      if (disposed || current !== revision) return;
      publish({ ...empty(), phase: 'error' });
    }
  }
  return Object.freeze({
    get state() { return state; },
    connect(value) { if (disposed) throw new Error('Photo source is disposed'); cancel(); session = { workspaceId: value.workspaceId, itemId: value.itemId, accessToken: value.accessToken }; return load(); },
    select, refresh: () => load(), more: () => { if (state.phase !== 'listing') return load(true); },
    disconnect() { cancel(); session = null; if (!disposed) publish(empty()); },
    dispose() { cancel(); session = null; disposed = true; state = Object.freeze(empty()); },
  });
}
