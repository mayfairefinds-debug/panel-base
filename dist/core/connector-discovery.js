// Connector discovery: read-only projection of definitions and host status.
// Pure — no DOM, no credentials, no provider calls, no side effects.

import { connectorTools } from './connectors.js';

/**
 * Project connector definitions with optional host status into a frozen
 * discovery view. Each operation carries honest availability facts; consumers
 * decide what "ready" means in their context.
 *
 * @param {Array} definitions - Connector definition objects (from connectorDefinition)
 * @param {Object} statusMap - {connectorId: {connection, hostEnabled, disabledOperations, lastChecked}}
 * @returns {Array} Frozen array of projected connector views
 */
export function projectConnectors(definitions, statusMap = {}) {
  if (!Array.isArray(definitions)) throw new TypeError('definitions must be an array');
  if (statusMap === null || typeof statusMap !== 'object' || Array.isArray(statusMap)) throw new TypeError('statusMap must be a plain object');
  const seen = new Set();
  return Object.freeze(definitions.map(def => {
    if (!def?.id || typeof def.id !== 'string') throw new TypeError('Each definition needs a string id');
    if (!def.title || typeof def.title !== 'string') throw new TypeError('Each definition needs a string title');
    if (!Array.isArray(def.operations)) throw new TypeError('Each definition needs an operations array');
    if (seen.has(def.id)) throw new TypeError('Duplicate connector id: ' + def.id);
    seen.add(def.id);
    const cs = statusMap[def.id];
    const connection = cs?.connection === 'connected' ? 'connected'
      : cs?.connection === 'disconnected' ? 'disconnected' : 'unknown';
    const hostEnabled = cs?.hostEnabled !== false;
    const disabledOps = new Set(Array.isArray(cs?.disabledOperations) ? cs.disabledOperations : []);
    const lastChecked = typeof cs?.lastChecked === 'string' ? cs.lastChecked : null;

    const operations = Object.freeze(def.operations.map(op => {
      const enabled = hostEnabled && !disabledOps.has(op.id);
      const connected = connection === 'connected';
      return Object.freeze({
        id: op.id,
        title: op.title,
        description: op.description,
        effect: op.effect,
        inputSchema: op.inputSchema,
        outputSchema: op.outputSchema,
        implemented: true,
        connected,
        enabled,
      });
    }));

    return Object.freeze({
      id: def.id,
      title: def.title,
      connection,
      hostEnabled,
      lastChecked,
      operationCount: operations.length,
      readCount: operations.filter(o => o.effect === 'read').length,
      writeCount: operations.filter(o => o.effect === 'write').length,
      operations,
    });
  }));
}

/**
 * Search across projected connectors for operations matching a query.
 * Returns matches scored by term frequency, with connector identity attached.
 */
export function searchOperations(projected, query) {
  if (!Array.isArray(projected)) throw new TypeError('projected must be an array');
  if (typeof query !== 'string' || !query.trim()) return [];
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const results = [];
  for (const connector of projected) {
    for (const op of connector.operations) {
      const text = `${op.id} ${op.title} ${op.description}`.toLowerCase();
      const score = terms.reduce((s, t) => s + (text.includes(t) ? 1 : 0), 0);
      if (score > 0) results.push(Object.freeze({
        connectorId: connector.id, connectorTitle: connector.title,
        ...op, score,
      }));
    }
  }
  return Object.freeze(results.sort((a, b) => b.score - a.score));
}

/**
 * Derive AI tool descriptors from a projected connector, using the same
 * connectorTools projection that the existing executor uses. This ensures
 * UI/descriptor agreement: both derive from the same definition.
 */
export function projectedTools(definition, projected) {
  if (!projected) return [];
  const enabledOps = projected.operations
    .filter(op => op.enabled)
    .map(op => op.id);
  return connectorTools(definition, enabledOps);
}
