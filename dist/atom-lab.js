import { PanelWorkspace } from './components.js';
import { ATOM_CATALOG } from './atoms/catalog.js';
import { DOCK_EDGES } from './core/docking.js';

const $ = selector => document.querySelector(selector);
const groups = [...new Set(ATOM_CATALOG.map(atom => atom.group))];
for (const group of groups) {
  const option = document.createElement('option'); option.value = group; option.textContent = group;
  $('#catalog-group').append(option);
}
const cards = ATOM_CATALOG.map(atom => {
  const article = document.createElement('article'); article.className = 'atom-card'; article.id = `atom-${atom.id}`;
  const header = document.createElement('header');
  const title = document.createElement('h3'); title.textContent = atom.name;
  const kind = document.createElement('span'); kind.dataset.atom = 'badge'; kind.textContent = atom.kind;
  header.append(title, kind);
  const summary = document.createElement('p'); summary.className = 'summary'; summary.textContent = atom.summary;
  const preview = document.createElement('div'); preview.className = 'atom-preview';
  preview.innerHTML = atom.html; // Fixed, reviewed project examples. Never search/user text.
  const details = document.createElement('details');
  const toggle = document.createElement('summary'); toggle.textContent = 'Markup & source';
  const source = document.createElement('span'); source.className = 'source'; source.textContent = `dist/${atom.source}`;
  const pre = document.createElement('pre'); const code = document.createElement('code'); code.textContent = atom.html; pre.append(code);
  details.append(toggle, source, pre); article.append(header, summary, preview, details); $('#catalog').append(article);
  return { atom, article };
});
$('#catalog-count').textContent = `${ATOM_CATALOG.length} atoms · shared source`;
function filter() {
  const query = $('#catalog-search').value.trim().toLowerCase();
  const group = $('#catalog-group').value;
  let visible = 0;
  for (const { atom, article } of cards) {
    article.hidden = Boolean((group && atom.group !== group) || !`${atom.name} ${atom.summary} ${atom.group} ${atom.kind}`.toLowerCase().includes(query));
    visible += Number(!article.hidden);
  }
  $('#filter-count').textContent = `${visible} / ${cards.length} visible`;
  $('#no-results').hidden = visible !== 0;
}
$('#catalog-search').addEventListener('input', filter);
$('#catalog-group').addEventListener('change', filter);
filter();

function theme() {
  document.documentElement.dataset.theme = $('#lab-theme').value;
  document.documentElement.dataset.density = $('#lab-density').value;
  $('#lab-accent').value = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
}
$('#lab-theme').addEventListener('change', () => { document.documentElement.style.removeProperty('--accent'); theme(); });
$('#lab-density').addEventListener('change', theme);
$('#lab-accent').addEventListener('input', () => document.documentElement.style.setProperty('--accent', $('#lab-accent').value));
$('#lab-reset').addEventListener('click', () => { document.documentElement.style.removeProperty('--accent'); $('#lab-theme').value = 'graphite'; $('#lab-density').value = 'compact'; theme(); });
theme();

$('#live-label').addEventListener('input', event => {
  const value = event.target.value;
  $('#live-button').textContent = value || 'Action';
  $('#live-tab').setAttribute('label', value || 'Tab');
  $('#live-metric').value = value;
});
$('#live-button').addEventListener('click', () => { $('#live-status').textContent = 'Native button activated'; });
document.addEventListener('click', event => {
  const previewTrigger = event.target.closest('[data-demo-preview]');
  if (previewTrigger) previewTrigger.nextElementSibling.show(previewTrigger);
  const tab = event.target.closest('base-tab[data-demo-tab]');
  if (tab && !tab.hasAttribute('disabled')) tab.expanded = !tab.expanded;
  const button = event.target.closest('button[data-atom],base-tab[data-demo-tab]');
  if (button) $('#event-log').textContent = `Activated: ${button.getAttribute('aria-label') || button.getAttribute('label') || button.textContent.trim()}`;
});

