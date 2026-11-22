import { auctionRules, auctionEstimate, auctionChannels } from './backend/_shared/auction-pricing.mjs';
import { itemTypes, pricingDetails } from './src/item-types.js';
import { pricingState } from './src/pricing-policy.mjs';
import { classification, marketplaceProductPlan } from '../marketplace-policy.js';
export class AppError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export const ACTIVE = ['queued', 'identifying', 'researching', 'preparing_listing'];
export const MAX_PHOTOS = 10;
export const AI_PHOTO_LIMIT = 4;
export function uuid(value) {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new AppError('Invalid item identifier.');
  }
  return value;
}
export function money(value, label = 'Cost') {
  const entered = String(value ?? '').trim();
  const text = (/^\.\d/.test(entered) ? '0'+entered : entered).replace(/\.$/, '');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(text)) throw new AppError(`${label} must be a positive amount or zero, with up to two decimal places.`);
  const [whole, fraction = ''] = text.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
export function weight(value) {
  const entered = String(value ?? '').trim();
  if (!entered) return null;
  const text = entered.startsWith('.') ? `0${entered}` : entered;
  if (!/^\d+(\.\d{1,3})?$/.test(text) || Number(text) <= 0 || Number(text) > 1000000) {
    throw new AppError('Enter a weight from 0.001 to 1,000,000 grams (for example 0.25), or leave it blank.');
  }
  return text;
}
function string(value, max = 5000) {
  if(value!==null && typeof value==='object')throw new AppError('Use plain text for this field.');
  const text=String(value??'').trim();
  if(text.length>max)throw new AppError(`Text must be no longer than ${max.toLocaleString('en-US')} characters.`);
  return text;
}
function magnetValue(value) {
  const text=string(value,80);
  if(!['','Not attracted','Attracted','Slight attraction','Not tested'].includes(text))throw new AppError('Choose a magnet result.');
  return text;
}
export function intakeValues(body) {
  const grams = weight(body.weight);
  const quantity = Number(body.quantity ?? 1);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000000) throw new AppError('Quantity must be a whole number from 1 to 1,000,000.');
  const count = Number(body.photoCount);
  if (!Number.isInteger(count) || count < 1 || count > MAX_PHOTOS) throw new AppError(`Add one to ${MAX_PHOTOS} product photos.`);
  const magnet = magnetValue(body.magnet);
  const selectedType = Object.hasOwn(itemTypes, body.itemType) ? body.itemType : /^custom_[a-z0-9]{1,20}$/.test(body.itemType || '') ? body.itemType : 'auto';
  const details = pricingDetails({ ...body, itemType: selectedType });
  for (const key of ['length','width','beadSize','beadCount']) if(details[key] && (!/^\d+(?:\.\d{1,3})?$/.test(details[key]) || Number(details[key]) <= 0 || Number(details[key]) > 1000000 || key === 'beadCount' && !Number.isInteger(Number(details[key])))) throw new AppError('Enter a positive '+key+' measurement, or leave it blank.');
  const title = string(body.name, 300) || 'Unidentified item';
  return {
    title, listing_title: title, ...(selectedType !== 'auto' ? { category: itemTypes[selectedType]?.label || string(body.itemTypeLabel, 35) || 'Other' } : {}), intake_cost_minor: money(body.cost), quantity,
    weight_grams: grams === null ? null : Math.round(Number(grams)),
    inspection_results: { intake_form_id: selectedType, ...(body.classification !== undefined ? { product_classification: classification(body.classification) } : {}), ...(selectedType !== 'auto' ? { item_type: itemTypes[selectedType]?.label || string(body.itemTypeLabel, 35) || 'Other' } : {}), ...(Object.keys(details).length ? { pricing_details: details } : {}), ...(grams ? { weight_g: grams } : {}), ...(magnet ? { magnet } : {}),
      ...(string(body.notes) ? { condition_notes: string(body.notes) } : {}), ...(string(body.size, 120) ? { size: string(body.size, 120) } : {}) },
    location_bin: string(body.bin, 120), source_device: `mayfaire-lite:photos=${count}`,
  };
}
export function reviewValues(body, item) {
  const observations = { ...(item.inspection_results ?? {}) };
  if (body.classification !== undefined) observations.product_classification = classification(body.classification);
  if (body.marketplacePlan !== undefined) observations.marketplace_plan = marketplaceProductPlan(body.marketplacePlan);
  const enteredPrice = body.price === undefined ? item.approved_price_minor ?? null : body.price === '' ? null : money(body.price, 'Buy It Now price');
  const pricing = pricingState(item, {priceMode: body.priceAutomatic === true ? 'auto' : body.priceAutomatic === false || body.price !== undefined ? 'manual' : undefined, sellerPriceMinor: enteredPrice});
  const approvedPrice = pricing.priceMinor;
  observations.selling_price = {mode: pricing.mode, currency: pricing.currency};
  const existing = readSalesPlan(item);
  const rules = auctionRules(body.auctionRules ?? observations.auction_pricing?.rules);
  const automatic = typeof body.auctionAutomatic === 'boolean' ? body.auctionAutomatic : body.whatnotAuctionPrice ? false : (observations.auction_pricing?.mode === 'auto' || !existing.whatnotAuctionPriceMinor);
  const explicitStart = body.whatnotAuctionPrice === undefined ? existing.whatnotAuctionPriceMinor : body.whatnotAuctionPrice === '' ? null : money(body.whatnotAuctionPrice, 'Auction start price');
  if(body.auctionChannels !== undefined) observations.auction_channels = Array.isArray(body.auctionChannels) && body.auctionChannels.includes('ebay') ? ['ebay'] : [];
  const destinations = body.destinations ?? existing.destinations;
  const linked = auctionChannels({inspection_results:{...observations,sales_plan:{...existing,destinations}}}).length > 0;
  const estimate = linked ? auctionEstimate(approvedPrice, item.intake_cost_minor, rules) : {start:null};
  observations.sales_plan = JSON.stringify(normalizeSalesPlan({ destinations, destinationsExplicit: body.publishingDefaults === true ? false : body.destinations !== undefined ? true : existing.destinationsExplicit,
    whatnotAuctionPriceMinor: linked ? automatic ? estimate.start : explicitStart : null,
    whatnotBinPriceMinor: approvedPrice }));
  observations.auction_pricing = { mode: !linked ? 'off' : automatic ? 'auto' : 'manual', rules, ...(linked && automatic && !estimate.start ? { reason: estimate.reason } : {}) };
  if (body.observations && typeof body.observations === 'object') {
    for (const key of ['stamp', 'dimensions', 'magnet', 'condition_notes']) {
      if (body.observations[key] !== undefined) observations[key] = key==='magnet'?magnetValue(body.observations[key]):string(body.observations[key], key === 'condition_notes' ? 5000 : 300);
    }
    if (body.observations.weight_g !== undefined) {
      const measured = weight(body.observations.weight_g);
      if (measured) observations.weight_g = measured; else delete observations.weight_g;
    }
  }
  if (body.feedback !== undefined) observations.research_feedback = string(body.feedback);
  if (body.magnet !== undefined) observations.magnet = magnetValue(body.magnet);
  if (body.notes !== undefined) observations.condition_notes = string(body.notes);
  if (body.size !== undefined) observations.size = string(body.size, 120);
  const grams = weight(body.weight ?? observations.weight_g);
  if (grams) observations.weight_g = grams; else delete observations.weight_g;
  const proposedTitle = string(body.title ?? item.listing_title ?? item.title, 300);
  const checkedTitle = body.size !== undefined ? titleWithSize(proposedTitle, observations.size, item) : proposedTitle;
  return {
    listing_title: checkedTitle,
    title: checkedTitle,
    description: body.size !== undefined ? descriptionWithSize(string(body.description ?? item.description, 30000), observations.size, item) : string(body.description ?? item.description, 30000),
    condition: string(body.condition ?? item.condition, 500),
    approved_price_minor: approvedPrice,
    weight_grams: grams === null ? null : Math.round(Number(grams)),
    inspection_results: observations,
  };
}
export function validatePublish(item, photoCount) {
  if (!['ready_for_review', 'attention', 'draft'].includes(item.status)) throw new AppError('Wait for AI to finish before approving this item.', 409);
  if (item.status === 'attention' && item.inspection_results?.selling_price?.mode !== 'manual') throw new AppError('Save a manual selling price before approving after failed AI research.', 409);
  if (!item.listing_title?.trim() || !item.description?.trim() || !item.condition?.trim()) throw new AppError('Add a title, description, and condition before publishing.');
  if (!Number.isSafeInteger(item.approved_price_minor) || item.approved_price_minor <= item.intake_cost_minor) {
    throw new AppError('Your existing Shopify backend requires the selling price to be above the cost.');
  }
  if (photoCount < 1) throw new AppError('This item needs at least one uploaded photo.');
}
export function validatePhoto(body) {
  const decode = (data, limit) => {
    if (typeof data !== 'string' || !/^[a-zA-Z0-9+/]+={0,2}$/.test(data)) throw new AppError('Photo data is invalid.');
    const bytes = Buffer.from(data, 'base64');
    if (bytes.length > limit || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) throw new AppError('Use a valid JPEG photo within the size limit.');
    return bytes;
  };
  const order = Number(body.order);
  if (!Number.isInteger(order) || order < 0 || order >= MAX_PHOTOS) throw new AppError('Invalid photo order.');
  return { original: decode(body.original, 12 * 1024 * 1024), ai: order < AI_PHOTO_LIMIT ? decode(body.ai, 5 * 1024 * 1024) : null, order };
}
import { normalizeSalesPlan, readSalesPlan } from './backend/_shared/sales_plan.mjs';
import { descriptionWithSize, titleWithSize } from './src/size.js';
