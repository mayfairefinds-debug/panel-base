import { DataChannel } from './data.js';

export const INPUT_INFO_DEFAULTS = Object.freeze({
  enabled: true, hover: true, focus: true, delay: 250, hideDelay: 220,
  doubleClick: true, history: true, multimodal: true, annotations: false,
  insertion: 'replace', inputMethods: Object.freeze(['type', 'ink', 'audio', 'camera', 'files']),
});
export function inputInfoSettings(value = {}) {
  const settings = { ...INPUT_INFO_DEFAULTS, ...value };
  for (const key of ['enabled', 'hover', 'focus', 'doubleClick', 'history', 'multimodal', 'annotations']) if (typeof settings[key] !== 'boolean') throw new TypeError(`Invalid ${key} setting`);
  for (const key of ['delay', 'hideDelay']) if (!Number.isFinite(settings[key]) || settings[key] < 0 || settings[key] > 5000) throw new TypeError('Hover delays must be between 0 and 5000ms');
  if (!['replace', 'append'].includes(settings.insertion)) throw new TypeError('Invalid capture insertion mode');
  if (!Array.isArray(settings.inputMethods) || !settings.inputMethods.length || settings.inputMethods.some(method => !['type', 'ink', 'audio', 'camera', 'files'].includes(method))) throw new TypeError('Select supported input methods');
  return Object.freeze({ ...settings, inputMethods: Object.freeze([...new Set(settings.inputMethods)]) });
}
export class InputInfoSettings extends DataChannel {
  constructor(value) { super(inputInfoSettings(value)); }
  update(patch) { super.update(inputInfoSettings({ ...this.snapshot, ...patch })); }
}
export function copyFieldValue(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value)) return value;
  if (Array.isArray(value) && value.every(item => typeof item === 'string')) return Object.freeze([...value]);
  throw new TypeError('Field values must be scalar or a string selection array');
}
export const equalFieldValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const fieldValueText = value => Array.isArray(value) ? value.join(', ') : value === null ? '' : String(value);
function immutable(value, seen = new WeakSet()) { if (value && typeof value === 'object' && !seen.has(value)) { seen.add(value); Object.values(value).forEach(item => immutable(item, seen)); Object.freeze(value); } return value; }
/** Generic history, independent of forms, tooltips and note widgets. */
export class InformationRecord extends DataChannel {
  #id; #now;
  constructor({ key, label = key, value, changes = [] }, { id = () => crypto.randomUUID(), now = () => new Date().toISOString() } = {}) {
    if (typeof key !== 'string' || !key) throw new TypeError('A stable field key is required');
    const initial = copyFieldValue(value);
    super({ key, label: String(label), original: initial, value: initial, revision: 0, changes: Object.freeze([]) });
    this.#id = id; this.#now = now;
    if (changes.length) throw new TypeError('Restore history through the owning application, not unvalidated changes');
  }
  update() { throw new Error('Use observe/commit to preserve field history'); }
  assertCurrent({ value, revision }) {
    if (revision !== this.snapshot.revision || !equalFieldValue(value, this.snapshot.value)) throw new Error('This value changed while you were editing. Cancel and reopen to review the latest value.');
  }
  observe(value, { source = 'field', provenance = null } = {}) {
    const next = copyFieldValue(value), current = this.snapshot;
    if (equalFieldValue(next, current.value)) return false;
    const change = Object.freeze({ id: this.#id(), before: current.value, after: next, source, at: this.#now(), provenance: provenance === null ? null : immutable(structuredClone(provenance)) });
    super.update({ value: next, revision: current.revision + 1, changes: Object.freeze([...current.changes, change]) }); return true;
  }
  commit(value, expected, options) { this.assertCurrent(expected); return this.observe(value, options); }
}
