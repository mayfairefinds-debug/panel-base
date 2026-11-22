import { element, link } from './ui.js';
import { button, input, select } from './inputs.js';
import { modal } from './overlays.js';
export const breadcrumb = items => element('nav', { 'data-ui': 'breadcrumb', 'aria-label': 'Breadcrumb' }, items.flatMap((item, index) => [index ? element('span', { 'aria-hidden': 'true' }, '/') : null, index === items.length - 1 ? element('span', { 'aria-current': 'page' }, item.label) : link(item.label, item.href)]));
export function pagination({ page = 1, pages = 1, onChange = () => {} } = {}) {
  pages = Math.max(1, Math.floor(pages)); page = Math.min(pages, Math.max(1, page));
  const previous = button('Previous', { 'aria-label': 'Previous page', onClick: () => update(page - 1) }), next = button('Next', { 'aria-label': 'Next page', onClick: () => update(page + 1) }), output = element('output');
  function update(value, notify = true) { page = Math.max(1, Math.min(pages, value)); output.value = `${page} / ${pages}`; previous.disabled = page <= 1; next.disabled = page >= pages; if (notify) onChange(page); } update(page, false);
  return element('nav', { 'aria-label': 'Pagination', style: { display: 'flex', gap: '6px', alignItems: 'center' } }, [previous, output, next]);
}
export const sidebarItem = ({ label, href, current = false, icon }) => link([icon, label], href, { 'data-ui': 'sidebar-item', 'aria-current': current ? 'page' : undefined });
export const workspaceSwitcher = (workspaces, { value, onChange = () => {} } = {}) => select(workspaces, { value, label: 'Workspace', onChange: event => onChange(event.target.value) });
export function commandPalette(commands, { title = 'Commands' } = {}) {
  const search = input({ type: 'search', 'aria-label': 'Find command', placeholder: 'Find a command…' }), results = element('div', { 'data-ui': 'menu' }), dialog = modal({ title, content: [search, results] });
  const render = () => { const matches = commands.filter(command => command.label.toLowerCase().includes(search.value.toLowerCase())); results.replaceChildren(...matches.map(command => button(command.label, { disabled: command.disabled, onClick: () => { dialog.close('selected'); command.action(); } }))); if (!matches.length) results.append(element('p', { role: 'status' }, 'No matching commands')); };
  search.addEventListener('input', render); search.addEventListener('keydown', event => { if (event.key === 'ArrowDown') { event.preventDefault(); results.querySelector('button:not(:disabled)')?.focus(); } if (event.key === 'Enter') { event.preventDefault(); results.querySelector('button:not(:disabled)')?.click(); } });
  results.addEventListener('keydown', event => { const buttons = [...results.querySelectorAll('button:not(:disabled)')], index = buttons.indexOf(document.activeElement); if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus(); } });
  return { ...dialog, show() { search.value = ''; render(); dialog.show(); search.focus(); } };
}