const dockLab = $('#dock-lab');
let count = 0;
function addPanel(edge) {
  const panel = document.createElement('base-panel');
  panel.id = `lab-panel-${++count}`;
  panel.setAttribute('title', `${edge} tool ${count}`);
  panel.setAttribute('tab', `${edge} ${count}`);
  panel.setAttribute('edge', edge);
  const content = document.createElement('div'); content.className = 'lab-panel-content';
  const heading = document.createElement('strong'); heading.textContent = 'Same panel. Different configuration.';
  const note = document.createElement('p'); note.textContent = 'Depth, span, inset, corner and motion are inherited tokens. Close and reopen: this note stays mounted.';
  const field = document.createElement('base-field'); field.setAttribute('label', 'A tool-owned note');
  const input = document.createElement('input'); input.dataset.atom = 'input'; input.placeholder = 'Type, close, reopen'; field.append(input);
  content.append(heading, note, field); panel.append(content); dockLab.append(panel);
  return panel;
}
for (const name of Object.keys(DOCK_EDGES)) {
  const option = document.createElement('option'); option.value = name; option.textContent = name; $('#dock-edge').append(option);
  addPanel(name);
}
const controller = new PanelWorkspace(dockLab, { stackBelow: 0, tabStart: 20, tabGap: 8 });
$('#dock-add').addEventListener('click', () => { const panel = addPanel($('#dock-edge').value); panel.toggle(); });
for (const [id, token, output] of [['dock-size', '--flyout-size', 'dock-size-value'], ['dock-inset', '--dock-inset', 'dock-inset-value']]) {
  $(`#${id}`).addEventListener('input', event => { dockLab.style.setProperty(token, `${event.target.value}px`); $(`#${output}`).textContent = `${event.target.value}px`; });
}
$('#sample-form').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  for (const field of form.querySelectorAll('base-field')) {
    const input = field.querySelector('input');
    if (input.validity.valid) field.removeAttribute('error'); else field.setAttribute('error', input.validationMessage);
  }
  $('#form-result').textContent = form.checkValidity() ? `Local example: ${JSON.stringify(Object.fromEntries(new FormData(form)))}` : 'Check the marked fields.';
});
// Dispose only on a true navigation; bfcache retains the same live document.
window.addEventListener('pagehide', event => { if (!event.persisted) controller.dispose(); });

// An explicit demo source, shared by the full tool and every smaller view.
const informationOwner = document.querySelector('#information-workspace');
const informationPanel = document.querySelector('#information-panel');
const informationController = new PanelWorkspace(informationOwner, { stackBelow: 0 });
const recentRevenue = [];
let informationTick = 0;
let informationPaused = false;
let informationTimer;
function publishInformation(advance = false) {
  if (advance) informationTick++;
  const values = { sales: 2840 + informationTick * 37, orders: 24 + informationTick, visitors: 128 + informationTick % 15 };
  if (advance || !recentRevenue.length) { recentRevenue.push(values.sales); if (recentRevenue.length > 60) recentRevenue.shift(); }
  const model = {
    label: 'Sales example', icon: 'chart',
    status: { label: informationPaused ? 'Demo paused' : 'Demo feed', tone: informationPaused ? 'neutral' : 'success', live: !informationPaused },
    items: [
      { id: 'revenue', label: 'Revenue', value: values.sales, format: 'currency', currency: 'USD' },
      { id: 'orders', label: 'Orders', value: values.orders, format: 'number' },
      { id: 'visitors', label: 'Visitors', value: values.visitors, format: 'number' },
    ], tracker: { label: 'Recent demo revenue', values: recentRevenue },
  };
  informationPanel.summary = model;
  document.querySelectorAll('[data-information-summary]').forEach(summary => { summary.data = model; });
  document.querySelectorAll('[data-information-metric]').forEach(metric => { metric.value = values[metric.dataset.informationMetric]; });
}
function sizeInformation() {
  const width = Number(document.querySelector('#information-size').value);
  document.querySelector('#information-size-value').textContent = `${width}px`;
  document.querySelector('#information-sample').style.width = `${width}px`;
  informationOwner.style.setProperty('--minimized-width', `${width}px`);
  informationOwner.style.setProperty('--minimized-height', `${width < 80 ? 64 : width < 180 ? 96 : width < 280 ? 116 : 152}px`);
  informationOwner.style.setProperty('--tab-summary-width', `${Math.max(24, width - 12)}px`);
}
document.querySelector('#information-size').addEventListener('input', sizeInformation);
document.querySelector('#information-pause').addEventListener('click', event => {
  informationPaused = !informationPaused;
  event.currentTarget.textContent = informationPaused ? 'Resume demo feed' : 'Pause demo feed';
  event.currentTarget.setAttribute('aria-pressed', String(informationPaused));
  publishInformation();
});
document.querySelector('#information-minimize').addEventListener('click', () => informationPanel.minimize());
document.querySelector('#information-restore').addEventListener('click', () => informationPanel.restore());
document.querySelector('#information-edge').addEventListener('change', event => informationPanel.dock(event.target.value));
const informationPreview = document.querySelector('#information-preview');
const informationSample = document.querySelector('#information-sample');
informationSample.addEventListener('pointerenter', () => informationPreview.show(informationSample));
informationSample.addEventListener('focus', () => informationPreview.show(informationSample));
informationSample.addEventListener('pointerleave', informationPreview.scheduleHide);
informationSample.addEventListener('blur', informationPreview.scheduleHide);
informationSample.addEventListener('click', () => { informationPreview.hide(); informationPanel.restore(); });
function restartInformationTimer() {
  clearInterval(informationTimer);
  if (!document.hidden) informationTimer = setInterval(() => { if (!informationPaused) publishInformation(true); }, 2400);
}
publishInformation(); sizeInformation(); restartInformationTimer();
document.addEventListener('visibilitychange', restartInformationTimer);
window.addEventListener('pageshow', restartInformationTimer);
window.addEventListener('pagehide', event => { clearInterval(informationTimer); if (!event.persisted) informationController.dispose(); });
