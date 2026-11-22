import { autoAtom, dataDescriptor } from '../core/descriptor.js';
import { element, image } from '../atoms/ui.js';
import { button } from '../atoms/inputs.js';
import { emptyState, banner, skeleton } from '../atoms/overlays.js';
import { value, chip, status } from './values.js';
import { measure } from './measures.js';
import { sparkline, miniBars } from './series.js';
import { table, cardGrid } from './collections.js';
export function autoValue(data, field = {}) {
  if (data === undefined || data === null) return element('span', { 'aria-label': 'Missing value' }, '—');
  switch (autoAtom(field)) {
    case 'sparkline': return sparkline(data);
    case 'chip': return chip(String(data));
    case 'status': return status(data ? 'Yes' : 'No', { tone: data ? 'success' : 'neutral' });
    case 'image': return image(data, { alt: field.label });
    case 'meter': return measure(data, { max: field.max ?? 1, label: field.label, kind: 'meter' });
    default: return value(data, field);
  }
}
export function dataState(descriptor) {
  if (descriptor.state === 'loading') return element('div', { role: 'status', 'aria-label': 'Loading data' }, [skeleton(), skeleton({ width: '70%' })]);
  if (descriptor.state === 'error') return banner(descriptor.error || 'Data could not be loaded', { tone: 'danger' });
  if (descriptor.state === 'missing' || !descriptor.rows.length) return emptyState({ title: 'No data', description: 'Connect a source or add records.' });
  return null;
}
export function dataView(source, { layout = 'table' } = {}) {
  let descriptor = dataDescriptor(source), current = layout, tableState = {};
  const root = element('section'), controls = element('div', { 'data-ui': 'chart-toolbar' }), host = element('div');
  const buttons = ['table', 'cards', 'graph'].map(name => button(name, { onClick: () => { current = name; render(); } })); controls.append(...buttons); root.append(controls, host);
  function render() {
    buttons.forEach((node, i) => node.setAttribute('aria-pressed', String(['table', 'cards', 'graph'][i] === current)));
    const state = dataState(descriptor); if (state) { host.replaceChildren(state); return; }
    if (current === 'table') host.replaceChildren(table(descriptor, { state: tableState, onChange: next => tableState = next }));
    else if (current === 'cards') host.replaceChildren(cardGrid(descriptor, { render: row => descriptor.fields.map(field => element('div', { 'data-ui': 'key-value' }, [field.label, autoValue(row[field.key], field)])) }));
    else { const key = descriptor.y[0]; host.replaceChildren(key ? miniBars(descriptor.rows.map(row => row[key]), { width: 400, height: 140, label: `${descriptor.title}: ${key}` }) : emptyState({ title: 'No numeric series' })); }
  }
  root.update = next => { descriptor = dataDescriptor(next); render(); }; render(); return root;
}
