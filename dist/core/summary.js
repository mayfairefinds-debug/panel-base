const FORMATS = new Set(['text', 'number', 'currency']);
const TONES = new Set(['neutral', 'accent', 'success', 'warning', 'danger']);
export const SUMMARY_THRESHOLDS = Object.freeze({ primaryAt: 64, compactAt: 160, previewAt: 260 });

/** Explicit caller-owned meaning. Never scrape content or invent a priority. */
export function normalizeSummary(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Summary requires an object');
  const text = (input, fallback = '') => input === undefined || input === null ? fallback : String(input);
  const ids = new Set();
  const items = (value.items ?? []);
  if (!Array.isArray(items)) throw new TypeError('Summary items must be an array');
  const normalized = items.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new TypeError('Each summary item requires an object');
    const id = text(item.id, String(index));
    if (ids.has(id)) throw new TypeError(`Duplicate summary item: ${id}`);
    ids.add(id);
    const format = item.format ?? (typeof item.value === 'number' ? 'number' : 'text');
    if (!FORMATS.has(format)) throw new TypeError('Unsupported summary value format');
    if (item.value !== null && item.value !== undefined && !['string', 'number', 'boolean'].includes(typeof item.value)) throw new TypeError('Summary values must be primitive');
    if (typeof item.value === 'number' && !Number.isFinite(item.value)) throw new TypeError('Summary values must be finite');
    return Object.freeze({ id, label: text(item.label), value: item.value ?? null, format, currency: text(item.currency, 'USD') });
  });
  let status = null;
  if (value.status !== undefined && value.status !== null) {
    if (typeof value.status !== 'object' || Array.isArray(value.status)) throw new TypeError('Summary status requires an object');
    const tone = value.status.tone ?? 'neutral';
    if (!TONES.has(tone)) throw new TypeError('Unsupported summary status tone');
    status = Object.freeze({ label: text(value.status.label), tone, live: value.status.live === true });
  }
  let tracker = null;
  if (value.tracker !== undefined && value.tracker !== null) {
    if (!Array.isArray(value.tracker.values) || !value.tracker.values.every(point => typeof point === 'number' && Number.isFinite(point))) throw new TypeError('Tracker requires finite numbers');
    tracker = Object.freeze({ label: text(value.tracker.label, 'Recent values'), values: Object.freeze(value.tracker.values.slice(-60)) });
  }
  return Object.freeze({ label: text(value.label, 'Information'), icon: text(value.icon, 'grid'), status, items: Object.freeze(normalized), tracker });
}

export function summaryLevel(width, thresholds = SUMMARY_THRESHOLDS) {
  const { primaryAt, compactAt, previewAt } = thresholds;
  if (![width, primaryAt, compactAt, previewAt].every(Number.isFinite) || width < 0 || primaryAt < 0 || primaryAt > compactAt || compactAt > previewAt) throw new TypeError('Summary thresholds must be finite and ordered');
  if (width >= previewAt) return 'preview';
  if (width >= compactAt) return 'compact';
  return width >= primaryAt ? 'primary' : 'signal';
}

export function formatSummaryValue(item, compact = false) {
  if (item.format === 'text') return item.value === null || item.value === undefined ? '—' : String(item.value);
  if (item.value === null || item.value === undefined || item.value === '' || !Number.isFinite(Number(item.value))) return '—';
  const options = { notation: compact ? 'compact' : 'standard', maximumFractionDigits: compact ? 1 : 0 };
  if (item.format === 'currency') Object.assign(options, { style: 'currency', currency: item.currency || 'USD' });
  try { return new Intl.NumberFormat('en-US', options).format(Number(item.value)); }
  catch { return '—'; }
}

export function summaryDescription(model) {
  return [model.label, ...model.items.map(item => `${item.label}: ${formatSummaryValue(item)}`), model.status?.label].filter(Boolean).join('. ');
}

export function trackerPoints(values, width = 100, height = 24) {
  if (!Array.isArray(values) || !values.every(Number.isFinite) || ![width, height].every(value => Number.isFinite(value) && value > 0)) throw new TypeError('Invalid tracker geometry');
  if (!values.length) return '';
  const min = Math.min(...values), max = Math.max(...values);
  const padding = Math.min(2, height / 2);
  return values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : index * width / (values.length - 1);
    const y = max === min ? height / 2 : height - padding - (value - min) / (max - min) * (height - 2 * padding);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(' ');
}

export function previewPosition(anchor, size, viewport, gap = 8) {
  const numbers = [anchor.left, anchor.top, anchor.right, anchor.bottom, size.width, size.height, viewport.width, viewport.height, gap];
  if (!numbers.every(Number.isFinite) || size.width < 0 || size.height < 0 || viewport.width < 0 || viewport.height < 0 || gap < 0) throw new TypeError('Invalid preview geometry');
  const below = anchor.bottom + gap;
  const top = below + size.height <= viewport.height - gap ? below : anchor.top - gap - size.height;
  return {
    left: Math.max(gap, Math.min(anchor.left, viewport.width - size.width - gap)),
    top: Math.max(gap, Math.min(top, viewport.height - size.height - gap)),
  };
}
