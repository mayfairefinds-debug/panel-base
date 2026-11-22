import { PanelWorkspace, BaseTab } from './components.js';
import { ATOM_CATALOG } from './atoms/catalog.js';

const fixture = document.querySelector('#fixtures');
const results = document.querySelector('#results');
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
async function until(condition, message) {
  const start = performance.now();
  while (!condition()) {
    if (performance.now() - start > 3000) throw new Error(message);
    await wait(20);
  }
}
let passed = 0, failed = 0;
async function test(name, run) {
  const item = document.createElement('li');
  try { await run(); passed++; item.textContent = `PASS · ${name}`; item.style.color = 'var(--success)'; }
  catch (error) { failed++; item.textContent = `FAIL · ${name}: ${error.message}`; item.style.color = 'var(--danger)'; }
  results.append(item);
}

await test('Native atoms preserve disabled behavior and native input state', () => {
  const button = document.createElement('button'); button.dataset.atom = 'button'; button.disabled = true;
  let activations = 0; button.addEventListener('click', () => activations++); fixture.append(button); button.click();
  assert(activations === 0, 'disabled button activated');
  const toggle = document.createElement('input'); toggle.type = 'checkbox'; toggle.dataset.atom = 'toggle'; fixture.append(toggle);
  toggle.click(); assert(toggle.checked, 'native checked state not updated');
  toggle.remove(); button.remove();
});
await test('Field provides a real label, form data, descriptions and native validity', async () => {
  const form = document.createElement('form'); const field = document.createElement('base-field');
  field.setAttribute('label', 'Email'); field.setAttribute('hint', 'Visible help');
  const input = document.createElement('input'); input.name = 'email'; input.type = 'email'; input.required = true; input.value = 'bad';
  field.append(input); form.append(field); fixture.append(form); await frame();
  assert(input.labels.length === 1 && input.labels[0].textContent === 'Email', 'native label association');
  assert(!input.validity.valid, 'native validity lost');
  input.value = 'test@example.com';
  assert(new FormData(form).get('email') === 'test@example.com', 'form submission value lost');
  const described = input.getAttribute('aria-describedby');
  assert(document.getElementById(described)?.textContent === 'Visible help', 'hint association');
  field.setAttribute('error', 'Fix this'); assert(input.getAttribute('aria-invalid') === 'true', 'error missing');
  field.removeAttribute('error'); assert(!input.hasAttribute('aria-invalid'), 'error not cleared'); form.remove();
});
await test('Field replacement/reconnection updates labels without leaking owned descriptions', async () => {
  const field = document.createElement('base-field'); field.setAttribute('label', 'First'); field.setAttribute('hint', 'Context');
  const first = document.createElement('input'); first.setAttribute('aria-describedby', 'external-context'); field.append(first); fixture.append(field);
  const replacement = document.createElement('textarea'); field.replaceChildren(replacement);
  await until(() => replacement.labels?.length === 1, 'replacement was not labeled');
  assert(first.getAttribute('aria-describedby') === 'external-context', 'external description changed');
  field.setAttribute('label', 'Updated'); assert(replacement.labels[0].textContent === 'Updated', 'runtime label not updated');
  field.remove(); fixture.append(field); await frame();
  assert(replacement.labels.length === 1, 'reconnection duplicated labels'); field.remove();
});
await test('Icons reject unknown/prototype names and runtime updates render finite artwork', () => {
  const icon = document.createElement('base-icon'); fixture.append(icon);
  for (const name of ['constructor', '__proto__', '<svg onload=alert(1)>']) {
    icon.setAttribute('name', name); assert(icon.shadowRoot.querySelector('svg').children.length === 0, 'unknown artwork accepted');
  }
  icon.setAttribute('name', 'close'); assert(icon.shadowRoot.querySelector('path'), 'known icon missing'); icon.remove();
});
await test('Tab is portable, updates state/text, preserves focus and honors disabled', () => {
  const tab = new BaseTab(); tab.setAttribute('label', 'Tools'); fixture.append(tab);
  const button = tab.shadowRoot.querySelector('button');
  tab.expanded = true; assert(button.getAttribute('aria-expanded') === 'true', 'expanded state');
  tab.setAttribute('label', '<b>Plain text</b>'); assert(tab.shadowRoot.querySelector('span').children.length === 0, 'label parsed as HTML');
  tab.focus({ preventScroll: true }); assert(tab.shadowRoot.activeElement === button, 'focus delegation');
  let clicks = 0; tab.addEventListener('click', () => clicks++); tab.setAttribute('disabled', ''); button.click();
  assert(clicks === 0, 'disabled tab activated'); tab.remove();
});
await test('Theme tokens update both native controls and shadow atoms', () => {
  const host = document.createElement('div'); host.style.setProperty('--accent', '#123456'); host.style.setProperty('--icon-size', '23px');
  const button = document.createElement('button'); button.dataset.atom = 'button'; button.dataset.variant = 'primary';
  const icon = document.createElement('base-icon'); icon.setAttribute('name', 'plus'); host.append(button, icon); fixture.append(host);
  assert(getComputedStyle(button).backgroundColor === 'rgb(18, 52, 86)', 'native theme not inherited');
  assert(icon.getBoundingClientRect().width === 23, 'shadow size token not inherited');
  host.style.setProperty('--accent', '#654321');
  assert(getComputedStyle(button).backgroundColor === 'rgb(101, 67, 33)', 'runtime theme update missing'); host.remove();
});
await test('Catalog examples use defined elements and unique IDs', async () => {
  assert(new Set(ATOM_CATALOG.map(atom => atom.id)).size === ATOM_CATALOG.length, 'duplicate catalog entry');
  const host = document.createElement('div'); fixture.append(host);
  for (const atom of ATOM_CATALOG) {
    host.innerHTML = atom.html;
    for (const node of host.querySelectorAll('*')) if (node.localName.includes('-')) assert(customElements.get(node.localName), `undefined ${node.localName}`);
  }
  host.remove();
});

