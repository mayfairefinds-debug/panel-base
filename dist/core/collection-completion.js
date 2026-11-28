/** Exact source-ID membership; optional quantities are explicit, never inferred. */
export function collectionCompletion({ targets = [], present = [], mode = 'unique' } = {}) {
  if (!['unique', 'quantity'].includes(mode)) throw new TypeError('Unknown completion mode');
  function index(entries) {
    if (!Array.isArray(entries) || entries.length > 10000) throw new TypeError('Use at most 10000 completion entries');
    const counts = new Map(), repeated = new Set();
    for (const entry of entries) {
      if (mode === 'quantity' && (!entry || Array.isArray(entry) || ![Object.prototype, null].includes(Object.getPrototypeOf(entry)) || Object.keys(entry).some(key => !['id', 'quantity'].includes(key)))) throw new TypeError('Quantity entries require an ID and quantity');
      const id = mode === 'unique' ? entry : entry.id, quantity = mode === 'unique' ? 1 : entry.quantity;
      if (typeof id !== 'string' || !id.trim() || id.length > 200) throw new TypeError('Completion IDs must be nonblank strings up to 200 characters');
      if (!Number.isSafeInteger(quantity) || quantity < 0) throw new TypeError('Quantities must be nonnegative safe integers');
      if (counts.has(id)) repeated.add(id);
      const next = mode === 'unique' ? 1 : (counts.get(id) ?? 0) + quantity;
      if (!Number.isSafeInteger(next)) throw new RangeError('Completion quantity exceeds safe integer range');
      counts.set(id, next);
    }
    return { counts: new Map([...counts].filter(([, count]) => count > 0)), duplicates: Object.freeze([...repeated]) };
  }
  const required = index(targets), supplied = index(present);
  const matched = [], missing = [], unrelated = [], surplus = [];
  let total = 0, completed = 0;
  const item = (id, quantity) => Object.freeze({ id, quantity });
  for (const [id, quantity] of required.counts) {
    const count = supplied.counts.get(id) ?? 0, covered = Math.min(quantity, count);
    total += quantity; completed += covered;
    if (!Number.isSafeInteger(total)) throw new RangeError('Completion total exceeds safe integer range');
    if (covered) matched.push(item(id, covered));
    if (quantity > covered) missing.push(item(id, quantity - covered));
    if (count > quantity) surplus.push(item(id, count - quantity));
  }
  for (const [id, quantity] of supplied.counts) if (!required.counts.has(id)) unrelated.push(item(id, quantity));
  return Object.freeze({ mode, state: total ? 'ready' : 'empty', total, completed, ratio: total ? Math.min(1, completed / total) : null,
    matched: Object.freeze(matched), missing: Object.freeze(missing), unrelated: Object.freeze(unrelated), surplus: Object.freeze(surplus),
    duplicates: Object.freeze({ targets: required.duplicates, present: supplied.duplicates }) });
}
