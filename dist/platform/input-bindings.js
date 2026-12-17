/**
 * General input device → atom/function binding engine.
 * Routes normalized input events from any device (MIDI, keyboard, gamepad)
 * to bound actions. Provides learn mode and element auto-binding.
 *
 * Normalized event shape:
 *   { source, sourceType, kind: 'trigger'|'value', key, value: 0–1 }
 *
 * Trigger pattern shape (used to match events):
 *   { sourceType?, key }  — omit sourceType to match any device type
 */

// --- Normalization helpers ---

export function midiToInput(msg) {
  if (msg.type === 'noteOn')  return { source: msg.source || 'midi', sourceType: 'midi', kind: 'trigger', key: `note-${msg.note}`, value: msg.velocity };
  if (msg.type === 'noteOff') return { source: msg.source || 'midi', sourceType: 'midi', kind: 'trigger', key: `note-${msg.note}`, value: 0 };
  if (msg.type === 'cc')      return { source: msg.source || 'midi', sourceType: 'midi', kind: 'value',   key: `cc-${msg.controller}`, value: msg.value };
  if (msg.type === 'pitchBend') return { source: msg.source || 'midi', sourceType: 'midi', kind: 'value', key: 'pitch', value: (msg.value + 1) / 2 };
  return null;
}

export function keyboardToInput(event) {
  return { source: 'keyboard', sourceType: 'keyboard', kind: 'trigger', key: event.code, value: event.type === 'keydown' ? 1 : 0 };
}

export function gamepadButtonToInput(gamepadId, buttonIndex, value) {
  return { source: gamepadId, sourceType: 'gamepad', kind: 'trigger', key: `btn-${buttonIndex}`, value };
}

export function gamepadAxisToInput(gamepadId, axisIndex, value) {
  return { source: gamepadId, sourceType: 'gamepad', kind: 'value', key: `axis-${axisIndex}`, value: (value + 1) / 2 };
}

// --- Binding key ---

function bindingKey(pattern) {
  return `${pattern.sourceType || '*'}:${pattern.key}`;
}

function eventKey(event, wildcardSource) {
  return wildcardSource ? `*:${event.key}` : `${event.sourceType}:${event.key}`;
}

// --- Display label for a trigger ---

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function triggerLabel(pattern) {
  const key = pattern.key;
  if (!key) return '?';
  if (key.startsWith('note-')) {
    const n = Number(key.slice(5));
    return `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
  }
  if (key.startsWith('cc-'))   return `CC ${key.slice(3)}`;
  if (key.startsWith('btn-'))  return `Btn ${key.slice(4)}`;
  if (key.startsWith('axis-')) return `Axis ${key.slice(5)}`;
  if (key === 'pitch')         return 'Pitch';
  return key;
}

export function sourceIcon(pattern) {
  const t = pattern.sourceType;
  if (t === 'midi') return '♪';
  if (t === 'keyboard') return '⌨';
  if (t === 'gamepad') return '\u{1F3AE}';
  return '•';
}

// --- Binding engine ---

export class InputBindings extends EventTarget {
  #bindings = new Map();
  #learning = null;

  bind(pattern, action, { label = '' } = {}) {
    const key = bindingKey(pattern);
    const entry = Object.freeze({ pattern: { ...pattern }, action, label, key });
    this.#bindings.set(key, entry);
    this.dispatchEvent(new Event('change'));
    return () => { this.#bindings.delete(key); this.dispatchEvent(new Event('change')); };
  }

  unbind(pattern) {
    this.#bindings.delete(bindingKey(pattern));
    this.dispatchEvent(new Event('change'));
  }

  bindElement(el, pattern, { label: customLabel } = {}) {
    const tag = el.tagName?.toLowerCase();
    const type = el.type;
    const lbl = customLabel || el.ariaLabel || el.textContent?.slice(0, 20) || '';

    if (tag === 'button' || el.role === 'button') {
      return this.bind(pattern, () => el.click(), { label: lbl });
    }
    if (type === 'range') {
      return this.bind(pattern, (event) => {
        const min = Number(el.min || 0), max = Number(el.max || 100);
        el.value = min + event.value * (max - min);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, { label: lbl });
    }
    if (type === 'checkbox') {
      return this.bind(pattern, (event) => {
        if (event.value > 0) { el.checked = !el.checked; el.dispatchEvent(new Event('change', { bubbles: true })); }
      }, { label: lbl });
    }
    if (tag === 'select') {
      return this.bind(pattern, (event) => {
        if (event.kind === 'value') {
          const idx = Math.floor(event.value * el.options.length);
          el.selectedIndex = Math.min(idx, el.options.length - 1);
        } else {
          el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
        }
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, { label: lbl });
    }
    return this.bind(pattern, () => el.click(), { label: lbl });
  }

  bindFunction(pattern, fn, { label = 'Function' } = {}) {
    return this.bind(pattern, (event) => fn(event.value, event), { label });
  }

  learn() {
    this.cancelLearn();
    return new Promise(resolve => { this.#learning = resolve; this.dispatchEvent(new Event('learn-start')); });
  }

  cancelLearn() {
    if (this.#learning) { this.#learning = null; this.dispatchEvent(new Event('learn-cancel')); }
  }

  get learning() { return this.#learning !== null; }

  handleEvent(event) {
    if (!event || !event.key) return false;

    if (this.#learning && event.value > 0) {
      const pattern = { sourceType: event.sourceType, key: event.key };
      this.#learning(pattern);
      this.#learning = null;
      this.dispatchEvent(new Event('learn-end'));
      return true;
    }

    const exact = this.#bindings.get(eventKey(event, false));
    const wild  = this.#bindings.get(eventKey(event, true));
    const entry = exact || wild;
    if (entry) { entry.action(event); return true; }
    return false;
  }

  get entries() {
    return [...this.#bindings.values()].map(e => ({ pattern: e.pattern, label: e.label }));
  }

  has(pattern) { return this.#bindings.has(bindingKey(pattern)); }

  clear() { this.#bindings.clear(); this.dispatchEvent(new Event('change')); }

  dispose() { this.clear(); this.cancelLearn(); }
}
