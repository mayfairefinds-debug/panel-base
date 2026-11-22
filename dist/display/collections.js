import { queryRows } from '../core/collections.js';
import { formatValue } from '../core/format.js';
import { element, image } from '../atoms/ui.js';
import { grid, stack } from '../atoms/layout.js';
import { input, button, select } from '../atoms/inputs.js';
import { pagination } from '../atoms/navigation.js';
import { value, delta, keyValue } from './values.js';
import { sparkline } from './series.js';
export function table(descriptor, { pageSize = 10, state = {}, onChange = () => {} } = {}) {
  const root = stack([]), search = input({ type: 'search', placeholder: 'Filter records', 'aria-label': 'Filter records', value: state.query || '' }), host = element('div', { 'data-collection-scroll':'',tabIndex:0,'aria-label':`${descriptor.title||'Records'} scroll area`,style: { overflow: 'auto' } }), controls = element('div');
  const view = { query: '', page: 1, ...state };
  function render() {
    const result = queryRows(descriptor.rows, { ...view, pageSize, fields: descriptor.fields.map(field => field.key) }); view.page = result.page;
    const head = element('thead', {}, element('tr', {}, descriptor.fields.map(field => element('th', { scope: 'col', 'aria-sort': view.sort === field.key ? view.direction === 'desc' ? 'descending' : 'ascending' : undefined }, button([field.label, view.sort === field.key ? view.direction === 'desc' ? ' ↓' : ' ↑' : ''], { onClick: () => { view.direction = view.sort === field.key && view.direction !== 'desc' ? 'desc' : 'asc'; view.sort = field.key; render(); onChange({ ...view }); } })))));
    const body = element('tbody', {}, result.rows.map(row => element('tr', {}, descriptor.fields.map(field => element('td', {'data-label':field.label}, field.type === 'series' && Array.isArray(row[field.key]) ? sparkline(row[field.key], { width: 100, height: 20 }) : formatValue(row[field.key], field))))));
    host.replaceChildren(element('table', { 'data-ui': 'table' }, [element('caption', { style: { textAlign: 'left', color: 'var(--muted)' } }, descriptor.title), head, body]));
    if (!result.total) host.append(element('p', { role: 'status' }, 'No matching records'));
    controls.replaceChildren(pagination({ page: result.page, pages: result.pages, onChange: page => { view.page = page; render(); onChange({ ...view }); } }));
  }
  root.setAttribute('data-record-table','');
  search.addEventListener('input', () => { view.query = search.value; view.page = 1; render(); onChange({ ...view }); }); root.append(search, host, controls); render(); return root;
}
export const list = (items, render = item => String(item.label ?? item)) => element('ul', {}, items.map(item => element('li', {}, render(item))));
/** Native disclosures preserve nested hierarchy and keyboard activation. */
export const tree = items => element('div', { 'data-ui': 'tree' }, element('ul', {}, items.map(item => element('li', {}, item.children ? element('details', { open: item.open }, [element('summary', {}, item.label), tree(item.children)]) : element('span', {}, item.label)))));
export const cardGrid = (descriptor, { render } = {}) => grid(descriptor.rows.map(row => element('article', { 'data-ui': 'panel-shell', style: { padding: '8px' } }, render ? render(row) : descriptor.fields.map(field => keyValue(field.label, row[field.key], field)))));
export function kanban(items, { lanes = ['Backlog', 'Working', 'Done'], onChange = () => {} } = {}) {
  let rows = items.map(item => ({ ...item })); const root = grid([]), group = crypto.randomUUID(); let dragged;
  function move(id, lane) { rows = rows.map(item => item.id === id ? { ...item, lane } : item); render(); onChange(rows.map(item => ({ ...item }))); }
  function render() { root.replaceChildren(...lanes.map(lane => { const node = element('section', { 'data-ui': 'panel-shell', 'aria-label': lane, style: { padding: '8px', minHeight: '100px' } }, [element('strong', {}, lane), ...rows.filter(item => item.lane === lane).map(item => { const card = element('article', { draggable: true, style: { padding: '6px', border: '1px solid var(--line)', marginTop: '5px' } }, [element('div', {}, item.label), select(lanes, { value: item.lane, label: `Move ${item.label}`, onChange: event => move(item.id, event.target.value) })]); card.addEventListener('dragstart', event => { dragged = item.id; event.dataTransfer.setData('text/plain', group); }); card.addEventListener('dragend', () => { dragged = undefined; }); return card; })]); node.addEventListener('dragover', event => { if (dragged !== undefined) event.preventDefault(); }); node.addEventListener('drop', event => { if (event.dataTransfer.getData('text/plain') === group && dragged !== undefined) { event.preventDefault(); move(dragged, lane); dragged = undefined; } }); return node; })); }
  render(); root.snapshot = () => rows.map(item => ({ ...item })); return root;
}
export const timeline = items => element('ol', { 'data-ui': 'timeline' }, items.map(item => element('li', {}, [element('time', { dateTime: item.date }, formatValue(item.date, { type: 'date' })), element('div', {}, item.label), item.detail ? element('small', {}, item.detail) : null])));
export const gallery = items => grid(items.map(item => element('figure', { 'data-ui': 'gallery', style: { margin: '0' } }, [image(item.src, { alt: item.label }), element('figcaption', {}, item.label)])));
export const richCell = ({ value: data, samples = [], change, ...options }) => stack([value(data, options), sparkline(samples, { width: 100, height: 22 }), change === undefined ? null : delta(change)], { gap: '3px' });
