import { connectorData } from '../../dist/core/connectors.js';
import { MarketplaceError, marketplaceId, marketplaceSelection } from '../../dist/merchant/marketplace-policy.js';

/** Central application orchestration over trusted adapters. Provider handlers retain their grants. */
export function createMarketplaceManager({ adapters, authorize, load }) {
  if (!Array.isArray(adapters) || typeof authorize !== 'function' || typeof load !== 'function') throw new TypeError('Marketplace manager needs adapters, authorization and a scoped loader');
  const registry = new Map();
  for (const adapter of adapters) {
    const id = marketplaceId(adapter.id);
    if (registry.has(id) || typeof adapter.name !== 'string' || !adapter.name || typeof adapter.preview !== 'function' || typeof adapter.invoke !== 'function' || !Array.isArray(adapter.capabilities) || !adapter.capabilities.every(c => typeof c === 'string')) throw new TypeError('Invalid marketplace adapter');
    registry.set(id, Object.freeze({ ...adapter, capabilities: Object.freeze([...new Set(adapter.capabilities)]) }));
  }
  const definitions = () => [...registry.values()].map(({ id, name, capabilities }) => ({ id, name, capabilities: [...capabilities] }));
  async function preview(principal, input, { signal } = {}) {
    input = connectorData(input);
    signal?.throwIfAborted(); await authorize(principal);
    const context = await load(principal, input.item_id, { signal }); signal?.throwIfAborted();
    const { item, connections, settings } = context;
    if (item.workspace_id !== principal.workspaceId || item.id !== input.item_id) throw new MarketplaceError('This product was not found in your workspace.', 404);
    if (item.version !== input.expected_version) throw new MarketplaceError('This product changed. Reopen review before publishing.', 409);
    const selection = marketplaceSelection(item, settings, connections, definitions());
    const unavailable = selection.destinations.filter(d => !d.selected);
    if (selection.explicit && unavailable.length || unavailable.some(d => d.reason === 'unsupported')) throw new MarketplaceError('Selected marketplaces cannot publish: ' + unavailable.map(d => `${d.name} (${d.reason})`).join(', '), 409, 'UNSUPPORTED_DESTINATION');
    const selected = selection.destinations.filter(d => d.selected);
    if (!selected.length) throw new MarketplaceError('No connected, enabled publishing destination is selected.', 409);
    const destinations = [];
    for (const destination of selected) {
      const result = await registry.get(destination.id).preview(principal, { item, input: { item_id: input.item_id, expected_version: input.expected_version } }, { signal });
      signal?.throwIfAborted();
      destinations.push({ ...destination, plan: result.plan, channels: result.channels || [] });
    }
    await authorize(principal); signal?.throwIfAborted();
    const plan = connectorData({ version: 1, itemId: item.id, itemVersion: item.version, classification: selection.classification, policy: selection.policy, destinations });
    return { plan, channels: destinations.flatMap(d => d.channels.length ? d.channels : [{ name: d.name }]), destinations: selection.destinations };
  }
  async function invoke(principal, id, operation, input, options = {}) {
    await authorize(principal); options.signal?.throwIfAborted();
    const adapter = registry.get(id);
    if (!adapter?.capabilities.includes(operation)) return { ok: false, code: 'UNSUPPORTED', connectorId: id, operation };
    return adapter.invoke(principal, operation, connectorData(input), options);
  }
  async function publish(principal, input, options = {}) {
    input = connectorData(input);
    const checked = await preview(principal, input, options);
    if (JSON.stringify(checked.plan) !== input.expected_plan) throw new MarketplaceError('Publishing destinations, rules or connections changed. Check this product again.', 409);
    // Multi-provider publication needs the durable coordinator. Do not partially dispatch an unjournaled fan-out.
    if (checked.plan.destinations.length !== 1) throw new MarketplaceError('Multi-marketplace publication requires the durable synchronization worker.', 503, 'WORKER_REQUIRED');
    const destination = checked.plan.destinations[0];
    const result = await invoke(principal, destination.id, 'createListing', { item_id: input.item_id, expected_version: input.expected_version, expected_plan: JSON.stringify(destination.plan) }, options);
    if (result.ok === false || result.status !== 'published') throw new MarketplaceError('Publication was not confirmed. Refresh this item before retrying.', 502, 'UNCONFIRMED');
    await authorize(principal);
    return { status: 'published', destinations: [{ id: destination.id, name: destination.name, status: 'published' }], skippedDestinations: checked.destinations.filter(d => !d.selected), provider: result };
  }
  return Object.freeze({ definitions, preview, publish, invoke });
}
