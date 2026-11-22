import { element } from './ui.js';
import { select, button } from './inputs.js';
/** Device IDs/labels come from an adapter; this atom never requests hardware. */
export function devicePicker({ kind, devices = [], value = '', onChange = () => {}, onRefresh = () => {} }) {
  const control = select([], { label: kind === 'audioinput' ? 'Microphone' : 'Camera', onChange: event => onChange(event.target.value) });
  const root = element('div', { 'data-ui': 'device-picker', style: { display: 'flex', gap: '5px', alignItems: 'center' } }, [control, button('Refresh', { onClick: onRefresh })]);
  root.update = list => { const selected = control.value || value; control.replaceChildren(element('option', { value: '' }, 'System default'), ...list.filter(device => device.kind === kind).map((device, index) => element('option', { value: device.deviceId }, device.label || `${kind === 'audioinput' ? 'Microphone' : 'Camera'} ${index + 1}`))); control.value = [...control.options].some(option => option.value === selected) ? selected : ''; if (control.value !== selected) onChange(control.value); };
  root.update(devices); return root;
}
export function captureStatus() {
  const root = element('span', { 'data-ui': 'capture-status', role: 'status', 'aria-live': 'polite' });
  root.update = ({ state = 'idle', detail = '' } = {}) => { root.dataset.state = state; root.textContent = `${state === 'recording' ? '● Recording' : state === 'preview' ? '● Camera on' : state === 'requesting' ? 'Waiting for permission' : state === 'processing' ? 'Converting' : 'Devices off'}${detail ? ` · ${detail}` : ''}`; }; root.update(); return root;
}
