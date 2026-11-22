import { element } from './ui.js';
import { button } from './inputs.js';
export function popover(trigger, content, { label = 'More information', tooltip = false } = {}) {
  const controller = new AbortController(), id = `popover-${crypto.randomUUID()}`;
  const node = element('div', { id, popover: tooltip ? 'manual' : 'auto', role: tooltip ? 'tooltip' : undefined, 'aria-label': tooltip ? undefined : label }, content);
  const association = tooltip ? 'aria-describedby' : 'aria-controls', previousExpanded = trigger.getAttribute('aria-expanded');
  trigger.setAttribute(association, [trigger.getAttribute(association), id].filter(Boolean).join(' '));
  function show() { if (!node.isConnected) document.body.append(node); node.showPopover(); const r = trigger.getBoundingClientRect(), p = node.getBoundingClientRect(); node.style.margin = '0'; node.style.inset = 'auto'; node.style.left = `${Math.max(8, Math.min(innerWidth - p.width - 8, r.left))}px`; node.style.top = `${Math.max(8, r.bottom + 6 + p.height > innerHeight ? r.top - p.height - 6 : r.bottom + 6)}px`; }
  function hide() { if (node.isConnected && node.matches(':popover-open')) node.hidePopover(); }
  const listen = (target, type, fn, options = {}) => target.addEventListener(type, fn, { ...options, signal: controller.signal });
  if (tooltip) { listen(trigger, 'pointerenter', show); listen(trigger, 'focus', show); listen(trigger, 'pointerleave', hide); listen(trigger, 'blur', hide); listen(document, 'keydown', event => { if (event.key === 'Escape') hide(); }); }
  else { trigger.setAttribute('aria-expanded', 'false'); listen(trigger, 'click', () => node.matches(':popover-open') ? hide() : show()); listen(node, 'toggle', event => trigger.setAttribute('aria-expanded', String(event.newState === 'open'))); }
  listen(window, 'resize', hide);
  // A scroll can be queued before show() (e.g. native focus restoration).
  // Repositioning is preferable to dismissing a newly opened surface.
  listen(document, 'scroll', () => { if (node.matches(':popover-open')) show(); }, { capture: true });
  return { node, show, hide, dispose() { controller.abort(); node.remove(); const remaining = (trigger.getAttribute(association) || '').split(/\s+/).filter(value => value && value !== id); remaining.length ? trigger.setAttribute(association, remaining.join(' ')) : trigger.removeAttribute(association); if (!tooltip) previousExpanded === null ? trigger.removeAttribute('aria-expanded') : trigger.setAttribute('aria-expanded', previousExpanded); } };
}
export const tooltip = (trigger, value) => popover(trigger, String(value), { tooltip: true });
/** Native disclosure action lists; Tab navigation and nested groups. */
export function menu(items) { return element('div', { 'data-ui': 'menu' }, items.map(item => item.items ? element('details', {}, [element('summary', {}, item.label), menu(item.items)]) : button(item.label, { disabled: item.disabled, onClick: item.action }))); }
export function dropdown(trigger, items) {
  const wrap = entries => entries.map(item => item.items ? { ...item, items: wrap(item.items) } : { ...item, action: () => { item.action?.(); overlay.hide(); trigger.focus({ preventScroll: true }); } });
  const overlay = popover(trigger, menu(wrap(items)), { label: 'Actions' }); return overlay;
}
export function contextMenu(target, items) {
  const trigger = button('Actions', { 'aria-label': 'Context actions' }), overlay = dropdown(trigger, items), controller = new AbortController();
  const open = event => { event.preventDefault(); overlay.show(); const r = target.getBoundingClientRect(); overlay.node.style.left = `${Math.max(8, Math.min(innerWidth - overlay.node.offsetWidth - 8, event.clientX || r.left))}px`; overlay.node.style.top = `${Math.max(8, Math.min(innerHeight - overlay.node.offsetHeight - 8, event.clientY || r.bottom))}px`; overlay.node.querySelector('button,summary')?.focus(); };
  target.addEventListener('contextmenu', open, { signal: controller.signal }); target.addEventListener('keydown', event => { if (event.key === 'ContextMenu' || event.shiftKey && event.key === 'F10') open(event); }, { signal: controller.signal });
  return { trigger, ...overlay, dispose() { controller.abort(); overlay.dispose(); } };
}
export function modal({ title, content, footer, drawer = false, onClose = () => {} } = {}) {
  const headingId = `dialog-${crypto.randomUUID()}`, node = element('dialog', { 'aria-labelledby': headingId, 'data-ui': drawer ? 'drawer' : 'modal' });
  node.append(element('header', { style: { display: 'flex', justifyContent: 'space-between', gap: '20px' } }, [element('strong', { id: headingId }, title), button('×', { 'aria-label': 'Close dialog', onClick: () => node.close('cancel') })]), element('div', { style: { padding: '12px 0' } }, content));
  if (footer) node.append(element('footer', {}, footer)); node.addEventListener('close', () => onClose(node.returnValue));
  return { node, show() { if (!node.isConnected) document.body.append(node); if (!node.open) node.showModal(); }, close(value = 'cancel') { node.close(value); }, dispose() { if (node.open) node.close('cancel'); node.remove(); } };
}
export const drawer = options => modal({ ...options, drawer: true });
export function confirm({ title = 'Confirm', message, confirmLabel = 'Confirm' } = {}) { return new Promise(resolve => { const dialog = modal({ title, content: message, footer: [button('Cancel', { onClick: () => dialog.close('cancel') }), button(confirmLabel, { variant: 'primary', onClick: () => dialog.close('confirm') })], onClose: result => { dialog.dispose(); resolve(result === 'confirm'); } }); dialog.show(); }); }
export function toast(message, { duration = 5000, action, host = document.body } = {}) {
  let region = host.querySelector(':scope > [data-ui=toast-host]'); if (!region) { region = element('div', { 'data-ui': 'toast-host', role: 'status', 'aria-live': 'polite' }); host.append(region); }
  const node = element('div', { 'data-ui': 'toast' }, [message, action ? button(action.label, { onClick: () => { action.run(); dispose(); } }) : null, button('×', { 'aria-label': 'Dismiss notification', onClick: () => dispose() })]);
  let timer; const dispose = () => { clearTimeout(timer); node.remove(); if (!region.childElementCount) region.remove(); };
  region.append(node); if (duration > 0) timer = setTimeout(dispose, duration); node.addEventListener('focusin', () => clearTimeout(timer)); node.addEventListener('pointerenter', () => clearTimeout(timer)); return dispose;
}
export const banner = (message, { tone = 'info' } = {}) => element('div', { 'data-ui': 'banner', 'data-tone': tone, role: tone === 'danger' ? 'alert' : 'status' }, message);
export const spinner = (label = 'Loading') => element('span', { 'data-ui': 'spinner', role: 'status', 'aria-label': label });
export const skeleton = ({ width = '100%', height = '14px' } = {}) => element('div', { 'data-ui': 'skeleton', 'aria-hidden': 'true', style: { width, height } });
export const emptyState = ({ title = 'Nothing here yet', description = '', action, art } = {}) => element('div', { 'data-ui': 'empty', role: 'status' }, [art, element('strong', {}, title), element('p', {}, description), action]);
