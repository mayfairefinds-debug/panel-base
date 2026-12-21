// Multi-module assembly graph. Pure validation/copy/freeze; no I/O or DOM.
// Contract: docs/MODULAR-WORLD-ASSEMBLY.md

import { gameModule, validateConnection, connectPort, disconnectPort, SCALES, PORT_TYPES, MODULE_LIMITS } from './game-module.js';

const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const object = (value, keys, name) => { if (!value || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Object.keys(value).some(key => !keys.includes(key))) throw new TypeError(`Invalid ${name}`); };
const text = (value, name, max = 200, optional = false) => { if (optional && (value === null || value === undefined)) return null; if (typeof value !== 'string' || value.length > max || !value.trim()) throw new TypeError(`Invalid ${name}`); return value; };
const id = (value, name = 'id') => { const result = text(value, name, 128); if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(result)) throw new TypeError(`${name} must be alphanumeric with dots, hyphens or underscores`); return result; };

export const ASSEMBLY_LIMITS = Object.freeze({
  maxModules: 256,
  maxDefinitions: 512,
  maxNameLength: 120,
  maxDescriptionLength: 1000
});

export const DEFINITION_TYPES = Object.freeze(['character', 'dialogue', 'creature', 'resource', 'action']);

function validateDefinition(def) {
  object(def, ['id', 'type', 'name', 'author', 'description', 'properties'], 'definition');
  const defId = id(def.id, 'definition id');
  const type = text(def.type, 'definition type', 32);
  if (!DEFINITION_TYPES.includes(type)) throw new TypeError(`Definition type must be one of: ${DEFINITION_TYPES.join(', ')}`);
  const name = text(def.name, 'definition name', ASSEMBLY_LIMITS.maxNameLength);
  const author = text(def.author, 'definition author', 200, true);
  const description = text(def.description, 'definition description', ASSEMBLY_LIMITS.maxDescriptionLength, true);
  const properties = def.properties == null ? {} : validateDefProperties(def.properties);
  return { id: defId, type, name, author, description, properties };
}

