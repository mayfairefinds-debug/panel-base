import { preparationSettings, isInventoryReference } from './show-preparations.mjs';
import { readSalesPlan } from '../backend/_shared/sales_plan.mjs';
import { auctionRules, auctionEstimate, auctionChannels } from '../backend/_shared/auction-pricing.mjs';
import { pricingState } from './pricing-policy.mjs';
export function showPreferences(raw = {}) {
  const starts = Object.fromEntries(Object.entries(raw.starts || {}).filter(([id, n]) => isInventoryReference(id) && Number.isSafeInteger(n) && n > 0 && n <= 10000000).slice(0, 400));
  return { target: Number.isInteger(raw.target) ? Math.max(5, Math.min(200, raw.target)) : 60, seconds: [30, 45, 60].includes(raw.seconds) ? raw.seconds : 45, starts, preparations:preparationSettings(raw.preparations), channel: raw.channel === 'ebay' ? 'ebay' : 'whatnot', pricing: auctionRules(raw.pricing) };
}
export function planShows(items, raw) {
  const config = showPreferences(raw), groups = new Map(), unassigned = [], unavailable = [];
  const approved = items.filter(i => ['draft', 'published'].includes(i.status)).sort((a,b) => String(a.created_at).localeCompare(String(b.created_at)) || a.id.localeCompare(b.id));
  const reserved = new Set([...config.preparations.sessions.filter(s=>s.channel===config.channel).flatMap(s=>s.itemIds),...(config.preparations.heldChannel===config.channel?Object.keys(config.preparations.held):[])]);
  for (const item of approved) {
    if(reserved.has(item.id))continue;
    try { if(!auctionChannels(item).includes(config.channel)) continue; } catch { unavailable.push(item);continue; }
    const stock = Number(item.shopify_available_quantity ?? item.quantity);
    if (item.shopify_sync_warning || !Number.isFinite(stock) || stock <= 0) { unavailable.push(item); continue; }
    let saved; try { saved = readSalesPlan(item).whatnotAuctionPriceMinor; } catch { unavailable.push(item); continue; }
    const authoritative = pricingState(item,{policy:config.pricing});
    const automatic = authoritative.estimate;
    const autoMode = item.inspection_results?.auction_pricing?.mode === 'auto';
    const start = config.starts[item.id] ?? (autoMode ? automatic.start : saved ?? automatic.start);
    if (!start) { unassigned.push(item); continue; }
    if (!groups.has(start)) groups.set(start, []);
    groups.get(start).push(item);
  }
  const shows = [];
  for (const [start, rows] of [...groups].sort((a,b) => a[0]-b[0])) {
    for (let offset=0; offset<rows.length; offset+=config.target) {
      const lineup=rows.slice(offset,offset+config.target);
      shows.push({ id: `${start}-${offset/config.target}`, start, number: offset/config.target+1, items: lineup, ready: lineup.length===config.target, minutes: Math.ceil(lineup.length*config.seconds/60) });
    }
  }
  return { shows, unassigned, unavailable };
}
