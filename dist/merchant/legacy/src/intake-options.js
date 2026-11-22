import { WEIGHT_UNITS } from './measurements.mjs';
import { typeOptions } from './item-types.js';
import { inventoryView } from './inventory-view.mjs';
export const intakeFieldLabels = { weight: 'Weight', quantity: 'Quantity', magnet: 'Magnet test', name: 'Item name', size: 'Size', notes: 'Notes & markings', storage: 'Storage location' };
export const inventoryColumns = {
  price: { label: 'Listing price', help: 'Your approved price, or the AI suggestion before approval.' }, quantity: { label: 'Available quantity', help: 'The latest saved stock count, when connected; otherwise your intake quantity.' },
  status: { label: 'Progress', help: 'Whether the item is researching, ready to review, or published.' }, location: { label: 'Storage location', help: 'A drawer, shelf, tray or box where you can find the item.' },
  category: { label: 'AI category', help: 'The product type identified during research; no extra typing.' }, size: { label: 'Recorded size', help: 'The size you checked, or a readable AI size estimate.' },
  weight: { label: 'Weight', help: 'Recorded grams, including decimal precision.' }, cost: { label: 'Paid each', help: 'Your purchase cost for one item.' }, age: { label: 'Days in inventory', help: 'Days since you added the item; useful for noticing older stock.' }, sku: { label: 'Item reference', help: 'The unique reference used to keep this item distinct.' },
};
export function intakeOptions(value = {}) {
  return { types: typeOptions(value.types), fields: Object.fromEntries(Object.keys(intakeFieldLabels).map(key => [key, value.fields?.[key] === undefined ? key !== 'storage' : value.fields[key] === true])),
    weightUnit: Object.hasOwn(WEIGHT_UNITS,value.weightUnit)?value.weightUnit:'g',
    weightControl: value.weightControl === 'slider' ? 'slider' : 'manual', weightMax: [10, 50, 100, 500, 1000].includes(Number(value.weightMax)) ? Number(value.weightMax) : 100,
    quantityControl: value.quantityControl === 'manual' ? 'manual' : 'stepper', costControl: value.costControl === 'manual' ? 'manual' : 'presets' };
}
export function inventoryOptions(value = {}) {
  return { view:inventoryView(value.view),columns: Array.isArray(value.columns) ? [...new Set(value.columns.filter(key => inventoryColumns[key]))] : ['price', 'quantity', 'status', 'location'],
    locations: [...new Map((Array.isArray(value.locations) ? value.locations : []).filter(v => typeof v === 'string' && v.trim()).map(v => [v.trim().slice(0, 120).toLowerCase(), v.trim().slice(0, 120)])).values()].slice(0, 40) };
}
export function stepQuantity(value, direction) { const n = Number(value); return String(Math.min(1000000, Math.max(1, (Number.isInteger(n) && n >= 1 ? n : 1) + direction))); }
