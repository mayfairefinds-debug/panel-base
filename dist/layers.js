import { CHECKLIST_LAYERS } from './checklist.js';
import { DataChannel } from './core/data.js';
import { element, link } from './atoms/ui.js';
import { button } from './atoms/inputs.js';
import { ThemeProvider } from './platform/foundation.js';
import { compose } from './components/composition.js';
import { BUSINESS_PRESETS } from './presets/business.js';
import { workspaceBench } from './workspace-bench.js';
import { decodeView } from './platform/export.js';
import { chartShell } from './charts/shell.js';
import { banner } from './atoms/overlays.js';
const provider = new ThemeProvider(), source = new DataChannel({ preset: 'revenue', revision: 0 }); let content, timer;
const bench = workspaceBench({ prefix: 'assembly' }); document.querySelector('#assembly-workspace').append(bench); bench.start();
const descriptions = [
  ['Foundation', 'Tokens give the kit one visual language. Pure rules validate data, format values and calculate geometry; browser adapters own observers, preferences and exports.', 'core/descriptor.js', 'platform/foundation.js'],
  ['General UI', 'Native controls, text, layout and overlays provide semantics. They take content and callbacks, with no sales or account knowledge.', 'atoms/inputs.js', 'atoms/layout.js'],
  ['Universal display', 'A number, proportion, series or record uses a general display atom. Explicit field types choose formatting and the best small representation.', 'display/renderer.js', 'display/collections.js'],
  ['Charts', 'The descriptor supplies roles. Shared scales, axes and marks build a graph; the shell keeps state while switching between graph and table.', 'charts/render.js', 'charts/shell.js'],
  ['Workspace', 'A panel owns its shell and content continuity. Workspace owners add movement policy, selection, canvas controls, history and layout persistence.', 'components/panels.js', 'components/canvas.js'],
  ['Alive and fun', 'Optional motion adds personality around existing atoms. Effects have cleanup functions and honor reduced motion. Sound starts disabled.', 'effects/motion.js', 'effects/personality.js'],
  ['Business presets', 'A preset supplies names, numbers and general atom configuration. It creates no business-specific component. The composition layer connects it to a source.', 'presets/business.js', 'components/composition.js'],
];
const rail = document.querySelector('#assembly-layers');
function inspect(index) { const [title, description, ...files] = descriptions[index]; [...rail.children].forEach((node, i) => node.setAttribute('aria-pressed', String(i === index))); document.querySelector('#assembly-inspector').replaceChildren(element('strong', {}, `${index + 1}. ${title}`), element('p', {}, description), ...files.map(file => element('div', {}, link(file, file, { target: '_blank' }))), element('p', {}, link(`Explore ${CHECKLIST_LAYERS[index].items.length} entries`, `library.html#layer-${CHECKLIST_LAYERS[index].id}`))); }
CHECKLIST_LAYERS.forEach((layer, index) => rail.append(button(`${index + 1} / ${layer.label}`, { onClick: () => inspect(index) }))); inspect(0);
const presets = document.querySelector('#assembly-preset'); BUSINESS_PRESETS.forEach(preset => presets.append(element('option', { value: preset.id }, preset.title))); presets.value = 'revenue';
function trace(message) { const node = element('li', {}, message), list = document.querySelector('#assembly-trace'); list.prepend(node); while (list.children.length > 8) list.lastElementChild.remove(); }
const unsubscribe = source.subscribe(snapshot => { content?.dispose?.(); const preset = BUSINESS_PRESETS.find(item => item.id === snapshot.preset); let config = structuredClone(preset); if (config.atom === 'stat') config.value += snapshot.revision * 145; if (config.descriptor?.rows) config.descriptor.rows = config.descriptor.rows.map(row => ({ ...row, ...(typeof row.value === 'number' ? { value: row.value + snapshot.revision * 3 } : {}) })); content = compose(config); document.querySelector('#assembly-content').replaceChildren(content); document.querySelector('#assembly-config').textContent = JSON.stringify(config, null, 2); document.querySelector('#assembly-revision').value = `Revision ${snapshot.revision} · simulated`;
  // The page is the source owner: it explicitly supplies small-view priority.
  const items = config.atom === 'stat' ? [{ label: config.label, value: config.value, format: config.type === 'currency' ? 'currency' : 'number' }] : config.atom === 'measure' ? [{ label: config.options.label, value: config.value, format: 'number' }] : [];
  bench.setTool(config, { label: config.title, icon: config.atom === 'chart' ? 'chart' : 'grid', items, status: { label: 'Simulated preset', live: Boolean(timer), tone: 'accent' } });
  trace(`Source r${snapshot.revision} → ${config.atom} renderer → panel + explicit summary → ${preset.title}`); });
presets.onchange = () => source.update({ preset: presets.value, revision: 0 });
const step = () => source.update({ revision: source.snapshot.revision + 1 }); document.querySelector('#assembly-step').onclick = step;
document.querySelector('#assembly-run').onclick = event => { if (timer) { clearInterval(timer); timer = undefined; } else timer = setInterval(step, 2200); event.target.setAttribute('aria-pressed', String(Boolean(timer))); event.target.textContent = timer ? 'Pause demo feed' : 'Run demo feed'; };
document.querySelector('#assembly-theme').onchange = event => provider.update({ theme: event.target.value });
let shared;
if (location.hash.startsWith('#view=')) { try { const decoded = decodeView(location.hash.slice(6)); shared = chartShell(decoded.descriptor, { state: decoded.state }); document.querySelector('#assembly-content').replaceChildren(shared); trace('Opened shared data and chart state from the link.'); } catch (error) { document.querySelector('#assembly-content').replaceChildren(banner(error.message, { tone: 'danger' })); } }
document.documentElement.dataset.assemblyReady = 'true';
window.addEventListener('pagehide', () => { clearInterval(timer); unsubscribe(); provider.dispose(); bench.dispose(); content?.dispose?.(); shared?.dispose(); }, { once: true });
