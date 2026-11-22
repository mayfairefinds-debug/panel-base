export function publishingPreferences(value = {}) {
  const channels = {};
  for (const [id, choice] of Object.entries(value?.channels || {})) {
    if (/^gid:\/\/shopify\/Publication\/\d+$/.test(id) && choice && typeof choice === 'object')
      channels[id] = { autoPost: choice.autoPost !== false, acknowledged: choice.acknowledged === true };
  }
  return { channels };
}
export function selectedChannels(catalog, preferences = {}) {
  const policy = publishingPreferences(preferences);
  return catalog.filter(c => c.connected && c.publicationId && policy.channels[c.publicationId]?.autoPost !== false);
}
export function approvalPlan(item, catalog, preferences = {}) {
  const raw = item.inspection_results?.sales_plan;
  const saved = typeof raw === 'string' ? JSON.parse(raw) : raw || {};
  return { ...saved, destinations: saved.destinationsExplicit === true ? saved.destinations : selectedChannels(catalog, preferences).map(c => c.key),
    whatnotAuctionPriceMinor: saved.whatnotAuctionPriceMinor ?? null,
    whatnotBinPriceMinor: item.approved_price_minor ?? saved.whatnotBinPriceMinor ?? null };
}
