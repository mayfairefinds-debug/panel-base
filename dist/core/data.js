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
