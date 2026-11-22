import { element } from '../atoms/ui.js';
import { button, field, input } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { banner } from '../atoms/overlays.js';
import { marketplaceSettings, productClassifications } from './marketplace-policy.js';

/** Personal rules over workspace defaults, saved through the existing preference service. */
export function createMarketplaceRulesView({ client }) {
  let scope, controller, generation = 0, busy = false, draft, baseline;
  const status = element('div', { 'aria-live': 'polite' }), body = element('div');
  const load = button('Load publishing rules', { disabled: true, onClick: refresh });
  const root = element('details', {}, [element('summary', {}, 'Marketplace publishing rules'), element('p', {}, 'Rules apply after approval. Only supported, connected and enabled destinations can publish. Handmade defaults to Shopify + Etsy; Etsy setup is still required.'), load, status, body]);
  function disabled(value) { busy = value; load.disabled = value || !scope; body.querySelectorAll('input,button').forEach(node => node.disabled = value); }
  async function refresh() {
    if (!scope || busy) return;
    const current = ++generation; controller?.abort(); controller = new AbortController();
    disabled(true); status.replaceChildren(element('p', {}, 'Loading publishing rules…'));
    try {
      const data = await client.call('/marketplaces', { ...scope, signal: controller.signal });
      if (generation !== current) return;
      draft = marketplaceSettings(data.settings); baseline = JSON.stringify(draft);
      const form = element('form', { 'aria-label': 'Marketplace publishing rules' });
      for (const [id, label] of Object.entries(productClassifications)) {
        const node = input({ value: draft.rules[id].join(', '), 'aria-label': `${label} destinations`, maxLength: 2200 });
        node.addEventListener('input', () => { draft.rules[id] = node.value.split(',').map(s => s.trim()).filter(Boolean); });
        form.append(field(`${label} destinations`, node));
      }
      form.append(element('p', { className: 'merchant-muted' }, 'Use connector IDs separated by commas, for example shopify, etsy. An empty rule selects no destinations. New rules do not publish old items automatically.'));
      for (const connector of data.connectors) {
        if (connector.capabilities.includes('createListing')) {
          const enabled = input({ type: 'checkbox', checked: draft.enabled[connector.id] !== false, 'aria-label': `Allow ${connector.name} publishing` });
          enabled.addEventListener('change', () => { draft.enabled[connector.id] = enabled.checked; });
          form.append(field(`Allow ${connector.name} publishing`, enabled));
        }
        form.append(element('p', {}, `${connector.name}: ${connector.connection?.status || 'not connected'} · Manager operations: ${connector.capabilities.join(', ') || 'none'}`));
      }
      form.append(button('Apply publishing rules', { type: 'submit', variant: 'primary' }));
      form.addEventListener('submit', event => { event.preventDefault(); if (form.reportValidity()) save(); });
      body.replaceChildren(form); status.replaceChildren();
    } catch (error) { if (generation === current) status.replaceChildren(banner(error.message, { tone: 'danger' })); }
    finally { if (generation === current) disabled(false); }
  }
  async function save() {
    if (!scope || busy || !draft) return;
    let checked; try { checked = marketplaceSettings(draft); } catch (error) { status.replaceChildren(banner(error.message, { tone: 'danger' })); return; }
    const current = generation, actor = { ...scope }, signal = controller.signal;
    disabled(true); status.replaceChildren(element('p', {}, 'Saving publishing rules…'));
    try {
      const [fresh, policies] = await Promise.all([client.call('/preferences', { ...actor, signal }), client.call('/marketplaces', { ...actor, signal })]);
      if (current !== generation) return;
      if (JSON.stringify(marketplaceSettings(policies.settings)) !== baseline) throw new Error('Publishing rules changed. Keep your draft or load the latest rules before applying.');
      const result = await client.call('/preferences', { ...actor, signal, method: 'PUT', body: { ...fresh.preferences, marketplaces: checked } });
      if (current !== generation) return;
      if (JSON.stringify(marketplaceSettings(result.preferences?.marketplaces)) !== JSON.stringify(checked)) throw new Error('Publishing rules were not confirmed. Your draft is kept.');
      baseline = JSON.stringify(checked); status.replaceChildren(element('p', { role: 'status' }, 'Publishing rules saved. They apply to your next approval.'));
    } catch (error) { if (current === generation) status.replaceChildren(banner(error.message, { tone: 'danger' })); }
    finally { if (current === generation) disabled(false); }
  }
  root.disconnect = () => { generation++; controller?.abort(); scope = null; draft = null; baseline = null; busy = false; body.replaceChildren(); status.replaceChildren(); root.open = false; load.disabled = true; };
  root.connect = value => { root.disconnect(); scope = { ...value }; load.disabled = false; };
  root.dispose = root.disconnect;
  return root;
}
