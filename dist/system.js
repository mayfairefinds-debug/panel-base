import { PanelWorkspace } from './components.js';
import { DataChannel } from './core/data.js';
import { EXAMPLE_PRESETS, exampleSnapshot } from './presets/examples.js';

const $ = selector => document.querySelector(selector);
const layers = [
  { id: 'foundation', title: 'Foundations', subtitle: 'Tokens + core rules', description: 'Shared colors, dimensions and pure data rules. These are the vocabulary the rest of the system uses.', consumes: 'No UI or business dependencies.', files: ['tokens.css', 'core/data.js', 'core/summary.js'] },
  { id: 'atoms', title: 'Atoms', subtitle: 'Small semantic parts', description: 'Native buttons, inputs, fields, icons, surfaces and status. Theme one token and the parts respond together.', consumes: 'Consumes shared tokens and core definitions.', files: ['atoms/atoms.css', 'atoms/icon.js', 'atoms/field.js'] },
  { id: 'information', title: 'Information', subtitle: 'Meaning at every size', description: 'A typed, ordered information model feeds metrics, a summary and a preview. The available space changes detail, while the values keep their meaning.', consumes: 'Consumes core data rules and visual atoms.', files: ['atoms/summary.js', 'components/metric.js', 'components/preview.js'] },
  { id: 'panel', title: 'Panel', subtitle: 'A reusable container', description: 'The panel combines controls, a surface and information. Its full content stays mounted while you move, minimize, restore or dock it.', consumes: 'Consumes atoms, summaries, preview and geometry rules.', files: ['components/panels.js', 'components/panel-styles.js', 'atoms/tab.js'] },
  { id: 'workspace', title: 'Workspace', subtitle: 'Placement + behavior', description: 'The owner coordinates panel bounds, measured tabs, responsive layout and Escape. Individual atoms have no knowledge of this workspace.', consumes: 'Consumes the panel public contract and core edge metadata.', files: ['components/workspace.js', 'core/docking.js'] },
  { id: 'presets', title: 'Composition', subtitle: 'Presets + a real page', description: 'The page chooses data, content and connections. Sales, queues and service health are data presets of the same tool. They introduce no new business-specific component.', consumes: 'Consumes the reusable layers above. A future authorized service can replace the simulated source.', files: ['presets/examples.js', 'system.js', 'system.html'] },
];
const workspaceRoot = $('#system-workspace');
const tool = $('#system-tool');
const controller = new PanelWorkspace(workspaceRoot, { stackBelow: 0, tabStart: 18, tabGap: 8 });
const source = new DataChannel({ preset: 'sales', tick: 0, live: false });
let timer;
let selectedLayer = 'panel';
const flowTimers = new Set();

