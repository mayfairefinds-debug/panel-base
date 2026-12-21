// Module format for modular world assembly. Pure validation/copy/freeze; no I/O or DOM.
// Contract: docs/MODULAR-WORLD-ASSEMBLY.md

const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const object = (value, keys, name) => { if (!value || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Object.keys(value).some(key => !keys.includes(key))) throw new TypeError(`Invalid ${name}`); };
const text = (value, name, max = 200, optional = false) => { if (optional && (value === null || value === undefined)) return null; if (typeof value !== 'string' || value.length > max || !value.trim()) throw new TypeError(`Invalid ${name}`); return value; };
const id = (value, name = 'id') => { const result = text(value, name, 128); if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(result)) throw new TypeError(`${name} must be alphanumeric with dots, hyphens or underscores`); return result; };

export const SCALES = Object.freeze(['world', 'region', 'area', 'interior']);

export const PORT_TYPES = Object.freeze({
  entrance: { direction: 'out', accepts: 'interior', label: 'Entrance to another module' },
  'npc-slot': { direction: 'in', accepts: 'character', label: 'NPC character slot' },
  'dialogue-hook': { direction: 'in', accepts: 'dialogue', label: 'Conversation set' },
  trigger: { direction: 'out', accepts: 'action', label: 'Event trigger' },
  'spawn-point': { direction: 'in', accepts: 'creature', label: 'Entity spawn location' },
  'resource-node': { direction: 'in', accepts: 'resource', label: 'Gatherable resource' }
});

export const MODULE_LIMITS = Object.freeze({
  maxPorts: 64,
  maxEntities: 512,
  maxRules: 128,
  maxTiles: 4096,
  maxGridWidth: 256,
  maxGridHeight: 256,
  maxTags: 16,
  maxNameLength: 120,
  maxDescriptionLength: 1000,
  maxLabelLength: 80
});

function validatePosition(pos, name) {
  object(pos, ['x', 'y'], name);
  if (!Number.isSafeInteger(pos.x) || !Number.isSafeInteger(pos.y)) throw new TypeError(`${name} requires integer coordinates`);
  if (pos.x < 0 || pos.y < 0) throw new TypeError(`${name} coordinates must be non-negative`);
  return { x: pos.x, y: pos.y };
}

function validatePort(port) {
  object(port, ['id', 'type', 'position', 'label', 'connectedTo'], 'port');
  const portId = id(port.id, 'port id');
  const type = text(port.type, 'port type', 32);
  if (!PORT_TYPES[type]) throw new TypeError(`Unknown port type: ${type}`);
  const position = validatePosition(port.position, 'port position');
  const label = text(port.label, 'port label', MODULE_LIMITS.maxLabelLength, true);
  const connectedTo = port.connectedTo == null ? null : id(port.connectedTo, 'connected module id');
  return { id: portId, type, position, label, connectedTo };
}

function validateEntity(entity) {
  object(entity, ['id', 'type', 'position', 'label', 'properties'], 'entity');
  const entityId = id(entity.id, 'entity id');
  const type = text(entity.type, 'entity type', 64);
  const position = validatePosition(entity.position, 'entity position');
  const label = text(entity.label, 'entity label', MODULE_LIMITS.maxLabelLength, true);
  const properties = entity.properties == null ? {} : validateProperties(entity.properties);
  return { id: entityId, type, position, label, properties };
}

function validateProperties(props) {
  if (!props || ![Object.prototype, null].includes(Object.getPrototypeOf(props))) throw new TypeError('Invalid properties');
  const keys = Object.keys(props);
  if (keys.length > 64) throw new TypeError('Use at most 64 entity properties');
  const result = {};
  for (const key of keys) {
    if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(key) || key.length > 64) throw new TypeError('Invalid property key');
    const value = props[key];
    if (value !== null && typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') throw new TypeError('Property values must be string, number, boolean or null');
    if (typeof value === 'string' && value.length > 2000) throw new TypeError('Property string value too long');
    if (typeof value === 'number' && !Number.isFinite(value)) throw new TypeError('Property numbers must be finite');
    result[key] = value;
  }
  return result;
}

function validateRule(rule) {
  object(rule, ['id', 'type', 'scope', 'label', 'properties'], 'rule');
  const ruleId = id(rule.id, 'rule id');
  const type = text(rule.type, 'rule type', 64);
  const scope = text(rule.scope, 'rule scope', 64, true);
  const label = text(rule.label, 'rule label', MODULE_LIMITS.maxLabelLength, true);
  const properties = rule.properties == null ? {} : validateProperties(rule.properties);
  return { id: ruleId, type, scope, label, properties };
}

function validateTile(tile) {
  object(tile, ['x', 'y', 'bankId', 'layer', 'passable'], 'tile');
  if (!Number.isSafeInteger(tile.x) || !Number.isSafeInteger(tile.y)) throw new TypeError('Tile requires integer coordinates');
  if (tile.x < 0 || tile.y < 0) throw new TypeError('Tile coordinates must be non-negative');
  const bankId = text(tile.bankId, 'tile bank id', 128);
  const layer = text(tile.layer, 'tile layer', 32, true);
  const passable = tile.passable == null ? true : tile.passable;
  if (typeof passable !== 'boolean') throw new TypeError('Tile passable must be boolean');
  return { x: tile.x, y: tile.y, bankId, layer, passable };
}

