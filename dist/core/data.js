/** Small data channel: caller owns fetching, authentication and scheduling. */
export class DataChannel extends EventTarget {
  #snapshot;
  constructor(initial = {}) {
    super();
    this.#snapshot = Object.freeze({ ...initial });
  }
  get snapshot() { return this.#snapshot; }
  update(patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new TypeError('Expected an object patch');
    this.#snapshot = Object.freeze({ ...this.#snapshot, ...patch });
    this.dispatchEvent(new Event('change'));
  }
  subscribe(listener, { signal } = {}) {
    if (signal?.aborted) return () => {};
    const notify = () => listener(this.snapshot);
    this.addEventListener('change', notify, { signal });
    try { notify(); } catch (error) { this.removeEventListener('change', notify); throw error; }
    return () => this.removeEventListener('change', notify);
  }
}

export function formatMetric(value, format = 'text', currency = 'USD') {
  if (format === 'text') return String(value ?? '—');
  if (value === '' || value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  const options = format === 'currency'
    ? { style: 'currency', currency, maximumFractionDigits: 0 }
    : { maximumFractionDigits: 1 };
  try { return new Intl.NumberFormat('en-US', options).format(Number(value)); }
  catch { return '—'; }
}

export function contentURL(value, base) {
  const url = new URL(value, base);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new TypeError('Use an HTTP(S) URL without embedded credentials');
  }
  return url.href;
}

/**
 * Source-owned selection on the existing DataChannel. Each call creates an
 * isolated selection, even for the same source/scope. Share the owner explicitly
 * to share selection; bind once per consumer lifetime. No repository or permission
 * is implied. Owners must validate target and revision at the authoritative write.
 */
export function createScopedContext({ sourceId, scopeId } = {}) {
  const id = value => typeof value === 'string' && value.trim().length > 0;
  const revisionValue = value => id(value) || Number.isSafeInteger(value) && value >= 0;
  if (!id(sourceId) || !id(scopeId)) throw new TypeError('Explicit source and scope IDs required');
  const channel = new DataChannel({ sourceId, scopeId, recordId: null, revision: null, state: 'missing', error: '', generation: 0 });
  const life = new AbortController();
  function publish({ recordId = null, revision = null, state = 'ready', error = '' } = {}) {
    life.signal.throwIfAborted();
    if (!['ready', 'loading', 'missing', 'error'].includes(state) ||
      recordId !== null && !id(recordId) || revision !== null && !revisionValue(revision) ||
      state === 'ready' && !id(recordId) || typeof error !== 'string') throw new TypeError('Invalid context selection');
    channel.update({ recordId, revision, state, error, generation: channel.snapshot.generation + 1 });
  }
  function bind() {
    life.signal.throwIfAborted();
    const consumer = new AbortController();
    const signal = AbortSignal.any([life.signal, consumer.signal]);
    const issued = new WeakSet();
    const isCurrent = target => !signal.aborted && target != null && issued.has(target) &&
      target.generation === channel.snapshot.generation;
    return Object.freeze({
      get snapshot() { signal.throwIfAborted(); return channel.snapshot; },
      signal,
      subscribe(listener, { signal: external } = {}) {
        return channel.subscribe(listener, { signal: external ? AbortSignal.any([signal, external]) : signal });
      },
      capture() {
        signal.throwIfAborted();
        const { state, revision, sourceId, scopeId, recordId, generation } = channel.snapshot;
        if (state !== 'ready' || revision === null) throw new Error('Context target or revision unavailable');
        const target = Object.freeze({ sourceId, scopeId, recordId, revision, generation });
        issued.add(target);
        return target;
      },
      isCurrent,
      assertCurrent(target) {
        if (!isCurrent(target)) throw new Error('Stale or foreign context target');
        return target;
      },
      dispose() { consumer.abort(); }
    });
  }
  return Object.freeze({ publish, bind, dispose() { life.abort(); } });
}
