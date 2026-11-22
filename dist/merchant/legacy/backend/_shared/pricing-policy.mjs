import { auctionEstimate, auctionRules } from './auction-pricing.mjs';
import { readSalesPlan } from './sales_plan.mjs';

// USD integer minor units throughout. Evidence remains independent of business costs.
export function pricingState(item, { policy, priceMode, sellerPriceMinor, startOverride } = {}) {
  const saved = item.inspection_results || {};
  const currency = item.currency_code || 'USD';
  const mode = priceMode || saved.selling_price?.mode || (item.approved_price_minor == null ? 'auto' : 'manual');
  const evidenceMinor = Number.isSafeInteger(item.suggested_price_minor) && item.suggested_price_minor > 0 ? item.suggested_price_minor : null;
  const chosenPrice = mode === 'auto' ? evidenceMinor : sellerPriceMinor === undefined ? item.approved_price_minor : sellerPriceMinor;
  // Published channel prices remain authoritative until deliberately changed there.
  const priceMinor = priceMode === undefined && sellerPriceMinor === undefined && item.status === 'published' && Number.isSafeInteger(item.approved_price_minor) ? item.approved_price_minor : chosenPrice;
  const priceConflict = mode === 'auto' && item.status === 'published' && evidenceMinor != null && priceMinor !== evidenceMinor;
  const rules = auctionRules(policy || saved.auction_pricing?.rules);
  const estimate = currency === 'USD' ? auctionEstimate(priceMinor,item.intake_cost_minor,rules) : {start:null,reason:'This pricing policy supports USD only.'};
  let savedStart = null; try { savedStart=readSalesPlan(item).whatnotAuctionPriceMinor; } catch { /* Malformed plans remain unavailable. */ }
  const startMode = startOverride !== undefined || saved.auction_pricing?.mode === 'manual' || !saved.auction_pricing && savedStart != null ? 'manual' : 'auto';
  const startMinor = startOverride ?? (startMode === 'manual' ? savedStart : estimate.start);
  return {currency,mode,evidenceMinor,recommendedMinor:evidenceMinor,priceMinor,priceConflict,startMode,startMinor,rules,estimate,
    reason: currency !== 'USD' ? estimate.reason : priceConflict ? 'Published selling price differs from the research recommendation. Planning uses the published price; review the channel listing before changing it.' : !evidenceMinor ? 'No supported research price is available.' : !estimate.start ? estimate.reason : null,
    researchRun: saved.research_run || null,
    explanation: priceConflict ? 'The published channel price remains authoritative. The research recommendation is shown separately and does not change the live listing.' : mode === 'manual' ? 'Seller-approved price is retained when research changes. Reset to automatic to use the current recommendation.' : 'Automatic selling price uses the latest supported research recommendation. Costs and allowances determine viability, not market evidence.'};
}
