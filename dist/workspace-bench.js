import { element } from './atoms/ui.js';
import { stack } from './atoms/layout.js';
import { button, input, field } from './atoms/inputs.js';
import { CanvasWorkspace } from './components/canvas.js';
import { chartShell } from './charts/shell.js';
import { dataView } from './display/renderer.js';
import { SAMPLE } from './library-data.js';
import { compose } from './components/composition.js';
/** Page composition only. No demo identity leaks into the workspace controller. */
export function workspaceBench({ prefix = 'bench' } = {}) {
  const root = element('section', { 'data-ui': 'workspace-bench' }), viewport = element('div'), world = element('div'); viewport.append(world);
  const chart = chartShell(SAMPLE), records = dataView(SAMPLE), note = input({ type: 'textarea', placeholder: 'This exact input survives minimize, move, docking and layout restore.', style: { width: '100%', minHeight: '75px' } });
  const panels = [['chart', 'Output overview', chart, 36, 36, 390, 345], ['records', 'Source records', records, 460, 36, 380, 340], ['note', 'Working note', field('Keep a thought', note), 70, 405, 350, 175]].map(([id, title, content, x, y, w, h]) => { const panel = element('base-panel', { id: `${prefix}-${id}`, title, style: { '--x': `${x}px`, '--y': `${y}px`, '--w': `${w}px`, '--h': `${h}px` } }, content); world.append(panel); return panel; });
  panels[0].summary = { label: 'Output overview', icon: 'chart', items: [{ label: 'Completed', value: 193, format: 'number' }, { label: 'Planned', value: 218, format: 'number' }], tracker: { label: 'Completed trend', values: [28, 36, 31, 46, 52] }, status: { label: 'Demo source', live: false } };
  panels[1].summary = { label: 'Source records', icon: 'grid', items: [{ label: 'Records', value: 5, format: 'number' }] };
  note.addEventListener('input', () => panels[2].summary = { label: 'Working note', icon: 'note', items: [{ label: 'Note', value: note.value || 'Add a thought' }] });
  const toolbar = element('div'), actions = element('div', { 'data-ui': 'chart-toolbar' }, [button('Minimize overview', { onClick: () => panels[0].minimize() }), button('Restore overview', { onClick: () => panels[0].restore() }), button('Dock overview left', { onClick: () => panels[0].dock('left') }), button('Float overview', { onClick: () => panels[0].dock('floating') })]);
  const help = element('p', { style: { color: 'var(--muted)' } }, 'Drag titles. Resize from the cut corner (or focus it and use arrows). Shift+click selects panels; Shift+drag a blank area selects a group. Drag blank space to pan. Layouts save geometry only; your note is never replaced.');
  root.append(toolbar, actions, viewport, help); let canvas;
  root.start = () => { if (canvas) return; canvas = new CanvasWorkspace(viewport, world, { width: 1100, height: 760, connectors: [{ from: panels[0].id, to: panels[1].id }, { from: panels[1].id, to: panels[2].id }] }); toolbar.append(canvas.toolbar()); };
  let tool, toolId, serialized;
  root.setTool = (config, summary) => {
    const next = JSON.stringify(config);
    if (config.atom === 'chart' && toolId === config.id && tool?.update) tool.update(config.descriptor);
    else if (next !== serialized) { tool?.dispose?.(); if (!tool) chart.dispose(); tool = config.atom === 'chart' ? chartShell(config.descriptor, { type: config.type }) : compose(config); panels[0].replaceChildren(element('div', { style: { padding: '8px' } }, tool)); }
    serialized = next; toolId = config.id; panels[0].setAttribute('title', config.title || 'Overview'); panels[0].summary = summary;
  };
  root.dispose = () => { canvas?.dispose(); chart.dispose(); tool?.dispose?.(); }; return root;
}
