import { element } from '../atoms/ui.js';
import { button, select, field } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { banner, emptyState, spinner } from '../atoms/overlays.js';
import { table } from '../display/collections.js';
import { keyValue } from '../display/values.js';

function price(amount, currency) {
  if (amount === null) return '—';
  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits;
  const raw = String(amount).padStart(digits + 1, '0');
  const decimal = digits ? `${raw.slice(0, -digits)}.${raw.slice(-digits)}` : raw;
  return formatter.format(decimal);
}

/** Page composition using Base's table, native controls and state atoms. */
export function createInventoryView({ source, photoView, onInspect = () => {} }) {
  let selectedId, tableState = {};
  const refresh = button('Refresh', { onClick: () => source.refresh() });
  const more = button('Load more items', { onClick: () => source.more() });
  const count = element('output', { 'aria-live': 'polite' });
  const host = element('div', { 'data-merchant': 'inventory-content' });
  const root = stack([stack([refresh, count], { direction: 'row' }), host, more]);
  root.update = state => {
    if (state.phase !== 'ready' || !state.items.length) onInspect(null);
    refresh.disabled = state.phase === 'disconnected' || state.phase === 'loading';
    more.hidden = state.phase !== 'ready' || state.nextOffset === null;
    count.textContent = state.phase === 'ready' ? `${state.items.length} items loaded${state.nextOffset !== null ? ' · more available' : ''}` : '';
    root.setAttribute('aria-busy', String(state.phase === 'loading'));
    if (state.phase === 'disconnected') {
      selectedId = null;
      tableState = {};
      host.replaceChildren(emptyState({ title: 'Choose your workspace', description: 'Sign in, then select a workspace to load its inventory.' }));
    } else if (state.phase === 'loading') {
      host.replaceChildren(spinner('Loading inventory'));
    } else if (state.phase === 'error') {
      host.replaceChildren(banner('Inventory could not be loaded. Refresh to try again, or sign in again if your session has expired.', { tone: 'danger' }));
    } else if (!state.items.length) {
      host.replaceChildren(emptyState({ title: 'No inventory in this workspace', description: 'No items are available to this account in the selected workspace.' }));
    } else {
      const rows = state.items.map(item => ({
        title: item.title ?? 'Untitled item', sku: item.sku, status: item.status, quantity: item.quantity,
        currency: item.currencyCode, archived: item.archivedAt ? 'Yes' : 'No',
      }));
      const fields = [
        { key: 'title', label: 'Item', type: 'text' }, { key: 'sku', label: 'SKU', type: 'text' },
        { key: 'status', label: 'Status', type: 'text' }, { key: 'quantity', label: 'Quantity', type: 'number' },
        { key: 'currency', label: 'Currency', type: 'text' },
        { key: 'archived', label: 'Archived', type: 'text' },
      ];
      const details = element('section', { 'aria-label': 'Item details' });
      selectedId = state.items.some(item => item.id === selectedId) ? selectedId : state.items[0].id;
      const picker = select(state.items.map(item => ({ value: item.id, label: item.title ?? item.sku ?? item.id })), {
        value: selectedId, label: 'Inspect item', onChange: () => { selectedId = picker.value; showDetails(); },
      });
      function showDetails() {
        const item = state.items.find(item => item.id === selectedId);
        details.replaceChildren(keyValue('Approved price', price(item.approvedPriceMinor, item.currencyCode)),
          keyValue('Suggested price', price(item.suggestedPriceMinor, item.currencyCode)),
          keyValue('Intake cost', price(item.intakeCostMinor, item.currencyCode)),
          keyValue('Updated', item.updatedAt), keyValue('Version', item.version));
        onInspect(item.id);
      }
      showDetails();
      host.replaceChildren(table({ title: 'Inventory · loaded records only', rows, fields }, { pageSize: 15, state: tableState, onChange: value => { tableState = value; } }), field('Inspect item', picker), details, ...(photoView ? [photoView] : []));
    }
  };
  root.update(source.state);
  return root;
}
