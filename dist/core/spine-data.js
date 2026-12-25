// Pure spine Markdown parser. No fs, DOM or process — browser and Node.
// Ported from scripts/spine-check.mjs parsing logic.

const columns = line => line.trim().slice(1, -1).split('|').map(v => v.trim());
const normalized = value => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function sectionRows(source, title) {
  const lines = source.split('\n');
  const start = lines.indexOf('## ' + title);
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  return lines.slice(start + 1, end < 0 ? undefined : end)
    .filter(l => l.startsWith('|')).slice(2).map(columns);
}

function extractLinks(cell) {
  const links = [];
  for (const m of (cell || '').matchAll(/\[([^\]]*)\]\(([^)]+)\)/g)) {
    links.push({ label: m[1], href: m[2] });
  }
  return links;
}

function parseState(raw) {
  const text = (raw || '').trim();
  const known = ['idea', 'planned', 'active', 'candidate', 'verified', 'integrated',
    'mixed', 'deferred', 'independent', 'existing', 'proposed'];
  const base = known.find(s => text.toLowerCase().startsWith(s)) || 'unknown';
  return { base, full: text };
}

const STATE_PROGRESS = {
  idea: 10, planned: 25, active: 50, candidate: 70,
  verified: 85, integrated: 100, mixed: 50,
  deferred: 0, independent: 70, existing: 70, proposed: 10, unknown: 0,
};

export function parseSpine(source) {
  if (typeof source !== 'string' || !source) throw TypeError('Source must be a non-empty string');

  const workItems = sectionRows(source, 'Work index').map(row => {
    const [id, nameAliases, stateRaw, ownerRaw, gate] = row;
    const aliases = (nameAliases || '').split(',').map(s => s.trim()).filter(Boolean);
    const name = aliases[0] || id;
    const state = parseState(stateRaw);
    const ownerLinks = extractLinks(ownerRaw);
    return Object.freeze({
      id, name, aliases, state, progress: STATE_PROGRESS[state.base] ?? 0,
      ownerLinks, gate: gate || '', raw: row,
    });
  });

  const terms = sectionRows(source, 'Term routing').map(row => {
    const [termAliases, contract, source] = row;
    const aliases = (termAliases || '').split(',').map(s => s.trim()).filter(Boolean);
    const contractLinks = extractLinks(contract);
    return Object.freeze({
      aliases, contractLinks, source: source || '', raw: row,
    });
  });

  const branches = sectionRows(source, 'Branch ledger').map(row => {
    const [track, branch, revision, state] = row;
    return Object.freeze({ track, branch, revision, state: state || '', raw: row });
  });

  return Object.freeze({ workItems, terms, branches });
}

export function findTermRoute(parsed, query) {
  const q = normalized(query);
  if (!q) return [];

  const workRecords = parsed.workItems.map(item => ({
    kind: 'work', item, aliases: [item.id, ...item.aliases],
  }));
  const termRecords = parsed.terms.map(term => ({
    kind: 'term', item: term, aliases: term.aliases,
  }));
  const records = [...workRecords, ...termRecords];

  const exact = records.filter(r => r.aliases.some(a => normalized(a) === q));
  if (exact.length) return exact.map(({ kind, item }) => ({ kind, item }));

  const contained = records.filter(r => r.aliases.some(a => {
    const n = normalized(a);
    return n && (' ' + q + ' ').includes(' ' + n + ' ');
  }));
  if (contained.length) return contained.map(({ kind, item }) => ({ kind, item }));

  return [];
}

export function workItemGraph(parsed) {
  const nodes = parsed.workItems.map((item, i) => ({
    id: item.id,
    label: item.id + ': ' + item.name,
    x: 20 + (i % 5) * 170,
    y: 20 + Math.floor(i / 5) * 90,
  }));

  const nodeIds = new Set(nodes.map(n => n.id));
  const edges = [];
  for (const item of parsed.workItems) {
    for (const link of item.ownerLinks) {
      const target = parsed.workItems.find(w =>
        w.ownerLinks.some(ol => ol.href === link.href) && w.id !== item.id
      );
      if (target && nodeIds.has(target.id)) {
        const edgeId = item.id + ':' + target.id;
        if (!edges.some(e => e.id === edgeId || e.id === target.id + ':' + item.id)) {
          edges.push({ id: edgeId, from: item.id, to: target.id, label: link.label });
        }
      }
    }
  }

  return Object.freeze({ id: 'spine-relationships', nodes, edges });
}

export { normalized as normalizeQuery, STATE_PROGRESS };
