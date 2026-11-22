import { CHECKLIST_LAYERS, CHECKLIST } from './checklist.js';
import { element, link } from './atoms/ui.js';
import { banner } from './atoms/overlays.js';
import { ThemeProvider } from './platform/foundation.js';
import { demoFor } from './library-demos.js';
import { workspaceBench } from './workspace-bench.js';
import { EXTENSIONS } from './extensions.js';
import { extensionDemo } from './extension-demos.js';
const theme = new ThemeProvider(), catalog = document.querySelector('#catalog'), search = document.querySelector('#search'), filter = document.querySelector('#layer-filter');
const cards = [], disposers = []; let failures = 0;
for (const layer of CHECKLIST_LAYERS) {
  filter.append(element('option', { value: layer.id }, layer.label));
  const grid = element('div', { className: 'atom-grid' }), section = element('details', { className: 'layer-section', open: true, id: `layer-${layer.id}` }, [element('summary', {}, [element('span', { className: 'layer-number' }, String(layer.items[0].layerNumber).padStart(2, '0')), element('h2', {}, layer.label), element('small', {}, `${layer.items.length} entries`)]), grid]);
  for (const entry of layer.items) {
    const example = element('div', { className: 'atom-example' }), card = element('article', { className: 'atom-card', id: entry.id }, [element('header', {}, [element('h3', {}, entry.name), element('small', {}, entry.group)]), example]);
    try { const demo = demoFor(entry); example.append(demo.node); disposers.push(demo.dispose); if (demo.note) card.append(element('p', { className: 'atom-note' }, demo.note)); card.dataset.implementation = 'available'; } catch (error) { failures++; card.classList.add('atom-error'); example.append(banner(error.message, { tone: 'danger' })); card.dataset.implementation = 'error'; console.error(entry.id, error); }
    card.append(element('footer', {}, [element('span', {}, 'Browser contract checks tracked separately'), link(entry.source, entry.source, { target: '_blank' })])); grid.append(card); cards.push({ card, section, layer: layer.id, searchable: `${entry.name} ${entry.group} ${layer.label}`.toLowerCase() });
  }
  catalog.append(section);
}
const extensionGrid = element('div', { className: 'atom-grid' }), extensionSection = element('details', { className: 'layer-section', id: 'extensions', open: true }, [element('summary', {}, [element('span', { className: 'layer-number' }, '+'), element('h2', {}, 'Input & program extensions'), element('small', {}, '3 atoms · 2 adapters · 1 widget')]), extensionGrid]);
filter.append(element('option', { value: 'extensions' }, 'Input / program extensions'));
for (const entry of EXTENSIONS) { const demo = extensionDemo(entry), card = element('article', { className: 'atom-card', id: `extension-${entry.id}` }, [element('header', {}, [element('h3', {}, entry.name), element('small', {}, entry.kind)]), element('div', { className: 'atom-example' }, demo.node), element('footer', {}, [link(entry.demoPage ? 'Form input' : 'Input lab', entry.demoPage || 'peripherals.html'), link(entry.source, entry.source)])]); disposers.push(demo.dispose); extensionGrid.append(card); cards.push({ card, section: extensionSection, layer: 'extensions', searchable: `${entry.name} ${entry.kind} ${entry.description} peripherals notes`.toLowerCase() }); }
catalog.append(extensionSection);
function applyFilter() { const query = search.value.trim().toLowerCase(); let shown = 0; for (const item of cards) { item.card.hidden = !(filter.value === 'all' || filter.value === item.layer) || !item.searchable.includes(query); if (!item.card.hidden) shown++; } for (const section of catalog.children) { section.hidden = !section.querySelector('.atom-card:not([hidden])'); if (query || filter.value !== 'all') section.open = true; } document.querySelector('#visible-count').value = `${shown} / ${CHECKLIST.length + EXTENSIONS.length} entries (194 master + ${EXTENSIONS.length} extensions)`; }
function tokenValues() { document.querySelectorAll('[data-token]').forEach(node => node.textContent = getComputedStyle(node).getPropertyValue(node.dataset.token).trim()); }
search.addEventListener('input', applyFilter); filter.addEventListener('change', applyFilter);
document.querySelector('#theme').addEventListener('change', event => { theme.update({ theme: event.target.value }); tokenValues(); });
document.querySelector('#motion').addEventListener('change', event => theme.update({ reducedMotion: event.target.value === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches }));
document.querySelector('#expand-all').onclick = () => [...catalog.children].forEach(section => section.open = true);
document.querySelector('#collapse-all').onclick = () => [...catalog.children].forEach(section => section.open = false);
const bench = workspaceBench(); document.querySelector('#workspace-host').append(bench); bench.start();
document.querySelector('#coverage').textContent = `${CHECKLIST.length - failures} examples mounted${failures ? `; ${failures} need attention` : ' · check interactions below'}`;
document.documentElement.dataset.libraryReady = String(failures === 0); applyFilter(); requestAnimationFrame(tokenValues);
window.addEventListener('pagehide', () => { disposers.forEach(dispose => dispose()); bench.dispose(); theme.dispose(); }, { once: true });
