export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const finitePair = pair => Array.isArray(pair) && pair.length === 2 && pair.every(Number.isFinite);
export function linearScale(domain = [0, 1], range = [0, 1], { clamp: bounded = false } = {}) {
  if (!finitePair(domain) || !finitePair(range)) throw new TypeError('Scale endpoints must be finite pairs');
  const [a, b] = domain, [c, d] = range;
  const scale = value => { const t = a === b ? .5 : (Number(value) - a) / (b - a); return c + (bounded ? clamp(t, 0, 1) : t) * (d - c); };
  scale.invert = value => c === d ? (a + b) / 2 : a + (Number(value) - c) / (d - c) * (b - a);
  scale.ticks = (count = 5) => { if (!Number.isFinite(count)) throw new TypeError('Finite tick count required'); const length = Math.max(2, Math.min(1000, Math.floor(count))); return Array.from({ length }, (_, index) => a + index * (b - a) / (length - 1)); };
  return scale;
}
export function timeScale(domain, range) {
  const scale = linearScale(domain.map(value => new Date(value).getTime()), range);
  const time = value => scale(new Date(value).getTime()); time.invert = value => new Date(scale.invert(value)); time.ticks = count => scale.ticks(count).map(value => new Date(value)); return time;
}
export function logScale(domain = [1, 100], range = [0, 1]) {
  if (!finitePair(domain) || domain.some(value => value <= 0)) throw new RangeError('Log domain must be positive');
  const scale = linearScale(domain.map(Math.log), range);
  const log = value => value > 0 ? scale(Math.log(value)) : NaN; log.invert = value => Math.exp(scale.invert(value));
  log.ticks = (count = 5) => { const low = Math.min(...domain), high = Math.max(...domain), first = Math.ceil(Math.log10(low)), last = Math.floor(Math.log10(high)); let values = Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => 10 ** (first + index)); if (values.length < 2) values = scale.ticks(count).map(Math.exp); return domain[1] < domain[0] ? values.toReversed() : values; }; return log;
}
export function bandScale(domain, range = [0, 1], padding = .15) {
  if (!Array.isArray(domain) || !finitePair(range) || padding < 0 || padding >= 1) throw new TypeError('Invalid band scale');
  const keys = [...new Set(domain)], step = (range[1] - range[0]) / Math.max(1, keys.length);
  const scale = value => { const index = keys.indexOf(value); return index < 0 ? NaN : range[0] + step * (index + padding / 2); };
  scale.bandwidth = Math.abs(step) * (1 - padding); scale.step = step; scale.domain = keys; return scale;
}
export function extent(values, fallback = [0, 1]) {
  const finite = values.filter(value => value !== null && value !== '' && Number.isFinite(Number(value))).map(Number);
  return finite.length ? [Math.min(...finite), Math.max(...finite)] : [...fallback];
}
