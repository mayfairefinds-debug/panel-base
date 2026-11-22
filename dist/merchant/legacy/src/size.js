import { sellerFacts } from '../backend/research-inventory-item/seller-facts.mjs';
export function itemSize(item) {
  if (Object.hasOwn(item.inspection_results || {}, 'size')) return { value: item.inspection_results.size || '', note: 'Seller checked' };
  const notesSize = sellerFacts(item.inspection_results || {}); if (notesSize.sizeSource === 'notes') return { value: notesSize.size, note: 'Seller-reported size in notes' };
  const reading = item.research_results?.find(r => r.field_name === 'size_reading')?.suggested_value;
  if (reading) return { value: reading.value ? [reading.scale === 'Seller supplied' ? '' : reading.scale, reading.value].filter(Boolean).join(' ') : '',
    note: reading.lower_mark && reading.upper_mark ? `Between ${reading.lower_mark} and ${reading.upper_mark} · ${reading.confidence} confidence` : reading.notes || 'Size not readable from the photos' };
  if (/ring/i.test(`${item.title || ''} ${item.category || ''}`)) {
    const match = (item.description || '').match(/\b(?:(?:US|UK)\s+)?(?:ring\s+size|size)\s*[:#-]?\s*(?:(?:US|UK)\s*)?\d{1,2}(?:\.\d+|\s*[¼½¾])?/i);
    if (match) return { value: match[0], note: 'From AI listing text · verify against the photo' };
  }
  return { value: '', note: 'Optional · confirm if applicable' };
}
export function descriptionWithSize(description, size, item) {
  const clean = String(description || '').replace(/\n?Size \(seller checked\):[^\n]*/gi, '').trim();
  if (!size) return clean;
  // Remove explicit numeric ring-size claims before adding the seller's correction.
  const withoutOldSize = /ring/i.test(`${item.title || ''} ${item.category || ''}`)
    ? clean.replace(/\b(?:(?:US|UK)\s+)?(?:ring\s+size|size)\s*[:#-]?\s*(?:(?:US|UK)\s*)?\d{1,2}(?:\.\d+|\s*[¼½¾])?/gi, 'size as confirmed below') : clean;
  return `${withoutOldSize}\n\nSize (seller checked): ${size}`.trim();
}
export function titleWithSize(title, size, item) {
  if (!size || !/ring/i.test(`${item.title || ''} ${item.category || ''}`)) return title;
  return String(title || '').replace(/\b(?:(?:US|UK)\s+)?(?:ring\s+size|size)\s*[:#-]?\s*(?:(?:US|UK)\s*)?\d{1,2}(?:\.\d+|\s*[¼½¾])?/gi,
    matched => `${/ring/i.test(matched) ? 'Ring size' : 'Size'} ${size}`);
}
