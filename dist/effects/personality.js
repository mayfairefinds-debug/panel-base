import { element } from '../atoms/ui.js';
import { svg, svgElement } from '../atoms/svg.js';
import { button, colorPicker } from '../atoms/inputs.js';
export function emptyArt(label = 'Ready for an idea') { return svg([svgElement('path', { d: 'M16 52V18l16-9 16 9v34l-16 9Z M16 18l16 10 16-10 M32 28v33', fill: 'none', stroke: 'var(--accent,#8bd9b2)', 'stroke-width': 1.2 }), svgElement('circle', { cx: 48, cy: 11, r: 4, fill: 'var(--accent,#8bd9b2)' }), svgElement('path', { d: 'M7 33h7 M10 30v6 M53 42h8 M57 38v8', stroke: 'var(--muted,#aaa)' })], { width: 68, height: 68, label, style: 'width:68px;height:68px' }); }
export const mascotSlot = (content, label = 'Mascot') => element('div', { 'data-ui': 'mascot', role: 'img', 'aria-label': label }, content || emptyArt('Mascot placeholder'));
export const themeSwatches = (provider, themes = ['light', 'graphite', 'midnight']) => element('div', { style: { display: 'flex', gap: '4px' } }, themes.map(theme => button(theme, { onClick: () => provider.update({ theme }) })));
export const accentPicker = (host, value = '#8bd9b2') => colorPicker({ value, onInput: event => host.style.setProperty('--accent', event.target.value) });
/** No audio context exists until the user explicitly enables and plays sound. */
export class SoundCues {
  #enabled = false; #context;
  get enabled() { return this.#enabled; }
  set enabled(value) { this.#enabled = value === true; if (!this.#enabled) this.#context?.suspend(); }
  async play({ frequency = 660, duration = .12 } = {}) { if (!this.#enabled) return false; if (!(frequency >= 40 && frequency <= 4000 && duration > 0 && duration <= 1)) throw new RangeError('Sound out of range'); this.#context ||= new AudioContext(); await this.#context.resume(); const oscillator = this.#context.createOscillator(), gain = this.#context.createGain(), now = this.#context.currentTime; oscillator.frequency.value = frequency; gain.gain.setValueAtTime(.035, now); gain.gain.exponentialRampToValueAtTime(.001, now + duration); oscillator.connect(gain).connect(this.#context.destination); oscillator.start(); oscillator.stop(now + duration); oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); }; return true; }
  dispose() { this.#enabled = false; this.#context?.close(); this.#context = undefined; }
}