function workspaceFixture() {
  const root = document.createElement('div');
  root.style.cssText = 'position:relative;isolation:isolate;width:800px;height:420px;overflow:clip';
  fixture.append(root); return root;
}
function panelIn(root, edge = 'left', label = 'Tool') {
  const panel = document.createElement('base-panel'); panel.setAttribute('edge', edge); panel.setAttribute('tab', label); panel.setAttribute('title', label);
  const input = document.createElement('input'); input.value = 'Keep me'; panel.append(input); root.append(panel); return panel;
}
await test('Flyout depth/span/inset are configuration, independent of demo dimensions', async () => {
  const root = workspaceFixture(); root.style.setProperty('--flyout-size', '187px'); root.style.setProperty('--flyout-span', '260px'); root.style.setProperty('--dock-inset', '12px');
  const panel = panelIn(root); const controller = new PanelWorkspace(root, { stackBelow: 0 });
  try {
    await frame(); await frame();
    assert(panel.offsetWidth === 187 && panel.offsetHeight === 260 && panel.offsetTop === 12, 'side geometry ignored tokens');
    panel.dock('top'); await frame();
    assert(panel.offsetWidth === 260 && panel.offsetHeight === 187, 'horizontal geometry ignored tokens');
    root.style.setProperty('--flyout-size', '211px'); await frame();
    assert(panel.offsetHeight === 211, 'runtime depth not updated');
  } finally { controller.dispose(); root.remove(); }
});
await test('Workspace measures tabs after label changes and packs newly added panels', async () => {
  const root = workspaceFixture(); const first = panelIn(root, 'left', 'A'); const second = panelIn(root, 'left', 'B');
  const controller = new PanelWorkspace(root, { stackBelow: 0, tabStart: 11, tabGap: 7 });
  try {
    await until(() => first.shadowRoot.querySelector('.tab').offsetHeight > 0, 'tab never measured'); controller.layout();
    const expected = () => 11 + first.shadowRoot.querySelector('.tab').offsetHeight + 7;
    await until(() => parseFloat(second.style.getPropertyValue('--tab-offset')) === expected(), 'initial packing');
    first.setAttribute('tab', 'A much longer tool name');
    await until(() => parseFloat(second.style.getPropertyValue('--tab-offset')) === expected(), 'label resize not packed');
    const third = panelIn(root, 'left', 'C');
    await until(() => third.style.getPropertyValue('--tab-offset') !== '', 'new panel not packed');
    controller.configure({ tabGap: 13 }); await frame();
    assert(parseFloat(second.style.getPropertyValue('--tab-offset')) === 11 + first.shadowRoot.querySelector('.tab').offsetHeight + 13, 'configuration update');
  } finally { controller.dispose(); root.remove(); }
});
await test('Workspace responsive policy uses owner width, and disposal detaches observers', async () => {
  const root = workspaceFixture(); const panel = panelIn(root); const controller = new PanelWorkspace(root, { stackBelow: 600 });
  try {
    root.style.width = '400px';
    await until(() => panel.getAttribute('layout') === 'stack', 'owner resize not observed');
    controller.configure({ stackBelow: 0 }); await frame(); assert(!panel.hasAttribute('layout'), 'stack policy not configurable');
    controller.dispose(); const added = panelIn(root, 'right'); await wait(100);
    assert(added.style.getPropertyValue('--tab-offset') === '', 'disposed controller still changed layout');
  } finally { controller.dispose(); root.remove(); }
});
await test('Escape closes only the owner workspace; independent content is retained', () => {
  const firstRoot = workspaceFixture(), secondRoot = workspaceFixture();
  const first = panelIn(firstRoot), second = panelIn(secondRoot);
  const firstController = new PanelWorkspace(firstRoot, { stackBelow: 0 }), secondController = new PanelWorkspace(secondRoot, { stackBelow: 0 });
  try {
    first.toggle(); second.toggle();
    first.shadowRoot.querySelector('.close').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
    assert(!first.hasAttribute('open') && second.hasAttribute('open'), 'workspace ownership leaked');
    assert(first.firstElementChild.value === 'Keep me', 'content lost');
  } finally { firstController.dispose(); secondController.dispose(); firstRoot.remove(); secondRoot.remove(); }
});
const salesSummary = {
  label: 'Sales example', icon: 'chart', status: { label: 'Demo feed', tone: 'success', live: true },
  items: [{ id: 'revenue', label: 'Revenue', value: 2840, format: 'currency' }, { id: 'orders', label: 'Orders', value: 24, format: 'number' }, { id: 'visitors', label: 'Visitors', value: 128, format: 'number' }],
  tracker: { label: 'Recent demo values', values: [2500, 2660, 2840] },
};
await test('Summary changes detail by measured width and live updates keep explicit priority', async () => {
  const summary = document.createElement('base-summary'); summary.style.width = '40px'; summary.data = salesSummary; fixture.append(summary);
  try {
    await until(() => summary.dataset.detail === 'signal', 'signal level');
    assert(summary.shadowRoot.querySelectorAll('.item').length === 0, 'signal shows too many values');
    summary.style.width = '90px'; await until(() => summary.dataset.detail === 'primary', 'primary level');
    assert(summary.shadowRoot.querySelectorAll('.item').length === 1 && summary.shadowRoot.querySelector('.value').textContent === '$2.8K', 'wrong first value');
    summary.style.width = '190px'; await until(() => summary.dataset.detail === 'compact', 'compact level');
    assert(summary.shadowRoot.querySelectorAll('.item').length === 3, 'top three missing');
    summary.data = { ...salesSummary, items: salesSummary.items.map((item, index) => index ? item : { ...item, value: 3200 }) };
    assert(summary.shadowRoot.querySelector('.value').textContent === '$3.2K', 'live value not updated');
    summary.style.width = '300px'; await until(() => summary.dataset.detail === 'preview', 'preview level');
    assert(summary.shadowRoot.querySelector('.value').textContent === '$3,200', 'preview did not expand display precision');
  } finally { summary.remove(); }
});
await test('Tab carries live summary data and meaningful accessible values instead of initials', () => {
  const tab = document.createElement('base-tab'); tab.setAttribute('label', 'Sales'); tab.summary = salesSummary; fixture.append(tab);
  try {
    const summary = tab.shadowRoot.querySelector('base-summary');
    assert(summary.data.items.length === 3 && summary.data.icon === 'chart', 'summary not forwarded');
    assert(tab.shadowRoot.querySelector('button').getAttribute('aria-label').includes('Revenue: $2,840'), 'accessible information missing');
    tab.summary = { ...salesSummary, status: { label: 'Paused', tone: 'neutral', live: false } };
    assert(!summary.shadowRoot.querySelector('.status').classList.contains('live'), 'paused source still pulses');
  } finally { tab.remove(); }
});
await test('Minimize, move, update, dock and restore retain the same input and information', async () => {
  const root = workspaceFixture(); const panel = document.createElement('base-panel'); panel.setAttribute('title', 'Sales');
  panel.style.setProperty('--x', '40px'); panel.style.setProperty('--y', '40px');
  const input = document.createElement('input'); input.value = 'Keep this exact node'; panel.append(input); root.append(panel);
  const controller = new PanelWorkspace(root, { stackBelow: 0, minimizeTo:'tile' });
  try {
    panel.summary = salesSummary; panel.minimize(); await frame();
    assert(panel.hasAttribute('minimized') && panel.shadowRoot.querySelector('.shell').inert, 'not minimized/inert');
    assert(input.isConnected && panel.firstElementChild === input, 'content unmounted');
    const x = panel.offsetLeft;
    panel.shadowRoot.querySelector('.mini-handle').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    assert(panel.offsetLeft === x + 10, 'minimized handle did not move');
    panel.summary = { ...salesSummary, items: [{ ...salesSummary.items[0], value: 0 }] };
    assert(panel.shadowRoot.querySelector('.mini-summary').data.items[0].value === 0, 'minimized live data stale');
    panel.restore(); assert(!panel.hasAttribute('minimized') && !panel.shadowRoot.querySelector('.shell').inert, 'restore failed');
    for (const edge of ['left', 'right', 'top', 'bottom']) { panel.dock(edge); panel.close(); assert(panel.tabElement.summary.items[0].value === 0, `${edge}: tab data stale`); }
    panel.dock('floating'); assert(panel.firstElementChild === input && input.value === 'Keep this exact node', 'content identity/value changed');
  } finally { controller.dispose(); root.remove(); }
});
await test('Small preview uses top layer, stays in viewport and dismisses without moving focus', async () => {
  const anchor = document.createElement('button'); anchor.textContent = 'Preview fixture';
  anchor.style.cssText = 'position:fixed;right:2px;bottom:2px;width:24px;height:24px';
  const preview = document.createElement('base-preview'); const summary = document.createElement('base-summary');
  summary.setAttribute('detail', 'preview'); summary.data = salesSummary; preview.append(summary); fixture.append(anchor, preview);
  try {
    anchor.focus({ preventScroll: true }); preview.show(anchor); await frame(); await frame();
    assert(preview.open, 'native popover not shown');
    const popup = preview.shadowRoot.querySelector('.popup'); const rect = popup.getBoundingClientRect();
    assert(rect.left >= 7 && rect.top >= 7 && rect.right <= innerWidth - 7 && rect.bottom <= innerHeight - 7, 'preview outside viewport');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    assert(!preview.open && document.activeElement === anchor, 'dismissal changed focus');
  } finally { preview.remove(); anchor.remove(); }
});
await test('Unconfigured panels invent no KPI; arbitrary summary text remains text', () => {
  const panel = document.createElement('base-panel'); panel.setAttribute('title', 'Unknown tool'); fixture.append(panel);
  try {
    assert(panel.summary.items.length === 0 && panel.summary.icon === 'grid', 'invented business summary');
    panel.summary = { label: 'Note', items: [{ label: 'Text', value: '<img src=x onerror=alert(1)>' }] };
    const summary = panel.shadowRoot.querySelector('.mini-summary'); summary.setAttribute('detail', 'primary');
    assert(summary.shadowRoot.querySelector('.value').children.length === 0, 'summary text evaluated as markup');
  } finally { panel.remove(); }
});
fixture.replaceChildren();
document.querySelector('#summary').textContent = `${passed} passed · ${failed} failed`;
document.title = `Base atom checks: ${passed} passed, ${failed} failed`;
