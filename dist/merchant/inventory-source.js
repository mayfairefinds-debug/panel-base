/** Application-owned async state; no DOM, storage or authentication policy. */
export function createInventorySource({ repository, onChange = () => {} }) {
  let session = null, controller, revision = 0, disposed = false;
  let state = Object.freeze({ phase: 'disconnected', items: Object.freeze([]), nextOffset: null, error: null });
  function publish(next) {
    state = Object.freeze({ ...next, items: Object.freeze([...next.items]) });
    onChange(state);
  }
  function cancel() { revision++; controller?.abort(); }
  async function load(append = false) {
    if (disposed || !session || append && (state.phase !== 'ready' || state.nextOffset === null)) return;
    const previous = append ? state.items : [], offset = append ? state.nextOffset : 0;
    cancel(); const current = revision; controller = new AbortController();
    publish({ phase: 'loading', items: previous, nextOffset: null, error: null });
    try {
      const page = await repository.list({ ...session, offset, limit: 50, signal: controller.signal });
      if (disposed || current !== revision) return;
      const unique = new Map([...previous, ...page.items].map(item => [item.id, item]));
      publish({ phase: 'ready', items: [...unique.values()], nextOffset: page.nextOffset, error: null });
    } catch (error) {
      if (disposed || current !== revision) return;
      publish({ phase: 'error', items: [], nextOffset: null, error: error.code || 'service_error' });
    }
  }
  return Object.freeze({
    get state() { return state; },
    connect(value) {
      if (disposed) throw new Error('Inventory source is disposed');
      cancel(); session = { workspaceId: value.workspaceId, accessToken: value.accessToken };
      return load();
    },
    refresh: () => load(),
    more: () => load(true),
    disconnect() { cancel(); session = null; if (!disposed) publish({ phase: 'disconnected', items: [], nextOffset: null, error: null }); },
    dispose() { cancel(); session = null; disposed = true; state = Object.freeze({ phase: 'disconnected', items: Object.freeze([]), nextOffset: null, error: null }); },
  });
}
