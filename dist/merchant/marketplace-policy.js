/** Merchant domain policy. No provider requests, persistence, credentials or DOM. */
export class MarketplaceError extends Error {
  constructor(message, status = 400, code = 'INVALID_MARKETPLACE_PLAN') { super(message); this.status = status; this.code = code; }
}
export const productClassifications = Object.freeze({ other: 'Other / not specified', handmade: 'Handmade', vintage: 'Vintage', resale: 'Resale' });
const defaults = Object.freeze({ handmade: ['shopify', 'etsy'], vintage: ['shopify'], resale: ['shopify'], other: ['shopify'] });
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export function marketplaceId(value) {
  if (typeof value !== 'string' || !/^[a-z][a-z0-9_-]{0,63}$/.test(value) || ['constructor', 'prototype', '__proto__'].includes(value)) throw new MarketplaceError('Invalid marketplace identifier.');
  return value;
}
export function classification(value) {
  if (!Object.hasOwn(productClassifications, value)) throw new MarketplaceError('Choose Handmade, Vintage, Resale or Other.');
  return value;
}
export function productClassification(item) {
  const observations = item.inspection_results || {};
  if (observations.product_classification !== undefined) return classification(observations.product_classification);
  // Explicit historical source declarations only; titles/photos/antique-store origins are not evidence.
  const origin = observations.pricing_details?.origin;
  return origin === 'seller_made' ? 'handmade' : origin === 'resale' ? 'resale' : 'other';
}
function destinations(value) {
  if (!Array.isArray(value) || value.length > 32) throw new MarketplaceError('Choose up to 32 marketplace destinations.');
  return [...new Set(value.map(marketplaceId))];
}
export function marketplaceSettings(value = {}) {
  if (!record(value) || value.rules !== undefined && !record(value.rules) || value.enabled !== undefined && !record(value.enabled)) throw new MarketplaceError('Invalid marketplace settings.');
  if (Object.keys(value.rules || {}).some(key => !Object.hasOwn(productClassifications, key))) throw new MarketplaceError('Unknown product classification in publishing rules.');
  const rules = Object.fromEntries(Object.keys(productClassifications).map(key => [key, destinations(value.rules?.[key] ?? defaults[key])]));
  const enabled = Object.fromEntries(Object.entries(value.enabled || {}).map(([id, on]) => {
    marketplaceId(id); if (typeof on !== 'boolean') throw new MarketplaceError('Marketplace enablement must be true or false.'); return [id, on];
  }));
  return { rules, enabled };
}
export function marketplaceProductPlan(value) {
  if (!record(value)) throw new MarketplaceError('Invalid product marketplace choices.');
  if (Object.keys(value).some(key => key !== 'destinations')) throw new MarketplaceError('Unknown product marketplace choice.');
  if (value.destinations === undefined) return {};
  return { destinations: destinations(value.destinations) };
}
export function marketplaceSelection(item, settings, connections, adapters) {
  const policy = marketplaceSettings(settings), kind = productClassification(item);
  const override = marketplaceProductPlan(item.inspection_results?.marketplace_plan || {});
  // Historical sales_plan choices remain Shopify channel choices, not implicit exclusions of new providers.
  const requested = override.destinations ?? policy.rules[kind];
  const explicit = override.destinations !== undefined;
  return { classification: kind, explicit, policy, destinations: requested.map(id => {
    const connection = connections.find(c => c.provider === id && c.status === 'connected');
    const adapter = adapters.find(a => a.id === id);
    const reason = !connection ? 'not_connected' : policy.enabled[id] === false ? 'disabled' : !adapter?.capabilities.includes('createListing') ? 'unsupported' : null;
    return { id, name: adapter?.name || id, selected: reason === null, reason, ...(connection ? { connectionId: connection.id, connectionVersion: connection.version } : {}) };
  }) };
}
