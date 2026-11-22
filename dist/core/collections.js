/** Filter/sort/page without mutating source records. Missing values sort last. */
export function queryRows(rows, { query = '', sort, direction = 'asc', page = 1, pageSize = 10, fields } = {}) {
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new TypeError('Positive page size required');
  const keys = fields || [...new Set(rows.flatMap(Object.keys))], needle = String(query).toLocaleLowerCase();
  let result = rows.filter(row => !needle || keys.some(key => String(row[key] ?? '').toLocaleLowerCase().includes(needle)));
  if (sort) result = result.toSorted((a, b) => { const x = a[sort], y = b[sort]; if (x == null) return y == null ? 0 : 1; if (y == null) return -1; const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true }); return direction === 'desc' ? -order : order; });
  const pages = Math.max(1, Math.ceil(result.length / pageSize)), current = Math.max(1, Math.min(pages, Math.floor(page)));
  return { rows: result.slice((current - 1) * pageSize, current * pageSize), total: result.length, pages, page: current };
}
export class History {
  #past = []; #future = []; #current; #limit;
  constructor(initial, { limit = 50 } = {}) { this.#current = structuredClone(initial); this.#limit = limit; }
  get value() { return structuredClone(this.#current); }
  get canUndo() { return this.#past.length > 0; }
  get canRedo() { return this.#future.length > 0; }
  commit(value) { if (JSON.stringify(value) === JSON.stringify(this.#current)) return false; this.#past.push(this.#current); if (this.#past.length > this.#limit) this.#past.shift(); this.#current = structuredClone(value); this.#future = []; return true; }
  undo() { if (this.canUndo) { this.#future.push(this.#current); this.#current = this.#past.pop(); } return this.value; }
  redo() { if (this.canRedo) { this.#past.push(this.#current); this.#current = this.#future.pop(); } return this.value; }
}
