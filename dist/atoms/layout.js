import { element } from './ui.js';
export const box = (children, attributes = {}) => element('div', { 'data-ui': 'box', ...attributes }, children);
export const stack = (children, { direction = 'column', gap = 'var(--space-2)', ...attributes } = {}) => element('div', { ...attributes, 'data-ui': 'stack', 'data-direction':direction, style: { display: 'flex', flexDirection: direction, gap, ...attributes.style } }, children);
export const grid = (children, { min = '180px', ...attributes } = {}) => element('div', { ...attributes, 'data-ui': 'grid', style: { display: 'grid', gridTemplateColumns: `repeat(auto-fit,minmax(min(100%,${min}),1fr))`, gap: 'var(--space-2)', ...attributes.style } }, children);
export const spacer = () => element('span', { 'data-ui': 'spacer', style: { flex: '1' }, 'aria-hidden': 'true' });
export const divider = () => element('hr', { 'data-ui': 'divider', 'data-atom': 'divider' });
export const scrollArea = (children, { height = '200px', label = 'Scrollable content' } = {}) => element('div', { 'data-ui': 'scroll', tabindex: 0, role: 'region', 'aria-label': label, style: { maxHeight: height } }, children);
export function panelShell({ title, body, footer, actions = [] } = {}) {
  return element('section', { 'data-ui': 'panel-shell' }, [element('header', {}, [element('strong', {}, title), spacer(), ...actions]), element('div', { 'data-ui': 'panel-body' }, body), footer ? element('footer', {}, footer) : null]);
}
export function accordion(items, { multiple = false } = {}) {
  const id = `accordion-${crypto.randomUUID()}`;
  return stack(items.map(item => element('details', { name: multiple ? undefined : id, open: item.open }, [element('summary', {}, item.label), box(item.content)])));
}
export function tabs(items, { selected = items[0]?.id, onChange = () => {} } = {}) {
  const root = box([]), bar = element('div', { role: 'tablist', 'aria-label': 'Views', 'data-ui': 'tabs' });
  const entries = items.map(item => {
    const id = `tab-${crypto.randomUUID()}`, contentId = `${id}-content`;
    const button = element('button', { type: 'button', role: 'tab', id, 'aria-controls': contentId }, item.label);
    const content = element('section', { role: 'tabpanel', id: contentId, 'aria-labelledby': id, tabindex: 0 }, item.content);
    button.addEventListener('click', () => select(item.id)); bar.append(button); return { ...item, button, content };
  });
  function select(id, focus = false) { for (const entry of entries) { const active = entry.id === id; entry.button.setAttribute('aria-selected', String(active)); entry.button.tabIndex = active ? 0 : -1; entry.content.hidden = !active; if (active && focus) entry.button.focus(); } selected = id; onChange(id); }
  bar.addEventListener('keydown', event => { const index = entries.findIndex(entry => entry.id === selected); let next; if (event.key === 'ArrowRight') next = (index + 1) % entries.length; if (event.key === 'ArrowLeft') next = (index - 1 + entries.length) % entries.length; if (event.key === 'Home') next = 0; if (event.key === 'End') next = entries.length - 1; if (next !== undefined) { event.preventDefault(); select(entries[next].id, true); } });
  root.append(bar, ...entries.map(entry => entry.content)); if (items.length) select(selected); root.select = select; return root;
}
export function splitPane(first, second, { value = 50, min = 10, max = 90 } = {}) {
  const left = box(first), right = box(second), control = element('input', { type: 'range', min, max, value, 'aria-label': 'First pane width' });
  const panes = element('div', { 'data-ui': 'split' }, [left, right]);
  const update = () => { panes.style.gridTemplateColumns = `${control.value}fr ${100 - Number(control.value)}fr`; }; control.addEventListener('input', update); update(); return stack([control, panes]);
}
/** Explicit disposal restores the original parent and position. */
export function portal(node, target = document.body) { const marker = document.createComment('portal'); node.before(marker); target.append(node); return () => { if (marker.parentNode) marker.replaceWith(node); else node.remove(); }; }
