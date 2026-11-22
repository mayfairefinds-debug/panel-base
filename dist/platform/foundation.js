import { dataDescriptor } from '../core/descriptor.js';
import { DataChannel } from '../core/data.js';

export class ThemeProvider {
  #host; #media; #change;
  constructor(host = document.documentElement, { theme = 'graphite', accent, locale = 'en-US' } = {}) {
    if (!['light', 'graphite', 'midnight'].includes(theme)) throw new TypeError('Unknown theme');
    new Intl.NumberFormat(locale);
    if (accent && !CSS.supports('color', accent)) throw new TypeError('Invalid accent');
    this.#host = host; this.#media = matchMedia('(prefers-reduced-motion: reduce)');
    this.state = new DataChannel({ theme, accent: accent || null, locale, reducedMotion: this.#media.matches });
    this.#change = () => this.update({ reducedMotion: this.#media.matches }); this.#media.addEventListener('change', this.#change);
    this.unsubscribe = this.state.subscribe(state => { host.dataset.theme = state.theme; host.lang = state.locale; host.dataset.reducedMotion = String(state.reducedMotion); if (state.accent) host.style.setProperty('--accent', state.accent); else host.style.removeProperty('--accent'); });
  }
  update(patch) { if (patch.theme !== undefined && !['light', 'graphite', 'midnight'].includes(patch.theme)) throw new TypeError('Unknown theme'); if (patch.locale !== undefined) new Intl.NumberFormat(patch.locale); if (patch.accent && !CSS.supports('color', patch.accent)) throw new TypeError('Invalid accent'); if (patch.reducedMotion !== undefined && typeof patch.reducedMotion !== 'boolean') throw new TypeError('Motion flag must be boolean'); this.state.update(patch); }
  dispose() { this.#media.removeEventListener('change', this.#change); this.unsubscribe(); }
}
export function useTheme(provider, listener, options) { return provider.state.subscribe(listener, options); }
export function useResizeObserver(element, callback) { const observer = new ResizeObserver(entries => callback(entries[0].contentRect)); observer.observe(element); return () => observer.disconnect(); }
export function useInView(element, callback, options) { const observer = new IntersectionObserver(entries => callback(entries[0].isIntersecting), options); observer.observe(element); return () => observer.disconnect(); }
export function useHotkey(target, chord, callback, { signal, allowInput = false } = {}) {
  const keys = chord.toLowerCase().split('+'), key = keys.at(-1);
  const handler = event => {
    if (!allowInput && event.composedPath().some(node => node instanceof Element && node.matches('input,textarea,select,[contenteditable=true]'))) return;
    if (event.key.toLowerCase() === key && event.ctrlKey === keys.includes('ctrl') && event.metaKey === keys.includes('meta') && event.shiftKey === keys.includes('shift') && event.altKey === keys.includes('alt')) { event.preventDefault(); callback(event); }
  };
  target.addEventListener('keydown', handler, { signal }); return () => target.removeEventListener('keydown', handler);
}
export function useContextMenu(element, callback, { signal } = {}) {
  const handler = event => { event.preventDefault(); const rect = element.getBoundingClientRect(); callback({ x: event.clientX || rect.left, y: event.clientY || rect.bottom, event }); };
  const keyboard = event => { if (event.key === 'ContextMenu' || event.shiftKey && event.key === 'F10') handler(event); };
  element.addEventListener('contextmenu', handler, { signal }); element.addEventListener('keydown', keyboard, { signal });
  return () => { element.removeEventListener('contextmenu', handler); element.removeEventListener('keydown', keyboard); };
}
export function useDrag(handle, { start = () => ({}), move, end = () => {}, enabled = () => true, signal } = {}) {
  let state;
  const down = event => { if (event.button !== 0 || !enabled(event)) return; state = { ...start(event), x: event.clientX, y: event.clientY, pointer: event.pointerId }; handle.setPointerCapture(event.pointerId); };
  const drag = event => { if (state && state.pointer === event.pointerId) move({ dx: event.clientX - state.x, dy: event.clientY - state.y, state, event }); };
  const up = event => { if (!state || state.pointer !== event.pointerId) return; const previous = state; state = undefined; end({ state: previous, event }); };
  const listeners = [['pointerdown', down], ['pointermove', drag], ['pointerup', up], ['pointercancel', up], ['lostpointercapture', up]];
  for (const [type, fn] of listeners) handle.addEventListener(type, fn, { signal });
  return () => { for (const [type, fn] of listeners) handle.removeEventListener(type, fn); state = undefined; };
}
export function useAnimatedNumber(from, to, callback, { duration = 450, reducedMotion = false, host = document.documentElement } = {}) {
  if (![from, to, duration].every(Number.isFinite)) throw new TypeError('Animation requires finite values and duration');
  let frame, canceled = false; const started = performance.now();
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const step = now => { if (canceled) return; const t = reducedMotion || media.matches || host?.closest('[data-reduced-motion=true]') || duration <= 0 ? 1 : Math.min(1, (now - started) / duration); callback(from + (to - from) * (1 - (1 - t) ** 3)); if (t < 1) frame = requestAnimationFrame(step); };
  frame = requestAnimationFrame(step); return () => { canceled = true; cancelAnimationFrame(frame); };
}
export function useDataDescriptor(source, callback, { signal } = {}) { return source.subscribe(value => callback(dataDescriptor(value)), { signal }); }
export class LocaleProvider extends DataChannel { constructor(locale = 'en-US') { new Intl.DateTimeFormat(locale); super({ locale }); } set(locale) { new Intl.DateTimeFormat(locale); this.update({ locale }); } }
