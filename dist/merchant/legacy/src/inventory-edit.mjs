import {weightToGrams} from './measurements.mjs';

export function inventoryDraft(item) {
  return {weight:String(item.inspection_results?.weight_g || item.weight_grams || ''), size:item.inspection_results?.size || '', location:item.location_bin || '', cost:item.intake_cost_minor == null ? '' : String(item.intake_cost_minor / 100), notes:item.inspection_results?.condition_notes || ''};
}

export function inventoryPatch(draft, baseline) {
  const weight=weightToGrams(draft.weight);
  if(!weight)throw Error('Provide the measured weight before saving.');
  const patch={weight};
  for(const key of ['size','location','notes'])if(draft[key]!==baseline[key])patch[key]=draft[key];
  if(draft.cost!==baseline.cost){
    if(draft.cost==='')throw Error('Enter a purchase cost, or use 0 for no cost.');
    patch.cost=draft.cost;
  }
  return patch;
}
