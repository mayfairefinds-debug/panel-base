import { dataDescriptor, validCharts } from '../core/descriptor.js';
import { rasterize, canvasBlob, canvasPDF, download, encodeView } from '../platform/export.js';
import { element } from '../atoms/ui.js';
import { button, select, range } from '../atoms/inputs.js';
import { contextMenu, banner } from '../atoms/overlays.js';
import { table } from '../display/collections.js';
import { renderChart, resolveChart } from './render.js';
export function chartShell(source, { type, view = 'graph', state: initial = {}, onChange = () => {} } = {}) {
  let descriptor = dataDescriptor(source), currentNode;
  const state = { type: resolveChart(descriptor, type), view, hiddenSeries: [], table: {}, brush: [0, descriptor.rows.length], ...initial };
  const root = element('section', { 'data-ui': 'chart-shell' }), toolbar = element('div', { 'data-ui': 'chart-toolbar' }), host = element('div'), feedback = element('div'), legend = element('div', { 'data-ui': 'legend', 'aria-label': 'Series visibility' });
  let overlay;
  function commit() { onChange(structuredClone(state)); }
  function render() {
    currentNode?.dispose?.(); overlay?.dispose();
    const options = validCharts(descriptor);
    if (!options.includes(state.type)) state.type = options[0] || null;
    const selector = select(options, { value: state.type, label: 'Chart type', onChange: event => { state.type = event.target.value; render(); commit(); } });
    toolbar.replaceChildren(button(state.view === 'table' ? 'Show graph' : 'Show table', { onClick: () => { state.view = state.view === 'table' ? 'graph' : 'table'; render(); commit(); } }), selector);
    for (const format of ['PNG', 'PDF']) toolbar.append(button(format, { disabled: state.view !== 'graph', onClick: () => exportFile(format) }));
    toolbar.append(button('Copy link', { onClick: async () => { try { const url = new URL('layers.html', document.baseURI); url.hash = `view=${encodeView({ descriptor, state })}`; await navigator.clipboard.writeText(url.href); feedback.replaceChildren(banner('View link copied. The link includes this data.')); } catch (error) { feedback.replaceChildren(banner(error.message, { tone: 'danger' })); } } }));
    legend.replaceChildren(...descriptor.y.map(key => button(descriptor.fields.find(field => field.key === key)?.label || key, { 'aria-pressed': String(!state.hiddenSeries.includes(key)), onClick: () => { state.hiddenSeries = state.hiddenSeries.includes(key) ? state.hiddenSeries.filter(item => item !== key) : [...state.hiddenSeries, key]; render(); commit(); } })));
    try {
      const rows = descriptor.rows.slice(state.brush[0], state.brush[1]);
      currentNode = state.view === 'table' ? table(descriptor, { state: state.table, onChange: next => { state.table = next; commit(); } }) : renderChart({ ...descriptor, rows }, { type: state.type, hiddenSeries: state.hiddenSeries });
      host.replaceChildren(currentNode);
      overlay = contextMenu(host, options.map(name => ({ label: `Display as ${name}`, action: () => { state.type = name; state.view = 'graph'; render(); commit(); } }))); toolbar.append(overlay.trigger);
    } catch (error) { host.replaceChildren(banner(error.message, { tone: 'danger' })); }
  }
  async function exportFile(format) { try { const svg = host.querySelector('svg'); if (!svg) throw new Error('No chart to export'); const canvas = await rasterize(svg, { background: getComputedStyle(root).getPropertyValue('--surface').trim() || '#fff' }); download(format === 'PDF' ? await canvasPDF(canvas) : await canvasBlob(canvas), `${descriptor.id.replace(/[^a-z0-9_-]/gi, '-')}.${format.toLowerCase()}`); feedback.replaceChildren(banner(`${format} exported`)); } catch (error) { feedback.replaceChildren(banner(error.message, { tone: 'danger' })); } }
  const brush = element('details', {}, element('summary', {}, 'Brush / zoom records'));
  function renderBrush() { const control = range({ min: 0, max: descriptor.rows.length, low: state.brush[0], high: state.brush[1], label: 'Visible records', onChange: values => { state.brush = values; render(); commit(); } }); brush.replaceChildren(element('summary', {}, 'Brush / zoom records'), control); }
  root.append(toolbar, legend, host, brush, feedback); renderBrush(); render();
  root.snapshot = () => structuredClone(state);
  root.update = next => { const oldLength = descriptor.rows.length; descriptor = dataDescriptor(next); if (state.brush[1] === oldLength) state.brush[1] = descriptor.rows.length; state.brush[0] = Math.min(state.brush[0], descriptor.rows.length); renderBrush(); render(); };
  root.dispose = () => { currentNode?.dispose?.(); overlay?.dispose(); }; return root;
}
