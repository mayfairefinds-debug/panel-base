import './components.js';

const results = document.querySelector('#results');
const fixture = document.querySelector('#fixture');
let passed = 0, failed = 0;
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
async function test(name, run) {
  const item = document.createElement('li');
  try { await run(); passed++; item.textContent = `PASS · ${name}`; item.className = 'pass'; }
  catch (error) { failed++; item.textContent = `FAIL · ${name}: ${error.message}`; item.className = 'fail'; }
  results.append(item);
}
const panel = document.createElement('base-panel');
panel.setAttribute('title', 'Contract fixture');
const editor = document.createElement('input');
editor.value = 'Preserve me';
panel.append(editor);
fixture.append(panel);
await frame();
await test('Panels: move clamps to owner bounds', () => {
  panel.move(100000, -500);
  assert(panel.offsetLeft + panel.offsetWidth <= fixture.clientWidth, 'right bound');
  assert(panel.offsetTop === 0, 'top bound');
});
await test('Flyouts: four edges preserve the original content node and value', () => {
  for (const edge of ['left', 'right', 'top', 'bottom']) {
    panel.dock(edge);
    assert(panel.getAttribute('edge') === edge && panel.hasAttribute('open'), edge);
    assert(panel.firstElementChild === editor && editor.value === 'Preserve me', 'content changed');
    assert(getComputedStyle(panel.shadowRoot.querySelector('.shell')).display !== 'none', 'shell missing');
  }
});
await test('Flyouts: close returns focus to tab; toggle opens again', () => {
  panel.close();
  assert(!panel.hasAttribute('open'), 'still open');
  assert(panel.shadowRoot.activeElement === panel.shadowRoot.querySelector('.tab'), 'focus not returned');
  panel.toggle();
  assert(panel.hasAttribute('open'), 'not opened');
});
await test('Panels: title stays inside the box; close stays at the top-right', () => {
  panel.dock('floating');
  const root = panel.shadowRoot;
  const surface = root.querySelector('.shell').getBoundingClientRect();
  const title = root.querySelector('.title').getBoundingClientRect();
  const close = root.querySelector('.close').getBoundingClientRect();
  assert(title.top >= surface.top && title.left >= surface.left, 'title outside box');
  assert(surface.right - close.right >= 0 && surface.right - close.right <= 10, 'close not at right corner');
  assert(close.top >= surface.top && close.bottom <= surface.top + 34, 'close not at top corner');
  assert(getComputedStyle(root.querySelector('.close')).opacity === '1', 'close hidden at rest');
  assert(getComputedStyle(root.querySelector('header')).borderBottomWidth === '0px', 'heavy title divider');
});
await test('Flyouts: focus never scrolls a clipped owner or the page', async () => {
  fixture.style.overflow = 'hidden';
  try {
    for (const edge of ['left', 'right', 'top', 'bottom']) {
      fixture.scrollTo(0, 0);
      panel.dock(edge);
      panel.close();
      await new Promise(resolve => setTimeout(resolve, 340));
      const pageX = window.scrollX, pageY = window.scrollY;
      panel.toggle();
      assert(fixture.scrollLeft === 0 && fixture.scrollTop === 0, `${edge}: owner scrolled on open`);
      assert(window.scrollX === pageX && window.scrollY === pageY, `${edge}: page scrolled on open`);
      panel.close();
      assert(fixture.scrollLeft === 0 && fixture.scrollTop === 0, `${edge}: owner scrolled on close`);
      assert(window.scrollX === pageX && window.scrollY === pageY, `${edge}: page scrolled on close`);
    }
  } finally { fixture.style.overflow = ''; }
});
await test('Flyouts: closed surfaces are inert; the attached tab travels with the panel', async () => {
  for (const edge of ['left', 'right', 'top', 'bottom']) {
    panel.dock(edge);
    await new Promise(resolve => setTimeout(resolve, 340));
    const before = panel.shadowRoot.querySelector('.tab').getBoundingClientRect();
    const ownerBefore = fixture.getBoundingClientRect();
    const transformBefore = getComputedStyle(panel).transform;
    panel.close();
    assert(panel.shadowRoot.querySelector('.shell').inert, `${edge}: closed content accepts focus`);
    assert(panel.shadowRoot.querySelector('.tab').shadowRoot.querySelector('button').getAttribute('aria-expanded') === 'false', `${edge}: tab state`);
    await new Promise(resolve => setTimeout(resolve, 340));
    const after = panel.shadowRoot.querySelector('.tab').getBoundingClientRect();
    const ownerAfter = fixture.getBoundingClientRect();
    // Focus return can scroll the document. Measure travel relative to the owner.
    const distance = ['left', 'right'].includes(edge)
      ? Math.abs((after.x - ownerAfter.x) - (before.x - ownerBefore.x))
      : Math.abs((after.y - ownerAfter.y) - (before.y - ownerBefore.y));
    assert(distance > 100, `${edge}: tab travel was ${Math.round(distance)}px; transforms ${transformBefore} -> ${getComputedStyle(panel).transform}; panel height ${panel.offsetHeight}px; tab y ${before.y} -> ${after.y}; owner y ${ownerBefore.y} -> ${ownerAfter.y}`);
    assert(getComputedStyle(panel.shadowRoot.querySelector('.shell')).visibility === 'hidden', `${edge}: closed surface visible`);
    panel.toggle();
    assert(!panel.shadowRoot.querySelector('.shell').inert, `${edge}: opened content still inert`);
  }
});
await test('Panels: float/close is reversible and keeps content', () => {
  panel.dock('floating');
  panel.close();
  assert(panel.hidden && getComputedStyle(panel).display === 'none', 'not hidden');
  panel.hidden = false;
  assert(panel.firstElementChild === editor, 'content replaced');
});
await test('Panels: disconnected/reconnected listeners do not duplicate events', () => {
  panel.remove(); fixture.append(panel);
  let changes = 0;
  const count = () => changes++;
  panel.addEventListener('panel-change', count);
  panel.shadowRoot.querySelector('.close').click();
  panel.removeEventListener('panel-change', count);
  assert(changes === 1, 'wrong event count');
});
await test('Metrics: property and format changes render as text', () => {
  const metric = document.createElement('base-metric');
  fixture.append(metric);
  metric.setAttribute('format', 'currency'); metric.value = 2840;
  assert(metric.shadowRoot.querySelector('.value').textContent === '$2,840', 'formatting');
  metric.setAttribute('format', 'text'); metric.value = '<script>not HTML</script>';
  assert(metric.shadowRoot.querySelector('.value').children.length === 0, 'HTML evaluated');
  metric.remove();
});
const content = document.createElement('base-content');
const placeholder = document.createElement('p'); placeholder.textContent = 'Future tool';
content.append(placeholder); fixture.append(content);
await test('Content: mount/replace/clear/disconnect dispose exactly once', () => {
  let disposed = 0;
  content.mount(document.createElement('p'), { dispose: () => disposed++ });
  content.mount(document.createElement('button'));
  assert(disposed === 1, 'replacement did not dispose');
  content.mount(document.createElement('p'), { dispose: () => disposed++ });
  content.clear();
  assert(disposed === 2 && !content.shadowRoot.querySelector('slot').hidden, 'clear');
  content.mount(document.createElement('p'), { dispose: () => disposed++ });
  content.remove(); fixture.append(content);
  assert(disposed === 3, 'disconnect');
});
await test('Content: embedded tools are sandboxed without same-origin privileges', () => {
  const embed = content.runHTML('<button>Independent tool</button>');
  assert(embed.sandbox.contains('allow-scripts'), 'scripts not allowed');
  assert(!embed.sandbox.contains('allow-same-origin'), 'same origin privilege');
  let rejected = false;
  try { content.embed('javascript:alert(1)'); } catch { rejected = true; }
  assert(rejected, 'unsafe URL accepted');
  content.clear();
});
await test('Content: HTTP failure produces error state and a rejected promise', async () => {
  let state;
  content.addEventListener('content-state', event => { state = event.detail.status; });
  let rejected = false;
  try { await content.loadJSON('./does-not-exist.json', () => document.createElement('p')); } catch { rejected = true; }
  assert(rejected && state === 'error', 'error hidden');
});
await test('Tooltip: accessible context and Escape dismissal', () => {
  const tip = document.createElement('base-tooltip'); tip.setAttribute('tip', 'Helpful');
  const button = document.createElement('button'); button.textContent = 'Focus'; tip.append(button); fixture.append(tip);
  assert(button.getAttribute('aria-description') === 'Helpful', 'description');
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert(tip.hasAttribute('dismissed'), 'not dismissed'); tip.remove();
});
await test('Ambient display: standalone mode/pause attributes work', () => {
  const display = document.createElement('base-display'); display.setAttribute('mode', 'wave'); fixture.append(display);
  assert(getComputedStyle(display.shadowRoot.querySelector('.wave')).display === 'flex', 'wave missing');
  display.setAttribute('paused', '');
  assert(getComputedStyle(display.shadowRoot.querySelector('.orbit')).animationPlayState === 'paused', 'not paused'); display.remove();
});
fixture.replaceChildren();
document.querySelector('#summary').textContent = `${passed} passed · ${failed} failed`;
document.title = `Base verification: ${passed} passed, ${failed} failed`;
