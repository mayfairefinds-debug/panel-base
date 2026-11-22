import { InputInfoSettings } from './core/input-information.js';
import { inputPreferences } from './platform/input-preferences.js';
import { ThemeProvider } from './platform/foundation.js';
import { attachInputInformation } from './components/input-information.js';
import { inputInformationSettings } from './components/input-settings.js';
import { element } from './atoms/ui.js';
import './atoms/field.js';
const preference = inputPreferences(), loaded = preference.load(), settings = new InputInfoSettings(loaded.value), theme = new ThemeProvider(), bindings = [];
const panel = inputInformationSettings(settings); document.querySelector('#input-settings').append(panel);
const preferenceStatus = document.querySelector('#preferences-status');
const off = settings.subscribe(value => { const result = preference.save(value); preferenceStatus.textContent = result.error ? `Preferences not saved: ${result.error.message}` : 'Input preferences saved in this browser.'; });
if (loaded.error) preferenceStatus.textContent = loaded.error.message;
const fields = [
  ['product-name', 'name', 'Product name', 'Product name. Required, up to 120 characters.'],
  ['product-sku', 'sku', 'SKU', 'Use uppercase letters, digits and hyphens.'],
  ['product-price', 'price', 'Price', 'Nonnegative amount, with increments of 0.01. Recognition does not guess currency or numeric intent.'],
  ['product-category', 'category', 'Category', 'Choose a configured option value.'],
  ['product-description', 'description', 'Description', 'Type, speak, write or capture text, then explicitly apply it to this description.'],
  ['product-active', 'active', 'Active', 'Checked state; applying changes the same native checkbox.'],
  ['product-supplier', 'supplier', 'Supplier', 'Read-only reference; editable information is disabled.'],
  ['empty-field', 'optional', 'Optional value', ''],
  ['code-note', 'code-note', 'Code note', 'Plain text only. Spacing is retained; code is never evaluated.'],
];
for (const [id, key, label, help] of fields) bindings.push(attachInputInformation(document.getElementById(id), { key, label, help, settings }));
let atomValue = 42;
bindings.push(attachInputInformation(document.querySelector('#sample-atom'), { key: 'sample-atom', label: 'General value atom', help: 'An explicit source adapter makes this work beyond form fields.', settings, adapter: { type: 'number', read: () => atomValue, createEditor: value => element('input', { type: 'number', value }), readEditor: editor => Number(editor.value), validate: value => { if (!Number.isFinite(value)) throw new Error('Enter a finite number'); }, write: value => { atomValue = value; document.querySelector('#atom-value').textContent = String(value); }, useText: (editor, text) => { if (!text.trim() || !Number.isFinite(Number(text))) throw new Error('Use a numeric value'); editor.value = text.trim(); } } }));
document.querySelector('#product-form').addEventListener('submit', event => { event.preventDefault(); document.querySelector('#form-payload').textContent = JSON.stringify(Object.fromEntries(new FormData(event.currentTarget)), null, 2); });
document.addEventListener('information-apply', event => { const item = element('li', {}, `${event.detail.key}: ${JSON.stringify(event.detail.previous)} → ${JSON.stringify(event.detail.value)}`), list = document.querySelector('#form-events'); list.prepend(item); while (list.children.length > 30) list.lastElementChild.remove(); });
document.querySelector('#forms-theme').onchange = event => theme.update({ theme: event.target.value });
window.addEventListener('pagehide', () => { bindings.forEach(binding => { void binding.dispose(); }); panel.dispose(); off(); theme.dispose(); }, { once: true });
document.documentElement.dataset.formsReady = 'true';