function trace(message) {
  const item = document.createElement('li');
  item.textContent = `${String(source.snapshot.tick).padStart(2, '0')} / ${message}`;
  $('#system-events').prepend(item);
  while ($('#system-events').children.length > 18) $('#system-events').lastElementChild.remove();
}
function selectLayer(id) {
  selectedLayer = id;
  const layer = layers.find(item => item.id === id);
  if (!layer) return;
  document.querySelectorAll('[data-layer-choice]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.layerChoice === id)));
  document.querySelectorAll('[data-system-layer]').forEach(node => node.classList.toggle('selected-layer', node.dataset.systemLayer === id));
  const title = document.createElement('h2'); title.textContent = layer.title;
  const description = document.createElement('p'); description.textContent = layer.description;
  const files = document.createElement('div'); files.className = 'layer-files';
  for (const path of layer.files) { const row = document.createElement('div'); row.textContent = `dist/${path}`; files.append(row); }
  const dependency = document.createElement('div'); dependency.className = 'dependency-note'; dependency.textContent = layer.consumes;
  $('#layer-inspector').replaceChildren(title, description, files, dependency);
}
layers.forEach((layer, index) => {
  const button = document.createElement('button'); button.type = 'button'; button.className = 'layer-choice'; button.dataset.layerChoice = layer.id;
  const number = document.createElement('span'); number.className = 'layer-number'; number.textContent = String(index + 1).padStart(2, '0');
  const label = document.createElement('span'); const title = document.createElement('strong'); title.textContent = layer.title;
  const subtitle = document.createElement('small'); subtitle.textContent = layer.subtitle; label.append(title, subtitle); button.append(number, label);
  button.addEventListener('click', () => selectLayer(layer.id)); $('#layer-list').append(button);
});
for (const preset of EXAMPLE_PRESETS) {
  const option = document.createElement('option'); option.value = preset.id; option.textContent = preset.label; $('#system-preset').append(option);
}

function pulseFlow() {
  for (const timer of flowTimers) clearTimeout(timer);
  flowTimers.clear();
  document.querySelectorAll('[data-flow]').forEach((node, index) => {
    node.classList.remove('flash');
    const timer = setTimeout(() => { node.classList.add('flash'); flowTimers.delete(timer); }, index * 90);
    const off = setTimeout(() => { node.classList.remove('flash'); flowTimers.delete(off); }, 750 + index * 90);
    flowTimers.add(timer); flowTimers.add(off);
  });
}
source.subscribe(state => {
  const model = exampleSnapshot(state.preset, state.tick, { live: state.live });
  // This generic view renders every preset through the same atoms and panel.
  const currentIds = [...$('#tool-metrics').children].map(node => node.dataset.metricId).join(',');
  if (currentIds !== model.items.map(item => item.id).join(',')) {
    $('#tool-metrics').replaceChildren(...model.items.map(item => {
      const metric = document.createElement('base-metric'); metric.dataset.metricId = item.id; return metric;
    }));
  }
  for (const [index, item] of model.items.entries()) {
    const metric = $('#tool-metrics').children[index];
    metric.setAttribute('label', item.label); metric.setAttribute('format', item.format); metric.setAttribute('currency', item.currency); metric.value = item.value;
  }
  tool.setAttribute('title', model.label); tool.setAttribute('icon', model.icon); tool.summary = model;
  $('#tool-tracker').data = model; $('#system-summary').data = model;
  document.querySelectorAll('[data-system-summary]').forEach(summary => { summary.data = model; });
  $('#tool-status').textContent = model.status.label; $('#tool-status').dataset.tone = model.status.tone;
  $('#source-state').textContent = state.live ? 'Simulated feed running' : 'Simulation paused';
  $('#source-state').dataset.tone = state.live ? 'success' : 'neutral';
  $('#system-run').textContent = state.live ? 'Pause simulation' : 'Run simulation'; $('#system-run').setAttribute('aria-pressed', String(state.live));
  $('#system-model').textContent = JSON.stringify(model, null, 2);
  trace(`${state.preset} preset → shared snapshot → ${model.items.length} ordered values`);
  pulseFlow();
});

function scheduleSource() {
  clearInterval(timer);
  if (source.snapshot.live && !document.hidden) timer = setInterval(() => source.update({ tick: source.snapshot.tick + 1 }), 2500);
}
$('#system-step').addEventListener('click', () => source.update({ tick: source.snapshot.tick + 1 }));
$('#system-run').addEventListener('click', () => { source.update({ live: !source.snapshot.live }); scheduleSource(); });
$('#system-preset').addEventListener('change', event => {
  source.update({ preset: event.target.value, tick: 0 });
  trace('Data preset changed; the panel and note input were retained.');
});
$('#system-full').addEventListener('click', () => tool.restore());
$('#system-minimize').addEventListener('click', () => tool.minimize());
$('#system-edge').addEventListener('change', event => tool.dock(event.target.value));
workspaceRoot.addEventListener('panel-change', event => {
  $('#system-edge').value = tool.getAttribute('edge') || 'floating';
  trace(`${event.detail.action.toLowerCase()} / same panel identity`);
});
$('#system-note').addEventListener('change', () => trace('Tool note updated; no server request or preset mutation.'));
$('#system-outline').addEventListener('change', event => { document.body.classList.toggle('show-boundaries', event.target.checked); selectLayer(selectedLayer); });
$('#system-clear-events').addEventListener('click', () => $('#system-events').replaceChildren());
function resizeSmallView() {
  const width = Number($('#system-size').value);
  $('#system-summary-frame').style.width = `${width}px`; $('#system-size-label').textContent = `${width}px`;
  workspaceRoot.style.setProperty('--minimized-width', `${width}px`);
  workspaceRoot.style.setProperty('--minimized-height', `${width < 80 ? 64 : width < 180 ? 96 : width < 280 ? 116 : 152}px`);
  workspaceRoot.style.setProperty('--tab-summary-width', `${Math.max(24, width - 12)}px`);
}
$('#system-size').addEventListener('input', resizeSmallView);
const detailObserver = new MutationObserver(() => {
  $('#summary-level').textContent = ({ signal: 'Live signal', primary: 'Primary value', compact: 'Top values', preview: 'Information preview' })[$('#system-summary').dataset.detail] || 'Adaptive information';
});
detailObserver.observe($('#system-summary'), { attributes: true, attributeFilter: ['data-detail'] });
$('#system-theme').addEventListener('change', event => { document.documentElement.dataset.theme = event.target.value; trace('Theme tokens updated across existing atoms.'); });
$('#system-density').addEventListener('change', event => { document.documentElement.dataset.density = event.target.value; trace('Density tokens updated; data and components retained.'); });
document.addEventListener('visibilitychange', scheduleSource);
window.addEventListener('pageshow', scheduleSource);
window.addEventListener('pagehide', event => {
  clearInterval(timer); for (const timer of flowTimers) clearTimeout(timer); flowTimers.clear();
  if (!event.persisted) { controller.dispose(); detailObserver.disconnect(); }
});
selectLayer(selectedLayer); resizeSmallView();
