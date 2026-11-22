export class SalesPlanError extends Error { constructor(message) { super(message); this.status = 400; } }
export const destinationNames = { online_store: 'Shopify Online Store', whatnot: 'Whatnot' };
export function normalizeSalesPlan(value = {}) {
  const destinations = value.destinations === undefined ? ['online_store'] : value.destinations;
  if (!Array.isArray(destinations) || destinations.length < 1 || destinations.length > 100 || destinations.some(key => !Object.hasOwn(destinationNames, key) && !/^publication:\d+$/.test(key))) throw new SalesPlanError('Choose Shopify Online Store, Whatnot, or both.');
  const price = (value, name) => {
    if (value === undefined || value === null) return null;
    if (!Number.isSafeInteger(value) || value <= 0 || value > 9999999999) throw new SalesPlanError(`Enter a valid ${name} greater than zero.`);
    return value;
  };
  return { destinations: [...new Set(destinations)], ...(value.destinationsExplicit === true ? {destinationsExplicit:true} : {}),
    whatnotAuctionPriceMinor: price(value.whatnotAuctionPriceMinor, 'auction start price'),
    whatnotBinPriceMinor: price(value.whatnotBinPriceMinor, 'Whatnot Buy It Now price') };
}
export function readSalesPlan(item) {
  const raw = item.inspection_results?.sales_plan;
  if (!raw) return normalizeSalesPlan();
  try { return normalizeSalesPlan(typeof raw === 'string' ? JSON.parse(raw) : raw); }
  catch (error) { if (error instanceof SalesPlanError) throw error; throw new SalesPlanError('The saved publishing choices are invalid. Reopen Review and save the destinations again.'); }
}
export function catalogFromPublications(publications) {
  const seen = new Set();
  return publications.map(p => {
    const channels = p.channels?.nodes || [];
    let key = `publication:${p.id.split('/').at(-1)}`;
    if (channels.some(c => c.handle === 'online_store' || c.name === 'Online Store')) key = 'online_store';
    else if (channels.some(c => c.handle === 'whatnot-sales-channel' || c.name?.toLowerCase() === 'whatnot')) key = 'whatnot';
    if (seen.has(key)) throw new SalesPlanError('Duplicate Shopify publication. Check channel setup.');
    seen.add(key);
    return {key, name: channels.map(c => c.name).join(' / ') || 'Shopify channel', connected:true, publicationId:p.id};
  });
}
export function productWeight(item) {
  const value = Number(item.inspection_results?.weight_g || item.weight_grams || 0);
  return Number.isFinite(value) && value > 0 && value <= 1000000 ? value : null;
}
export function validateSalesPlan(item, catalog) {
  const plan = readSalesPlan(item);
  const selected = plan.destinations.map(key => {
    const channel = catalog.find(c => c.key === key);
    if (!channel?.connected || !channel.publicationId) throw new SalesPlanError(`${destinationNames[key]} is not connected in Shopify.`);
    return channel;
  });
  if (plan.destinations.includes('whatnot')) {
    if (!plan.whatnotBinPriceMinor) throw new SalesPlanError('Set the Whatnot Buy It Now price before publishing. Auction start is optional.');
    if (!productWeight(item)) throw new SalesPlanError('Add a weight in grams before sending this item to Whatnot.');
    if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1) throw new SalesPlanError('Whatnot needs at least one item in stock.');
  }
  return { plan, selected };
}
export function whatnotMetafields(plan, ownerId, currencyCode) {
  if (!plan.destinations.includes('whatnot')) return [];
  return [['whatnot_auction_price', plan.whatnotAuctionPriceMinor], ['whatnot_buy_it_now_price', plan.whatnotBinPriceMinor]]
    .filter(([,minor]) => minor != null).map(([key, minor]) => ({ ownerId, namespace: 'whatnot', key, type: 'money',
      value: JSON.stringify({ amount: (minor / 100).toFixed(2), currency_code: currencyCode }) }));
}
