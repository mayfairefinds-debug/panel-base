import { itemTypes } from './item-types.js';
import { productClassification } from '../../marketplace-policy.js';

export const returnableStatuses = ['ready_for_review', 'attention'];
export function assertReturnable(item) {
  if (!returnableStatuses.includes(item.status)) throw new Error('Return is available after research finishes, for items awaiting review or attention. Published, approved, archived and researching items cannot return.');
}
export function workingItemFromSaved({ item, photos }, catalog = itemTypes, enabled = Object.keys(catalog)) {
  assertReturnable(item);
  const observations = item.inspection_results || {};
  const matching = enabled.filter(key => (catalog[key]?.category || catalog[key]?.label) === observations.item_type);
  const type = enabled.includes(observations.intake_form_id) && Object.hasOwn(catalog, observations.intake_form_id)
    ? observations.intake_form_id : matching.length === 1 ? matching[0] : 'auto';
  return {
    id: item.id, version: item.version, existingItem: true, frozen: false,
    classification: productClassification(item),
    name: item.title || '', cost: (item.intake_cost_minor / 100).toFixed(2), quantity: String(item.quantity),
    weight: observations.weight_g || String(item.weight_grams ?? ''), size: observations.size || '',
    magnet: observations.magnet || '', notes: observations.condition_notes || '', bin: item.location_bin || '',
    itemType: type, itemTypeLabel: observations.item_type || '', typeDetails: { [type]: { ...observations.pricing_details } },
    photos: [...photos].sort((a, b) => a.sort_order - b.sort_order).map(p => ({ ...p, saved: true })),
  };
}
export function hasWorkingContent(item) {
  return !!(item.existingItem || item.classification && item.classification !== 'other' || item.photos?.length || item.name?.trim() || item.notes?.trim() || item.cost || item.bin || (item.quantity && item.quantity !== '1') || item.weight || item.size || item.magnet || Object.values(item.typeDetails || {}).some(v => Object.values(v).some(Boolean)));
}
export function returnNeedsChoice(current, incoming) {
  return current.id !== incoming.id && hasWorkingContent(current);
}
export function sameValues(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
// Photo refreshes must never replace an editor's unsaved values or version.
export function mergePhotoRefresh(current, refreshed) { return { ...current, photos: refreshed.photos }; }
