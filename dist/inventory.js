import { element } from './atoms/ui.js';
import { attachHoverPanel } from './components/hover-panel.js';
import { InformationRecord } from './core/input-information.js';

const items = [
  { name: 'Studio headphones', sku: 'AUD-104', quantity: 12, price: 89, notes: 'Shelf A / Test before dispatch', shape: 'headphones', color: '#b6d9c0' },
  { name: 'Field camera', sku: 'CAM-207', quantity: 4, price: 249, notes: 'Includes strap and battery', shape: 'camera', color: '#cbb9e4' },
  { name: 'Drawing tablet', sku: 'INK-031', quantity: 8, price: 119, notes: 'Pen stored in side pocket', shape: 'tablet', color: '#e2c69b' },
];
// Original geometric sample images. Inventory owners supply their own image URLs/data.
function image(item) {
  const shapes = { headphones: '<path d="M100 110V88a50 50 0 0 1 100 0v22" fill="none" stroke="#222f32" stroke-width="17"/><rect x="83" y="95" width="34" height="62" rx="14"/><rect x="183" y="95" width="34" height="62" rx="14"/>', camera: '<rect x="73" y="65" width="155" height="105" rx="15"/><rect x="91" y="48" width="48" height="28" rx="6"/><circle cx="157" cy="116" r="38" fill="#677c84"/><circle cx="157" cy="116" r="26" fill="#17282e"/><circle cx="148" cy="107" r="8" fill="#bce2db"/>', tablet: '<rect x="57" y="48" width="184" height="132" rx="12"/><rect x="70" y="60" width="158" height="106" rx="4" fill="#617b77"/><path d="m113 135 35-52 38 36" fill="none" stroke="#d2e6d4" stroke-width="3"/><path d="m228 160 32-94" stroke="#263538" stroke-width="9" stroke-linecap="round"/>' };
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220"><rect width="300" height="220" fill="${item.color}"/><g fill="#28383a">${shapes[item.shape]}</g></svg>`)}`;
}
const bindings = [];
for (const item of items) {
  const trigger = element('button', { type: 'button', class: 'item-trigger', 'aria-label': `Inspect ${item.name}` }, element('img', { src: image(item), alt: item.name }));
  const heading = element('h2', {}, item.name), summary = element('p');
  const render = () => { heading.textContent = item.name; summary.textContent = `${item.sku} / ${item.quantity} in stock / $${item.price.toFixed(2)}`; };
  const form = element('form', { class: 'item-form' });
  const fields = [ ['name', 'Name', 'text'], ['sku', 'SKU', 'text'], ['quantity', 'Stock', 'number'], ['price', 'Price', 'number'], ['notes', 'Notes', 'textarea'] ].map(([key, label, type]) => {
    const control = element(type === 'textarea' ? 'textarea' : 'input', { name: key, 'data-atom': type === 'textarea' ? 'textarea' : 'input', 'aria-label': label, ...(type === 'textarea' ? { rows: 3 } : { type, required: true }), ...(type === 'number' ? { min: 0, step: key === 'quantity' ? 1 : '.01' } : {}) });
    control.value = item[key]; form.append(element('label', {}, [label, control]));
    return { key, control, record: new InformationRecord({ key, label, value: item[key] }) };
  });
  const feedback = element('output', { 'aria-live': 'polite' }, 'Edits are drafts until applied.');
  form.append(element('div', { class: 'item-actions' }, [element('button', { type: 'submit' }, 'Apply'), element('button', { type: 'reset' }, 'Reset')]), feedback);
  form.addEventListener('submit', event => {
    event.preventDefault();
    for (const { key, control, record } of fields) {
      const value = control.type === 'number' ? control.valueAsNumber : control.value;
      record.commit(value, { value: item[key], revision: record.snapshot.revision }); item[key] = value;
    }
    render(); feedback.textContent = 'Applied to item. Original values retained in field history.';
    document.querySelector('#status').textContent = `${item.name} updated.`;
  });
  form.addEventListener('reset', event => { event.preventDefault(); for (const { key, control } of fields) control.value = item[key]; feedback.textContent = 'Draft reset to current item.'; });
  document.querySelector('#items').append(element('article', { class: 'item' }, [trigger, element('div', { class: 'item-copy' }, [heading, summary])]));
  bindings.push(attachHoverPanel(trigger, { title: 'Item information', content: form })); render();
}
document.querySelector('#theme').addEventListener('change', event => { document.documentElement.dataset.theme = event.target.value; });
window.addEventListener('pagehide', () => { for (const binding of bindings) binding.dispose(); }, { once: true });

