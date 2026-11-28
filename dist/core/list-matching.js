/** Supplied-data identity matching. Suggestions never contribute to confirmed totals. */
const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const object = (value, keys) => {
  if (!value || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Object.keys(value).some(key => !keys.includes(key))) throw new TypeError('Invalid list matching object');
};
const string = value => { if (typeof value !== 'string' || !value.trim() || value.length > 200) throw new TypeError('Expected bounded nonempty matching text'); return value; };
const quantity = value => { if (!Number.isSafeInteger(value) || value < 1) throw new TypeError('Quantity must be a positive safe integer'); return value; };

/** Copy/validate public configuration for both core callers and record/addon composition. */
export function listMatching(input) {
  object(input, ['items', 'fields', 'entries', 'text']);
  if (!Array.isArray(input.fields) || input.fields.length > 12) throw new TypeError('Use at most 12 explicitly configured fields');
  const keys = new Set();
  const fields = input.fields.map(field => {
    object(field, ['key', 'caseSensitive']); const key = string(field.key);
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(key) || keys.has(key) || (field.caseSensitive !== undefined && typeof field.caseSensitive !== 'boolean')) throw new TypeError('Invalid matching field');
    keys.add(key); return {key, caseSensitive:field.caseSensitive ?? true};
  });
  if (!Array.isArray(input.items) || input.items.length > 1000) throw new TypeError('Use at most 1000 supplied items');
  const ids = new Set();
  const items = input.items.map(item => {
    object(item, ['id', 'values']); const id = string(item.id);
    if (ids.has(id)) throw new TypeError('Duplicate source ID'); ids.add(id);
    object(item.values, [...keys]);
    return {id, values:Object.fromEntries(Object.entries(item.values).map(([key, value]) => [key, string(value)]))};
  });
  if (input.text !== undefined && input.entries !== undefined) throw new TypeError('Supply text or structured entries, not both');
  const result = {items, fields};
  if (input.entries !== undefined) {
    if (!Array.isArray(input.entries) || input.entries.length > 200) throw new TypeError('Use at most 200 entries');
    result.entries = input.entries.map(entry => {
      object(entry, ['sourceId', 'values', 'query', 'quantity']);
      const selectors = ['sourceId', 'values', 'query'].filter(key => entry[key] !== undefined);
      if (selectors.length !== 1) throw new TypeError('Choose one identity selector per entry');
      const value = {quantity:quantity(entry.quantity ?? 1)}, key = selectors[0];
      if (key === 'values') {
        object(entry.values, [...keys]);
        if (!Object.keys(entry.values).length) throw new TypeError('Supply at least one matching field');
        value.values = Object.fromEntries(Object.entries(entry.values).map(([name, text]) => [name, string(text)]));
      } else value[key] = string(entry[key]);
      return value;
    });
  } else {
    const text = input.text ?? '';
    if (typeof text !== 'string' || text.length > 16000 || text.split(/\r?\n/).length > 200) throw new TypeError('List text exceeds limits');
    result.text = text;
  }
  return freeze(result);
}

export function matchList(input) {
  const config = listMatching(input), byId = new Map(config.items.map(item => [item.id, item]));
  const entries = config.entries?.map((entry, index) => ({...entry, line:index + 1})) ?? config.text.split(/\r?\n/).flatMap((raw, index) => {
    if (!raw.trim()) return [];
    // Tab-delimited quantity is explicit; numeric record names stay intact.
    const parts = raw.split('\t'), query = parts.at(-1).trim();
    const amount = parts.length === 1 ? 1 : Number(parts[0]);
    const invalid = parts.length > 2 || (parts.length === 2 && !/^[1-9]\d*$/.test(parts[0])) || !Number.isSafeInteger(amount) || !query || query.length > 200;
    return [{line:index + 1, raw, quantity:amount, query, invalid}];
  });
  const confirmed = [], ambiguous = [], unmatched = [], invalid = [], totals = new Map();
  const normalized = (value, field) => field.caseSensitive ? value : value.toLowerCase();
  for (const entry of entries) {
    if (entry.invalid) { invalid.push({line:entry.line, raw:entry.raw, reason:'Invalid quantity or list syntax'}); continue; }
    const exactId = entry.sourceId ?? entry.query;
    let candidates = byId.has(exactId) ? [byId.get(exactId)] : [];
    const method = candidates.length ? 'source-id' : 'fields';
    const terms = entry.values ? Object.entries(entry.values).map(([key, value]) => ({field:config.fields.find(field => field.key === key), value})) : null;
    if (!candidates.length && entry.sourceId === undefined) candidates = config.items.filter(item => terms
      ? terms.every(({field, value}) => item.values[field.key] !== undefined && normalized(item.values[field.key], field) === normalized(value, field))
      : config.fields.some(field => item.values[field.key] !== undefined && normalized(item.values[field.key], field) === normalized(entry.query, field)));
    const row = {line:entry.line, quantity:entry.quantity, ...(entry.raw !== undefined ? {raw:entry.raw} : {})};
    if (candidates.length === 1) {
      const id = candidates[0].id, total = (totals.get(id) ?? 0) + entry.quantity;
      if (!Number.isSafeInteger(total)) throw new RangeError('Confirmed quantity total exceeds safe integer range');
      totals.set(id, total); confirmed.push({...row, id, method});
    } else if (candidates.length > 1) ambiguous.push({...row, candidateIds:candidates.map(item => item.id)});
    else {
      const suggestionIds = entry.sourceId !== undefined ? [] : config.items.filter(item => terms
        ? terms.every(({field, value}) => item.values[field.key] !== undefined && normalized(item.values[field.key], field).includes(normalized(value, field)))
        : config.fields.some(field => item.values[field.key] !== undefined && normalized(item.values[field.key], field).includes(normalized(entry.query, field)))).map(item => item.id);
      unmatched.push({...row, suggestionIds});
    }
  }
  return freeze({confirmed, ambiguous, unmatched, invalid, totals:[...totals].map(([id, quantity]) => ({id, quantity})), ready:!ambiguous.length && !unmatched.length && !invalid.length});
}
