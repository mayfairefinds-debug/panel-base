import { element } from './ui.js';
export const button = (label, { variant = 'default', onClick, ...attributes } = {}) => element('button', { type: 'button', 'data-ui': 'button', 'data-variant': variant, ...attributes, onClick }, label);
export function input({ type = 'text', value = '', ...attributes } = {}) { return element(type === 'textarea' ? 'textarea' : 'input', { ...attributes, type: type === 'textarea' ? undefined : type, value }); }
export function field(label, control, { hint, error } = {}) {
  const id = `field-${crypto.randomUUID()}`; control.id ||= id;
  const helper = hint || error ? element('small', { id: `${id}-help` }, error || hint) : null;
  if (helper) control.setAttribute('aria-describedby', [control.getAttribute('aria-describedby'), helper.id].filter(Boolean).join(' '));
  if (error) control.setAttribute('aria-invalid', 'true');
  return element('div', { 'data-ui': 'field' }, [element('label', { htmlFor: control.id }, label), control, helper]);
}
export function select(options, { value, multiple = false, label = 'Select', onChange, ...attributes } = {}) {
  const chosen = new Set(Array.isArray(value) ? value.map(String) : [String(value)]);
  return element('select', { ...attributes, multiple, 'aria-label': label, onChange }, options.map(option => { const item = typeof option === 'object' ? option : { value: option, label: option }; return element('option', { value: item.value, selected: chosen.has(String(item.value)), disabled: item.disabled }, item.label); }));
}
export function toggle(label, { kind = 'checkbox', checked = false, ...attributes } = {}) {
  const control = input({ ...attributes, type: kind === 'radio' ? 'radio' : 'checkbox', checked, role: kind === 'switch' ? 'switch' : undefined });
  return element('label', { style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, [control, label]);
}
export const slider = ({ value = 50, min = 0, max = 100, label = 'Value', ...attributes } = {}) => input({ ...attributes, type: 'range', min, max, value, 'aria-label': label });
export function range({ min = 0, max = 100, low = min, high = max, label = 'Range', onChange = () => {} } = {}) {
  const start = slider({ min, max, value: low, label: `${label} minimum` }), end = slider({ min, max, value: high, label: `${label} maximum` });
  const output = element('output', {}, `${low} – ${high}`);
  const update = event => { if (+start.value > +end.value) { if (event.target === start) end.value = start.value; else start.value = end.value; } output.value = `${start.value} – ${end.value}`; onChange([+start.value, +end.value]); };
  start.addEventListener('input', update); end.addEventListener('input', update); return element('div', {}, [start, end, output]);
}
export function stepper({ value = 0, min, max, step = 1, label = 'Amount', ...attributes } = {}) {
  const control = input({ 'data-atom': 'input', ...attributes, type: 'number', value, min, max, step, 'aria-label': label });
  const change = direction => { try { direction > 0 ? control.stepUp() : control.stepDown(); control.dispatchEvent(new Event('input', { bubbles: true })); control.dispatchEvent(new Event('change', { bubbles: true })); } catch { control.reportValidity(); } };
  return element('div', { 'data-ui': 'stepper' }, [button('−', { 'data-atom': 'button', 'aria-label': `Decrease ${label}`, onClick: () => change(-1) }), control, button('+', { 'data-atom': 'button', 'aria-label': `Increase ${label}`, onClick: () => change(1) })]);
}
export const colorPicker = ({ value = '#8bd9b2', label = 'Accent color', ...attributes } = {}) => input({ ...attributes, type: 'color', value, 'aria-label': label });
export const datePicker = attributes => input({ type: 'date', ...attributes });
export function dateRange({ start = '', end = '', onChange = () => {} } = {}) {
  const a = datePicker({ value: start, 'aria-label': 'Start date' }), b = datePicker({ value: end, 'aria-label': 'End date' });
  const update = () => { a.max = b.value; b.min = a.value; b.setCustomValidity(a.value && b.value && b.value < a.value ? 'End must be on or after start' : ''); onChange({ start: a.value, end: b.value, valid: a.checkValidity() && b.checkValidity() }); };
  a.addEventListener('change', update); b.addEventListener('change', update); update(); return element('div', {}, [field('Start', a), field('End', b)]);
}
/** Editable single-select listbox; focus stays in the input. */
export function combobox(options, { value = '', label = 'Search options', name, required = false, onChange = () => {} } = {}) {
  const id = `combo-${crypto.randomUUID()}`, root = element('div', { 'data-ui': 'combo' });
  const all = options.map(option => typeof option === 'object' ? { value: String(option.value), label: String(option.label) } : { value: String(option), label: String(option) });
  const initial = all.find(option => option.value === String(value));
  const selected = input({ type: 'hidden', name, value: initial?.value || '' });
  const control = input({ value: initial?.label || '', required, role: 'combobox', 'aria-label': label, 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': id, autocomplete: 'off' });
  const list = element('div', { id, role: 'listbox', hidden: true, 'aria-label': label }); let active = -1, filtered = [];
  const validity = () => control.setCustomValidity(required && !selected.value ? 'Choose an option from the list' : ''); validity();
  function close() { list.hidden = true; control.setAttribute('aria-expanded', 'false'); control.removeAttribute('aria-activedescendant'); }
  function highlight(index) { active = index; [...list.children].forEach((node, i) => node.setAttribute('aria-selected', String(i === active))); if (active >= 0) { control.setAttribute('aria-activedescendant', list.children[active].id); list.children[active].scrollIntoView({ block: 'nearest' }); } }
  function choose(option) { control.value = option.label; selected.value = option.value; control.dataset.value = option.value; validity(); close(); onChange(option.value); control.dispatchEvent(new Event('change', { bubbles: true })); }
  function open() { filtered = all.filter(option => option.label.toLowerCase().includes(control.value.toLowerCase())); list.replaceChildren(...filtered.map((option, i) => element('div', { role: 'option', id: `${id}-${i}`, 'aria-selected': 'false', onPointerDown: event => { event.preventDefault(); choose(option); } }, option.label))); list.hidden = !filtered.length; control.setAttribute('aria-expanded', String(Boolean(filtered.length))); active = -1; control.removeAttribute('aria-activedescendant'); }
  control.addEventListener('input', () => { selected.value = ''; delete control.dataset.value; validity(); open(); }); control.addEventListener('focus', open); control.addEventListener('blur', close);
  control.addEventListener('keydown', event => { if (event.key === 'Escape') { close(); return; } if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); if (list.hidden) open(); if (filtered.length) highlight((active + (event.key === 'ArrowDown' ? 1 : -1) + filtered.length) % filtered.length); } if (event.key === 'Enter' && !list.hidden && active >= 0) { event.preventDefault(); choose(filtered[active]); } });
  root.append(control, selected, list); return root;
}
export function fileDropZone({ accept = '', multiple = false, onFiles = () => {}, label = 'Choose or drop files' } = {}) {
  const control = input({ type: 'file', accept, multiple, 'aria-label': label });
  const root = element('label', { 'data-ui': 'dropzone' }, [element('span', {}, label), control]);
  control.addEventListener('change', () => onFiles([...control.files]));
  root.addEventListener('dragover', event => { event.preventDefault(); root.dataset.active = 'true'; });
  root.addEventListener('dragleave', () => delete root.dataset.active);
  root.addEventListener('drop', event => { event.preventDefault(); delete root.dataset.active; const files = [...event.dataTransfer.files]; onFiles(multiple ? files : files.slice(0, 1)); });
  return root;
}