function validateGrid(grid) {
  if (grid == null) return null;
  object(grid, ['width', 'height'], 'grid');
  if (!Number.isSafeInteger(grid.width) || grid.width < 1 || grid.width > MODULE_LIMITS.maxGridWidth) throw new TypeError(`Grid width must be 1–${MODULE_LIMITS.maxGridWidth}`);
  if (!Number.isSafeInteger(grid.height) || grid.height < 1 || grid.height > MODULE_LIMITS.maxGridHeight) throw new TypeError(`Grid height must be 1–${MODULE_LIMITS.maxGridHeight}`);
  return { width: grid.width, height: grid.height };
}

export function gameModule(input) {
  object(input, ['id', 'name', 'author', 'description', 'scale', 'tags', 'version', 'grid', 'tiles', 'entities', 'ports', 'rules'], 'module');

  const moduleId = id(input.id, 'module id');
  const name = text(input.name, 'module name', MODULE_LIMITS.maxNameLength);
  const author = text(input.author, 'author', 200, true);
  const description = text(input.description, 'description', MODULE_LIMITS.maxDescriptionLength, true);

  const scale = text(input.scale, 'scale');
  if (!SCALES.includes(scale)) throw new TypeError(`Scale must be one of: ${SCALES.join(', ')}`);

  const tags = input.tags == null ? [] : input.tags;
  if (!Array.isArray(tags) || tags.length > MODULE_LIMITS.maxTags) throw new TypeError(`Use at most ${MODULE_LIMITS.maxTags} tags`);
  const validTags = tags.map(tag => text(tag, 'tag', 40));

  const version = input.version == null ? null : text(input.version, 'version', 40);
  const grid = validateGrid(input.grid);

  const tiles = input.tiles == null ? [] : input.tiles;
  if (!Array.isArray(tiles) || tiles.length > MODULE_LIMITS.maxTiles) throw new TypeError(`Use at most ${MODULE_LIMITS.maxTiles} tiles`);
  if (grid) {
    for (const tile of tiles) {
      if (tile.x >= grid.width || tile.y >= grid.height) throw new TypeError('Tile position exceeds grid dimensions');
    }
  }
  const validTiles = tiles.map(validateTile);

  const entities = input.entities == null ? [] : input.entities;
  if (!Array.isArray(entities) || entities.length > MODULE_LIMITS.maxEntities) throw new TypeError(`Use at most ${MODULE_LIMITS.maxEntities} entities`);
  const entityIds = new Set();
  const validEntities = entities.map(entity => {
    const result = validateEntity(entity);
    if (entityIds.has(result.id)) throw new TypeError('Duplicate entity ID');
    entityIds.add(result.id);
    if (grid && (result.position.x >= grid.width || result.position.y >= grid.height)) throw new TypeError('Entity position exceeds grid dimensions');
    return result;
  });

  const ports = input.ports == null ? [] : input.ports;
  if (!Array.isArray(ports) || ports.length > MODULE_LIMITS.maxPorts) throw new TypeError(`Use at most ${MODULE_LIMITS.maxPorts} ports`);
  const portIds = new Set();
  const validPorts = ports.map(port => {
    const result = validatePort(port);
    if (portIds.has(result.id)) throw new TypeError('Duplicate port ID');
    portIds.add(result.id);
    if (grid && (result.position.x >= grid.width || result.position.y >= grid.height)) throw new TypeError('Port position exceeds grid dimensions');
    return result;
  });

  const rules = input.rules == null ? [] : input.rules;
  if (!Array.isArray(rules) || rules.length > MODULE_LIMITS.maxRules) throw new TypeError(`Use at most ${MODULE_LIMITS.maxRules} rules`);
  const ruleIds = new Set();
  const validRules = rules.map(rule => {
    const result = validateRule(rule);
    if (ruleIds.has(result.id)) throw new TypeError('Duplicate rule ID');
    ruleIds.add(result.id);
    return result;
  });

  return freeze({ id: moduleId, name, author, description, scale, tags: validTags, version, grid, tiles: validTiles, entities: validEntities, ports: validPorts, rules: validRules });
}

export function connectPort(module, portId, targetModuleId) {
  const port = module.ports.find(p => p.id === portId);
  if (!port) throw new TypeError(`Port ${portId} not found`);
  if (PORT_TYPES[port.type].direction !== 'out') throw new TypeError(`Port ${portId} is an input port and cannot connect to a module`);
  if (targetModuleId === module.id) throw new TypeError('A module cannot connect to itself');
  const targetId = targetModuleId == null ? null : id(targetModuleId, 'target module id');
  const updated = { ...port, connectedTo: targetId };
  return freeze({
    ...module,
    ports: module.ports.map(p => p.id === portId ? updated : p)
  });
}

export function disconnectPort(module, portId) {
  return connectPort(module, portId, null);
}

export function validateConnection(sourceModule, portId, targetModule) {
  const port = sourceModule.ports.find(p => p.id === portId);
  if (!port) return { valid: false, reason: 'Port not found' };
  const portType = PORT_TYPES[port.type];
  if (portType.direction !== 'out') return { valid: false, reason: 'Input ports do not connect to modules' };
  if (targetModule.id === sourceModule.id) return { valid: false, reason: 'Cannot connect a module to itself' };
  if (port.type === 'entrance') {
    const sourceIndex = SCALES.indexOf(sourceModule.scale);
    const targetIndex = SCALES.indexOf(targetModule.scale);
    if (targetIndex !== sourceIndex + 1) return { valid: false, reason: `Entrance from ${sourceModule.scale} must connect to ${SCALES[sourceIndex + 1] ?? 'nothing'}, not ${targetModule.scale}` };
  }
  return { valid: true, reason: null };
}

export function serializeModule(module) {
  return JSON.stringify(module, null, 2);
}

export function deserializeModule(json) {
  const raw = typeof json === 'string' ? JSON.parse(json) : json;
  return gameModule(raw);
}
