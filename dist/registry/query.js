// Registry query API: single surface for tools, spaces, detail lookups.
// Usable by app, scripts, and future MCP. Pure — no DOM, no side effects.

import {TOOL_ENTRIES} from './tools/index.js';
import {SPACE_ENTRIES} from './spaces/index.js';
import {Registry} from './loader.js';

const tools = new Registry(TOOL_ENTRIES);
const spaces = new Registry(SPACE_ENTRIES);

export function queryTools({search, tags, space, limit} = {}) {
  if (search !== undefined && typeof search !== 'string') throw new TypeError('search must be text');
  if (space !== undefined && typeof space !== 'string') throw new TypeError('space must be a space ID');
  if (limit !== undefined && (typeof limit !== 'number' || limit < 1)) throw new TypeError('limit must be a positive number');
  const cap = limit ? Math.min(limit, 500) : 500;
  let results;
  if (search) results = tools.search(search);
  else results = tools.list();
  if (tags) {
    const wanted = Array.isArray(tags) ? tags : [tags];
    if (!wanted.every(t => typeof t === 'string')) throw new TypeError('tags must be strings');
    const lower = wanted.map(t => t.toLowerCase());
    results = results.filter(t => lower.some(tag => t.tags?.some(et => et.toLowerCase() === tag)));
  }
  if (space) {
    const entry = spaces.get(space);
    if (!entry) return [];
    const ids = new Set(entry.tools);
    results = results.filter(t => ids.has(t.id));
  }
  return results.slice(0, cap);
}

export function querySpaces({search, tags, tool, limit} = {}) {
  if (search !== undefined && typeof search !== 'string') throw new TypeError('search must be text');
  if (tool !== undefined && typeof tool !== 'string') throw new TypeError('tool must be a tool ID');
  if (limit !== undefined && (typeof limit !== 'number' || limit < 1)) throw new TypeError('limit must be a positive number');
  const cap = limit ? Math.min(limit, 500) : 500;
  let results;
  if (search) results = spaces.search(search);
  else results = spaces.list();
  if (tags) {
    const wanted = Array.isArray(tags) ? tags : [tags];
    if (!wanted.every(t => typeof t === 'string')) throw new TypeError('tags must be strings');
    const lower = wanted.map(t => t.toLowerCase());
    results = results.filter(s => lower.some(tag => s.tags?.some(et => et.toLowerCase() === tag)));
  }
  if (tool) {
    results = results.filter(s => s.tools.includes(tool));
  }
  return results.slice(0, cap);
}

export function toolDetail(id) {
  if (typeof id !== 'string') throw new TypeError('id must be text');
  const entry = tools.get(id);
  if (!entry) return null;
  const inSpaces = spaces.filter(s => s.tools.includes(id)).map(s => ({id: s.id, name: s.name}));
  return {...entry, spaces: inSpaces};
}

export function spaceDetail(id) {
  if (typeof id !== 'string') throw new TypeError('id must be text');
  const entry = spaces.get(id);
  if (!entry) return null;
  const resolved = entry.tools.map(tid => {
    const t = tools.get(tid);
    return t ? {id: t.id, name: t.name, purpose: t.purpose ?? null} : {id: tid, name: null, purpose: null};
  });
  return {...entry, resolvedTools: resolved};
}

export {tools as toolRegistry, spaces as spaceRegistry};