function validateDefProperties(props) {
  if (!props || ![Object.prototype, null].includes(Object.getPrototypeOf(props))) throw new TypeError('Invalid definition properties');
  const keys = Object.keys(props);
  if (keys.length > 64) throw new TypeError('Use at most 64 definition properties');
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

export function createAssembly(input) {
  object(input, ['id', 'name', 'author', 'description'], 'assembly');
  const assemblyId = id(input.id, 'assembly id');
  const name = text(input.name, 'assembly name', ASSEMBLY_LIMITS.maxNameLength);
  const author = text(input.author, 'assembly author', 200, true);
  const description = text(input.description, 'assembly description', ASSEMBLY_LIMITS.maxDescriptionLength, true);
  return freeze({ id: assemblyId, name, author, description, modules: {}, definitions: {}, bindings: {} });
}

export function addModule(assembly, moduleInput) {
  const module = moduleInput.ports !== undefined ? moduleInput : gameModule(moduleInput);
  if (Object.keys(assembly.modules).length >= ASSEMBLY_LIMITS.maxModules) throw new TypeError(`Assembly supports at most ${ASSEMBLY_LIMITS.maxModules} modules`);
  if (assembly.modules[module.id]) throw new TypeError(`Module ${module.id} already in assembly`);
  return freeze({ ...assembly, modules: { ...assembly.modules, [module.id]: module } });
}

export function removeModule(assembly, moduleId) {
  if (!assembly.modules[moduleId]) throw new TypeError(`Module ${moduleId} not in assembly`);
  const remaining = { ...assembly.modules };
  delete remaining[moduleId];
  const updatedModules = {};
  for (const [mid, mod] of Object.entries(remaining)) {
    const needsUpdate = mod.ports.some(p => p.connectedTo === moduleId);
    if (needsUpdate) {
      const cleaned = { ...mod, ports: mod.ports.map(p => p.connectedTo === moduleId ? { ...p, connectedTo: null } : p) };
      updatedModules[mid] = cleaned;
    } else {
      updatedModules[mid] = mod;
    }
  }
  const updatedBindings = { ...assembly.bindings };
  for (const key of Object.keys(updatedBindings)) {
    if (key.startsWith(moduleId + ':')) delete updatedBindings[key];
  }
  return freeze({ ...assembly, modules: updatedModules, bindings: updatedBindings });
}

export function replaceModule(assembly, moduleInput) {
  const module = moduleInput.ports !== undefined ? moduleInput : gameModule(moduleInput);
  if (!assembly.modules[module.id]) throw new TypeError(`Module ${module.id} not in assembly`);
  return freeze({ ...assembly, modules: { ...assembly.modules, [module.id]: module } });
}

export function addDefinition(assembly, defInput) {
  const def = validateDefinition(defInput);
  if (Object.keys(assembly.definitions).length >= ASSEMBLY_LIMITS.maxDefinitions) throw new TypeError(`Assembly supports at most ${ASSEMBLY_LIMITS.maxDefinitions} definitions`);
  if (assembly.definitions[def.id]) throw new TypeError(`Definition ${def.id} already in assembly`);
  return freeze({ ...assembly, definitions: { ...assembly.definitions, [def.id]: def } });
}

export function removeDefinition(assembly, defId) {
  if (!assembly.definitions[defId]) throw new TypeError(`Definition ${defId} not in assembly`);
  const remaining = { ...assembly.definitions };
  delete remaining[defId];
  const updatedBindings = { ...assembly.bindings };
  for (const [key, value] of Object.entries(updatedBindings)) {
    if (value === defId) delete updatedBindings[key];
  }
  return freeze({ ...assembly, definitions: remaining, bindings: updatedBindings });
}

export function wirePort(assembly, moduleId, portId, targetModuleId) {
  const source = assembly.modules[moduleId];
  if (!source) throw new TypeError(`Module ${moduleId} not in assembly`);
  const target = assembly.modules[targetModuleId];
  if (!target) throw new TypeError(`Module ${targetModuleId} not in assembly`);
  const check = validateConnection(source, portId, target);
  if (!check.valid) throw new TypeError(check.reason);
  const updated = connectPort(source, portId, targetModuleId);
  return freeze({ ...assembly, modules: { ...assembly.modules, [moduleId]: updated } });
}

export function unwirePort(assembly, moduleId, portId) {
  const source = assembly.modules[moduleId];
  if (!source) throw new TypeError(`Module ${moduleId} not in assembly`);
  const updated = disconnectPort(source, portId);
  return freeze({ ...assembly, modules: { ...assembly.modules, [moduleId]: updated } });
}

export function bindPort(assembly, moduleId, portId, definitionId) {
  const module = assembly.modules[moduleId];
  if (!module) throw new TypeError(`Module ${moduleId} not in assembly`);
  const port = module.ports.find(p => p.id === portId);
  if (!port) throw new TypeError(`Port ${portId} not found on module ${moduleId}`);
  if (PORT_TYPES[port.type].direction !== 'in') throw new TypeError(`Port ${portId} is an output port; use wirePort for module-to-module connections`);
  const def = assembly.definitions[definitionId];
  if (!def) throw new TypeError(`Definition ${definitionId} not in assembly`);
  const expected = PORT_TYPES[port.type].accepts;
  if (def.type !== expected) throw new TypeError(`Port ${portId} accepts ${expected}, not ${def.type}`);
  const key = `${moduleId}:${portId}`;
  return freeze({ ...assembly, bindings: { ...assembly.bindings, [key]: definitionId } });
}

export function unbindPort(assembly, moduleId, portId) {
  const key = `${moduleId}:${portId}`;
  if (!assembly.bindings[key]) throw new TypeError(`No binding for ${key}`);
  const updated = { ...assembly.bindings };
  delete updated[key];
  return freeze({ ...assembly, bindings: updated });
}

export function getConnections(assembly, moduleId) {
  const module = assembly.modules[moduleId];
  if (!module) throw new TypeError(`Module ${moduleId} not in assembly`);
  const outgoing = [];
  const incoming = [];
  for (const port of module.ports) {
    if (PORT_TYPES[port.type].direction === 'out' && port.connectedTo) {
      outgoing.push({ portId: port.id, type: port.type, targetModuleId: port.connectedTo });
    }
    const key = `${moduleId}:${port.id}`;
    if (assembly.bindings[key]) {
      incoming.push({ portId: port.id, type: port.type, definitionId: assembly.bindings[key] });
    }
  }
  const inbound = [];
  for (const [mid, mod] of Object.entries(assembly.modules)) {
    if (mid === moduleId) continue;
    for (const port of mod.ports) {
      if (port.connectedTo === moduleId) {
        inbound.push({ moduleId: mid, portId: port.id, type: port.type });
      }
    }
  }
  return freeze({ outgoing, incoming, inbound });
}

export function resolvePort(assembly, moduleId, portId) {
  const module = assembly.modules[moduleId];
  if (!module) throw new TypeError(`Module ${moduleId} not in assembly`);
  const port = module.ports.find(p => p.id === portId);
  if (!port) throw new TypeError(`Port ${portId} not found`);
  if (PORT_TYPES[port.type].direction === 'out') {
    return port.connectedTo ? { kind: 'module', target: assembly.modules[port.connectedTo] ?? null } : { kind: 'module', target: null };
  }
  const key = `${moduleId}:${portId}`;
  const defId = assembly.bindings[key];
  return defId ? { kind: 'definition', target: assembly.definitions[defId] ?? null } : { kind: 'definition', target: null };
}

export function validateAssembly(assembly) {
  const issues = [];
  for (const [moduleId, module] of Object.entries(assembly.modules)) {
    for (const port of module.ports) {
      if (PORT_TYPES[port.type].direction === 'out' && port.connectedTo) {
        if (!assembly.modules[port.connectedTo]) {
          issues.push({ moduleId, portId: port.id, issue: 'dangling', detail: `Target module ${port.connectedTo} not in assembly` });
        } else {
          const check = validateConnection(module, port.id, assembly.modules[port.connectedTo]);
          if (!check.valid) issues.push({ moduleId, portId: port.id, issue: 'incompatible', detail: check.reason });
        }
      }
      const key = `${moduleId}:${port.id}`;
      if (assembly.bindings[key] && !assembly.definitions[assembly.bindings[key]]) {
        issues.push({ moduleId, portId: port.id, issue: 'dangling', detail: `Definition ${assembly.bindings[key]} not in assembly` });
      }
    }
  }
  const visited = new Set();
  for (const moduleId of Object.keys(assembly.modules)) {
    if (visited.has(moduleId)) continue;
    const path = new Set();
    const stack = [moduleId];
    while (stack.length) {
      const current = stack.pop();
      if (path.has(current)) { issues.push({ moduleId, portId: null, issue: 'cycle', detail: `Entrance cycle detected involving ${current}` }); break; }
      path.add(current);
      visited.add(current);
      const mod = assembly.modules[current];
      if (!mod) continue;
      for (const port of mod.ports) {
        if (port.type === 'entrance' && port.connectedTo && assembly.modules[port.connectedTo]) {
          stack.push(port.connectedTo);
        }
      }
    }
  }
  return freeze(issues);
}

export function getModulesByScale(assembly, scale) {
  if (!SCALES.includes(scale)) throw new TypeError(`Invalid scale: ${scale}`);
  return freeze(Object.values(assembly.modules).filter(m => m.scale === scale));
}

export function findUnconnectedPorts(assembly) {
  const unconnected = [];
  for (const [moduleId, module] of Object.entries(assembly.modules)) {
    for (const port of module.ports) {
      const dir = PORT_TYPES[port.type].direction;
      if (dir === 'out' && !port.connectedTo) {
        unconnected.push({ moduleId, portId: port.id, type: port.type, direction: dir });
      } else if (dir === 'in' && !assembly.bindings[`${moduleId}:${port.id}`]) {
        unconnected.push({ moduleId, portId: port.id, type: port.type, direction: dir });
      }
    }
  }
  return freeze(unconnected);
}
