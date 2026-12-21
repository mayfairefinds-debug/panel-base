// Module browser: filtering, search and compatibility matching. Pure data; no DOM.
// Contract: docs/MODULAR-WORLD-ASSEMBLY.md

import { SCALES, PORT_TYPES } from './game-module.js';
import { DEFINITION_TYPES } from './game-assembly.js';

const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };

export const BROWSER_LIMITS = Object.freeze({ maxResults: 100, maxQueryLength: 200 });

export function filterModules(modules, filters) {
  if (!Array.isArray(modules)) throw new TypeError('modules must be an array');
  let result = modules;
  if (filters.scale) {
    if (!SCALES.includes(filters.scale)) throw new TypeError(`Invalid scale: ${filters.scale}`);
    result = result.filter(m => m.scale === filters.scale);
  }
  if (filters.author) {
    const author = filters.author.toLowerCase();
    result = result.filter(m => m.author && m.author.toLowerCase() === author);
  }
  if (filters.tags && filters.tags.length > 0) {
    const tags = new Set(filters.tags.map(t => t.toLowerCase()));
    result = result.filter(m => m.tags && m.tags.some(t => tags.has(t.toLowerCase())));
  }
  if (filters.hasPortType) {
    if (!PORT_TYPES[filters.hasPortType]) throw new TypeError(`Invalid port type: ${filters.hasPortType}`);
    result = result.filter(m => m.ports && m.ports.some(p => p.type === filters.hasPortType));
  }
  return freeze(result.slice(0, BROWSER_LIMITS.maxResults));
}

export function searchModules(modules, query) {
  if (!Array.isArray(modules)) throw new TypeError('modules must be an array');
  if (typeof query !== 'string' || query.length > BROWSER_LIMITS.maxQueryLength) throw new TypeError('Invalid search query');
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return freeze(modules.slice(0, BROWSER_LIMITS.maxResults));
  const scored = modules.map(m => {
    const fields = [m.id, m.name, m.author, m.description, ...(m.tags || [])].filter(Boolean).join(' ').toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (fields.includes(term)) score++;
    }
    return { module: m, score };
  }).filter(r => r.score > 0);
  scored.sort((a, b) => b.score - a.score || a.module.name.localeCompare(b.module.name));
  return freeze(scored.slice(0, BROWSER_LIMITS.maxResults).map(r => r.module));
}

export function findCompatibleModules(modules, sourceModule, portId) {
  const port = sourceModule.ports.find(p => p.id === portId);
  if (!port) throw new TypeError(`Port ${portId} not found`);
  if (PORT_TYPES[port.type].direction !== 'out') throw new TypeError('Compatibility search is for output ports only');
  if (port.type === 'entrance') {
    const sourceIndex = SCALES.indexOf(sourceModule.scale);
    const targetScale = SCALES[sourceIndex + 1];
    if (!targetScale) return freeze([]);
    return freeze(modules.filter(m => m.scale === targetScale && m.id !== sourceModule.id).slice(0, BROWSER_LIMITS.maxResults));
  }
  return freeze(modules.filter(m => m.id !== sourceModule.id).slice(0, BROWSER_LIMITS.maxResults));
}

export function findCompatibleDefinitions(definitions, portType) {
  if (!PORT_TYPES[portType]) throw new TypeError(`Invalid port type: ${portType}`);
  if (PORT_TYPES[portType].direction !== 'in') throw new TypeError('Definition binding is for input ports only');
  const accepts = PORT_TYPES[portType].accepts;
  const result = Array.isArray(definitions) ? definitions : Object.values(definitions);
  return freeze(result.filter(d => d.type === accepts).slice(0, BROWSER_LIMITS.maxResults));
}

export function searchDefinitions(definitions, query) {
  const defs = Array.isArray(definitions) ? definitions : Object.values(definitions);
  if (typeof query !== 'string' || query.length > BROWSER_LIMITS.maxQueryLength) throw new TypeError('Invalid search query');
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return freeze(defs.slice(0, BROWSER_LIMITS.maxResults));
  const scored = defs.map(d => {
    const fields = [d.id, d.name, d.author, d.description, d.type].filter(Boolean).join(' ').toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (fields.includes(term)) score++;
    }
    return { definition: d, score };
  }).filter(r => r.score > 0);
  scored.sort((a, b) => b.score - a.score || a.definition.name.localeCompare(b.definition.name));
  return freeze(scored.slice(0, BROWSER_LIMITS.maxResults).map(r => r.definition));
}

export function summarizeAssembly(assembly) {
  const moduleCount = Object.keys(assembly.modules).length;
  const definitionCount = Object.keys(assembly.definitions).length;
  const byScale = {};
  for (const scale of SCALES) byScale[scale] = 0;
  let connectedPorts = 0;
  let totalPorts = 0;
  let boundPorts = 0;
  let totalInPorts = 0;
  for (const mod of Object.values(assembly.modules)) {
    byScale[mod.scale] = (byScale[mod.scale] || 0) + 1;
    for (const port of mod.ports) {
      const dir = PORT_TYPES[port.type].direction;
      if (dir === 'out') { totalPorts++; if (port.connectedTo) connectedPorts++; }
      if (dir === 'in') { totalInPorts++; if (assembly.bindings[`${mod.id}:${port.id}`]) boundPorts++; }
    }
  }
  return freeze({
    id: assembly.id, name: assembly.name,
    moduleCount, definitionCount, byScale,
    outPorts: { total: totalPorts, connected: connectedPorts },
    inPorts: { total: totalInPorts, bound: boundPorts }
  });
}
