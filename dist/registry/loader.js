// Generic registry: frozen read-only Map built from an array of entry objects.
// Each entry must have a string `id`. Duplicates are rejected at construction.
// One loader serves tools, spaces, and any future registry type.

function deepFreeze(value, seen = new WeakSet()) {
  if (value === null || typeof value !== 'object' || seen.has(value)) return value;
  seen.add(value);
  Object.freeze(value);
  for (const nested of Object.values(value)) deepFreeze(nested, seen);
  return value;
}

function normalize(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function searchScore(entry, query) {
  const term = query.trim().toLowerCase();
  if (!term) return 1;
  const normalized = normalize(query);
  if (entry.id.toLowerCase() === term) return 100;
  if (!normalized) return 0;
  const name = normalize(entry.name ?? '');
  if (name === normalized) return 90;
  if (name.includes(normalized)) return 70;
  const fields = [entry.id, entry.name ?? '', entry.purpose ?? '', entry.description ?? '', ...(entry.tags ?? [])];
  if (fields.join(' ').toLowerCase().includes(term)) return 60;
  const words = normalize(fields.join(' ')).split(' ');
  if (normalized.split(' ').every(word => words.some(w => w === word))) return 40;
  return 0;
}

export class Registry {
  #entries = new Map();

  constructor(entries) {
    if (!Array.isArray(entries)) throw new TypeError('Registry requires an array of entries');
    for (const entry of entries) {
      if (!entry || typeof entry.id !== 'string' || !entry.id) throw new TypeError('Every entry must have a non-empty string id');
      if (this.#entries.has(entry.id)) throw new Error(`Duplicate registry entry: ${entry.id}`);
      this.#entries.set(entry.id, deepFreeze({...entry}));
    }
  }

  get(id) { return this.#entries.get(id) ?? null; }
  has(id) { return this.#entries.has(id); }
  list() { return [...this.#entries.values()]; }
  ids() { return [...this.#entries.keys()]; }
  get size() { return this.#entries.size; }

  search(query) {
    if (typeof query !== 'string') throw new TypeError('Query must be text');
    return this.list()
      .map((entry, index) => ({entry, index, score: searchScore(entry, query)}))
      .filter(m => m.score > 0)
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map(m => Object.freeze({...m.entry, score: m.score}));
  }

  filter(predicate) { return this.list().filter(predicate); }

  byTag(tag) {
    if (typeof tag !== 'string') throw new TypeError('Tag must be text');
    const t = tag.toLowerCase();
    return this.filter(entry => entry.tags?.some(et => et.toLowerCase() === t));
  }
}
