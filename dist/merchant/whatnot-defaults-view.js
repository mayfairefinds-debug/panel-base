import { element } from '../atoms/ui.js';
import { button, field, input } from '../atoms/inputs.js';
import { banner } from '../atoms/overlays.js';
import { whatnotDefaults, whatnotSetupInstructions } from './whatnot-defaults.js';

export function createWhatnotDefaultsView({ client }) {
  let scope, controller, generation = 0, busy = false, baseline;
  const body = element('div'), status = element('div', { 'aria-live': 'polite' });
  const load = button('Load Whatnot defaults', { disabled: true, onClick: refresh });
  const root = element('details', { 'data-whatnot-defaults': '' }, [
    element('summary', {}, 'Whatnot listing defaults'),
    element('p', {}, 'Listing setup preset: keep Buy It Now prices, enable 75% off for 30 seconds, allow full-price purchases, limit 1 per buyer, and leave Reserve for Live off. Flash sales start only when you start them in Whatnot.'),
    element('p', {}, 'Save this preset for your account and workspace, then use the checklist when editing Whatnot listings. Automatic application to Whatnot listings is not connected yet.'), load, status, body,
  ]);
  function disable(value) { busy = value; load.disabled = value || !scope; body.querySelectorAll('input,button').forEach(node => node.disabled = value); }
  async function refresh() {
    if (!scope || busy) return;
    const current = ++generation; controller?.abort(); controller = new AbortController();
    disable(true); status.replaceChildren(element('p', {}, 'Loading Whatnot defaults…'));
    try {
      const data = await client.call('/preferences', { ...scope, signal: controller.signal });
      if (current !== generation) return;
      const settings = whatnotDefaults(data.preferences?.whatnot);
      baseline = JSON.stringify(settings);
      const controls = {}, form = element('form', { 'aria-label': 'Whatnot listing defaults' });
      for (const [key, label, type, min, max] of [
        ['enabled', 'Enable flash-sale configuration', 'checkbox'],
        ['discountPercent', 'Flash-sale discount (%)', 'number', 1, 99],
        ['durationSeconds', 'Flash-sale duration (seconds)', 'number', 1, 86400],
        ['availableAtFullPrice', 'Allow full-price purchases outside flash sales', 'checkbox'],
        ['purchaseLimit', 'Purchase limit per buyer', 'number', 1, 1000000],
        ['reserveForLive', 'Reserve for Live', 'checkbox'],
      ]) {
        controls[key] = input({ type, 'aria-label': label, ...(type === 'checkbox' ? { checked: settings[key] } : { value: settings[key], min, max, step: 1, required: true }) });
        form.append(field(label, controls[key]));
      }
      const read = () => whatnotDefaults(Object.fromEntries(Object.entries(controls).map(([key, node]) => [key, node.type === 'checkbox' ? node.checked : Number(node.value)])));
      const instructions = input({ type: 'textarea', readOnly: true, rows: 9, 'aria-label': 'Whatnot setup checklist', value: whatnotSetupInstructions(settings) });
      form.addEventListener('input', () => { try { instructions.value = whatnotSetupInstructions(read()); status.replaceChildren(element('p', {}, 'Changes pending Apply.')); } catch { status.replaceChildren(element('p', {}, 'Enter valid listing defaults.')); } });
      form.append(element('p', {}, 'Each item keeps its existing Buy It Now price. Saving these defaults never starts a sale.'), button('Apply Whatnot defaults', { type: 'submit', variant: 'primary' }), field('Setup checklist — select to copy', instructions));
      form.addEventListener('submit', event => { event.preventDefault(); if (form.reportValidity()) save(read()); });
      body.replaceChildren(form); status.replaceChildren();
    } catch (error) { if (current === generation) status.replaceChildren(banner(error.message, { tone: 'danger' })); }
    finally { if (current === generation) disable(false); }
  }
  async function save(settings) {
    if (!scope || busy) return;
    const current = generation, actor = { ...scope }, signal = controller.signal;
    disable(true); status.replaceChildren(element('p', {}, 'Saving Whatnot defaults…'));
    try {
      const fresh = await client.call('/preferences', { ...actor, signal });
      if (current !== generation) return;
      if (JSON.stringify(whatnotDefaults(fresh.preferences?.whatnot)) !== baseline) throw Error('Whatnot defaults changed. Load the latest defaults before applying; your draft is kept.');
      const saved = await client.call('/preferences', { ...actor, signal, method: 'PUT', body: { ...fresh.preferences, whatnot: settings } });
      if (current !== generation) return;
      if (!saved.preferences?.whatnot || JSON.stringify(whatnotDefaults(saved.preferences.whatnot)) !== JSON.stringify(settings)) throw Error('Whatnot defaults were not confirmed. Your draft is kept.');
      baseline = JSON.stringify(settings);
      status.replaceChildren(element('p', { role: 'status' }, 'Whatnot defaults saved. Existing Whatnot listings have not been changed. No flash sales started.'));
    } catch (error) { if (current === generation) status.replaceChildren(banner(error.message, { tone: 'danger' })); }
    finally { if (current === generation) disable(false); }
  }
  root.disconnect = () => { generation++; controller?.abort(); scope = null; baseline = null; busy = false; body.replaceChildren(); status.replaceChildren(); root.open = false; load.disabled = true; };
  root.connect = value => { root.disconnect(); scope = { ...value }; load.disabled = false; };
  root.dispose = root.disconnect;
  return root;
}
