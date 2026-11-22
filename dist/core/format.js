export function formatValue(value, { type, locale = 'en-US', currency = 'USD', compact = false, digits = 2, signDisplay = 'auto' } = {}) {
  if (value === null || value === undefined || (typeof value === 'number' && !Number.isFinite(value))) return '—';
  if (type === 'date' || value instanceof Date) {
    const date = new Date(value); return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
  }
  if (type === 'boolean' || typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value !== 'number' && !['number', 'currency', 'percent', 'compact'].includes(type)) return String(value);
  const number = Number(value); if (!Number.isFinite(number)) return '—';
  const options = { maximumFractionDigits: digits, signDisplay, notation: compact || type === 'compact' ? 'compact' : 'standard' };
  if (type === 'currency') Object.assign(options, { style: 'currency', currency });
  if (type === 'percent') options.style = 'percent';
  return new Intl.NumberFormat(locale, options).format(number);
}
export function relativeTime(value, { now = Date.now(), locale = 'en-US' } = {}) {
  const seconds = (new Date(value).getTime() - Number(now)) / 1000;
  if (!Number.isFinite(seconds)) return '—';
  const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
  const [unit, divisor] = units.find(([, length]) => Math.abs(seconds) >= length) || units.at(-1);
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.round(seconds / divisor), unit);
}
export class EventBus extends EventTarget {
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  on(type, callback, { signal } = {}) { const listener = event => callback(event.detail); this.addEventListener(type, listener, { signal }); return () => this.removeEventListener(type, listener); }
}
