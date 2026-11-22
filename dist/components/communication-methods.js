import { COMMUNICATION_TYPES, communicationMethod, communicationLink } from '../core/personal.js';
import { element } from '../atoms/ui.js';
import { button, input, field, select } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';

/** Editable session shortcuts. No inbox, messaging transport, credentials or storage. */
export function createCommunicationMethods({ types = COMMUNICATION_TYPES, normalize = communicationMethod, link = communicationLink } = {}) {
  if (!Array.isArray(types) || !types.length || types.length > 32 || typeof normalize !== 'function' || typeof link !== 'function') throw new TypeError('Supply method types and normalization/link adapters');
  const catalog = Object.freeze(types.map(type => {
    if (!type || typeof type.id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(type.id) || ['label', 'hint', 'placeholder'].some(key => typeof type[key] !== 'string' || type[key].length > 500)) throw new TypeError('Invalid communication type');
    return Object.freeze({ id: type.id, label: type.label, hint: type.hint, placeholder: type.placeholder });
  }));
  if (new Set(catalog.map(type => type.id)).size !== catalog.length) throw new TypeError('Duplicate communication type');
  const handoff = method => {
    const url = new URL(link(method));
    if (!['https:', 'mailto:', 'tel:'].includes(url.protocol) || url.username || url.password) throw new TypeError('Unsupported communication handoff');
    return url.href;
  };
  let methods = Object.freeze([]), disposed = false;
  const history = [], abort = new AbortController();
  const list = element('ul', { 'data-communication-list': '' });
  const status = element('p', { role: 'status', 'data-communication-status': '' });
  const kind = select(catalog.map(type => ({ value: type.id, label: type.label })), { value: catalog[0].id, label: 'Communication type', 'data-atom': 'select' });
  const label = input({ required: true, maxlength: 80, 'data-atom': 'input', 'aria-label': 'Method label', placeholder: 'Work email, friends, support…' });
  const address = input({ required: true, maxlength: 2048, 'data-atom': 'input', 'aria-label': 'Method address', autocomplete: 'off' });
  const hint = element('p', { id: `method-hint-${crypto.randomUUID()}` }); address.setAttribute('aria-describedby', hint.id);
  const form = element('form', {}, stack([field('Method type', kind), field('Label', label), field('Address or number', address), hint, button('Add method', { type: 'submit', 'data-atom': 'button' })]));
  const root = stack([element('p', {}, 'Add ways to reach people or open your communication apps. Shortcuts open externally; no account is connected and nothing is sent here.'), list, form, status]);
  root.dataset.communicationMethods = '';
  function updated(next) {
    history.push(Object.freeze({ before: methods, after: next })); methods = next; render();
    root.dispatchEvent(new CustomEvent('communication-change', { bubbles: true, detail: { methods } }));
  }
  function render() {
    if (!methods.length) { list.replaceChildren(element('li', {}, 'No communication methods added.')); return; }
    list.replaceChildren(...methods.map(method => {
      const href = handoff(method), external = href.startsWith('https:');
      return element('li', {}, [element('div', {}, [element('strong', {}, method.label), element('small', {}, `${catalog.find(type => type.id === method.kind).label} · shortcut`), element('span', {}, method.address)]), element('div', {}, [
        element('a', { href, target: external ? '_blank' : undefined, rel: external ? 'noopener noreferrer' : undefined, 'data-atom': 'button', 'aria-label': `Open ${method.label} externally` }, 'Open ↗'),
        button('Remove', { 'data-atom': 'button', 'aria-label': `Remove ${method.label}`, onClick: () => { if (disposed) return; updated(Object.freeze(methods.filter(item => item.id !== method.id))); status.textContent = 'Method removed from this session.'; } }),
      ])]);
    }));
  }
  function updateKind() {
    const type = catalog.find(type => type.id === kind.value);
    address.placeholder = type.placeholder; hint.textContent = type.hint;
    address.type = type.id === 'email' ? 'email' : ['phone', 'whatsapp'].includes(type.id) ? 'tel' : 'url';
    address.setCustomValidity(''); status.textContent = '';
  }
  kind.addEventListener('change', updateKind, { signal: abort.signal });
  address.addEventListener('input', () => address.setCustomValidity(''), { signal: abort.signal });
  form.addEventListener('submit', event => {
    event.preventDefault(); if (disposed) return;
    try {
      if (methods.length >= 32) throw new Error('Use up to 32 communication methods in this session.');
      const normalized = normalize({ id: crypto.randomUUID(), kind: kind.value, label: label.value, address: address.value });
      if (!normalized || normalized.kind !== kind.value || ['id', 'label', 'address'].some(key => typeof normalized[key] !== 'string' || normalized[key].length > 2048)) throw new TypeError('Invalid normalized method');
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(normalized.id) || !normalized.label.trim() || normalized.label.length > 80 || methods.some(method => method.id === normalized.id)) throw new TypeError('Method identity or label is invalid');
      const method = Object.freeze({ id: normalized.id, kind: normalized.kind, label: normalized.label, address: normalized.address });
      handoff(method);
      updated(Object.freeze([...methods, method])); label.value = ''; address.value = '';
      status.textContent = 'Shortcut added for this session. No service account was connected.'; label.focus();
    } catch (error) { status.textContent = error.message; }
  }, { signal: abort.signal });
  Object.defineProperties(root, { value: { get: () => methods }, history: { get: () => Object.freeze([...history]) } });
  root.dispose = () => { disposed = true; abort.abort(); };
  updateKind(); render(); return root;
}
