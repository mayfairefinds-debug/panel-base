/** Bounded copied JSON at the connector boundary; never executable configuration. */
export function connectorData(value, { maxBytes = 1_000_000 } = {}) {
  if (!Number.isInteger(maxBytes) || maxBytes < 1 || maxBytes > 10_000_000) throw new TypeError('Invalid connector payload limit');
  const seen = new WeakSet();
  let nodes = 0, characters = 0;
  function copy(item, depth) {
    if (++nodes > 10_000 || depth > 32) throw new TypeError('Connector data exceeds structural limits');
    if (item === null || typeof item === 'boolean') return item;
    if (typeof item === 'number' && Number.isFinite(item)) return item;
    if (typeof item === 'string') {
      characters += item.length;
      if (characters > maxBytes) throw new TypeError('Connector payload is too large');
      return item;
    }
    if (!item || typeof item !== 'object' || seen.has(item)) throw new TypeError('Connector values must be acyclic JSON data');
    if (!Array.isArray(item) && ![Object.prototype, null].includes(Object.getPrototypeOf(item))) throw new TypeError('Connector values must be plain JSON records');
    seen.add(item);
    const keys = Object.keys(item);
    if (keys.length > 10_000 || Array.isArray(item) && item.length > 10_000) throw new TypeError('Connector collection is too large');
    const entries = keys.map(key => {
      characters += key.length;
      if (characters > maxBytes) throw new TypeError('Connector payload is too large');
      const property = Object.getOwnPropertyDescriptor(item, key);
      if (!Object.hasOwn(property, 'value')) throw new TypeError('Connector data cannot contain accessors');
      return [key, copy(property.value, depth + 1)];
    });
    // Reject sparse arrays and non-index properties rather than silently changing their meaning.
    if (Array.isArray(item) && (entries.length !== item.length || keys.some((key, index) => key !== String(index)))) throw new TypeError('Connector arrays must contain consecutive values');
    const result = Array.isArray(item) ? entries.map(([, child]) => child) : Object.fromEntries(entries);
    seen.delete(item);
    return Object.freeze(result);
  }
  const snapshot = copy(value, 0);
  if (new TextEncoder().encode(JSON.stringify(snapshot)).length > maxBytes) throw new TypeError('Connector payload is too large');
  return snapshot;
}

export function connectorId(value) {
  if (typeof value !== 'string' || !/^[a-z][a-z0-9_-]{0,63}$/.test(value) || ['constructor', 'prototype', '__proto__'].includes(value)) throw new TypeError('Invalid connector or operation ID');
  return value;
}
function text(value, limit) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) throw new TypeError('Invalid connector text');
  return value;
}

/** Provider-neutral public metadata. Credentials and executable handlers live elsewhere. */
export function connectorDefinition(value) {
  const source = connectorData(value);
  if (!source || !Array.isArray(source.operations) || !source.operations.length || source.operations.length > 100) throw new TypeError('A connector needs 1–100 operations');
  const ids = new Set();
  const operations = source.operations.map(operation => {
    const id = connectorId(operation.id);
    if (ids.has(id) || !['read', 'write'].includes(operation.effect)) throw new TypeError('Duplicate operation or invalid effect');
    ids.add(id);
    if (operation.inputSchema?.type !== 'object' || operation.outputSchema?.type !== 'object') throw new TypeError('Operations require object input and output schemas');
    return Object.freeze({ id, title: text(operation.title, 200), description: text(operation.description, 4000), effect: operation.effect, inputSchema: operation.inputSchema, outputSchema: operation.outputSchema });
  });
  return Object.freeze({ id: connectorId(source.id), title: text(source.title, 200), operations: Object.freeze(operations) });
}

/** Internal descriptors for an AI host; this is not an MCP transport implementation. */
export function connectorTools(definition, allowedOperations) {
  return Object.freeze(definition.operations.filter(operation => allowedOperations.includes(operation.id)).map(operation => Object.freeze({
    name: operation.id, title: operation.title, description: operation.description,
    inputSchema: operation.inputSchema, outputSchema: operation.outputSchema,
    annotations: Object.freeze({ readOnlyHint: operation.effect === 'read', destructiveHint: operation.effect === 'write' }),
  })));
}
