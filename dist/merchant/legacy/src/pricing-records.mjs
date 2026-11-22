export const recordNames = { tracking_started:'Tracking started · current state', intake:'Item captured', inputs_updated:'Intake updated', review_saved:'Review saved', listing_changed:'Listing updated', published:'Approved and published', research_completed:'AI research completed', archived:'Item archived' };
export function recordChanges(record, previous) {
  if(!previous)return [];
  const fields = s => { const facts=s.inspection_results || {}; return {
    'Title':s.listing_title || s.title, 'Description':s.description, 'Listing price':s.approved_price_minor,
    'Purchase cost':s.intake_cost_minor, 'Category':s.product_type || s.category, 'Condition':s.condition,
    'Size':facts.size, 'Weight (g)':facts.weight_g ?? s.weight_grams, 'Markings':facts.stamp,
    'Magnet':facts.magnet, 'Seller notes':facts.condition_notes, 'Pricing details':facts.pricing_details,
    'Selling choices':facts.sales_plan, 'Auction rules':facts.auction_pricing,
    'Storage':s.location_bin,
  }; };
  const now=fields(record.snapshot),before=fields(previous.snapshot);
  return Object.keys(now).filter(key=>JSON.stringify(now[key]??null)!==JSON.stringify(before[key]??null)).map(key=>({key,before:before[key],after:now[key]}));
}
export function pricingJourney({approval,research,outcomes=[],currency,records=[]}) {
  const sameCurrency=outcomes.filter(s=>s.currency_code===currency && !['cancelled','refunded'].includes(s.status));
  const baseline=records.find(r=>r.event_type==='tracking_started');
  return { ai:approval ? approval.snapshot?.suggested_price_minor ?? null : research ? research.snapshot?.suggested_price_minor ?? null : baseline?.snapshot?.suggested_price_minor ?? null,
    listed:approval?.snapshot?.approved_price_minor ?? null,
    soldTotal:sameCurrency.length ? sameCurrency.reduce((n,s)=>n+s.sale_total_minor-s.refund_total_minor,0) : null,
    soldQuantity:sameCurrency.reduce((n,s)=>n+s.quantity,0),
    otherCurrencies:outcomes.some(s=>s.currency_code!==currency), aiAtApproval:!!approval, aiAtTrackingStart:!approval&&!research&&!!baseline };
}
