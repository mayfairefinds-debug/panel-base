// Local publishing: portable package format for modules, definitions and assemblies.
// Contract: docs/MODULAR-WORLD-ASSEMBLY.md

import { gameModule, deserializeModule, SCALES } from './game-module.js';
import { createAssembly, addModule, addDefinition, wirePort, bindPort, DEFINITION_TYPES } from './game-assembly.js';

const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const object = (value, keys, name) => { if (!value || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Object.keys(value).some(key => !keys.includes(key))) throw new TypeError(`Invalid ${name}`); };
const text = (value, name, max = 200, optional = false) => { if (optional && (value === null || value === undefined)) return null; if (typeof value !== 'string' || value.length > max || !value.trim()) throw new TypeError(`Invalid ${name}`); return value; };

export const PACKAGE_FORMAT = Object.freeze({ version: '1.0.0', kind: { module: 'module', definition: 'definition', assembly: 'assembly' } });

export function exportModule(module) {
  return freeze({
    format: PACKAGE_FORMAT.version,
    kind: 'module',
    exportedAt: new Date().toISOString(),
    module: JSON.parse(JSON.stringify(module))
  });
}

export function exportDefinition(definition) {
  return freeze({
    format: PACKAGE_FORMAT.version,
    kind: 'definition',
    exportedAt: new Date().toISOString(),
    definition: JSON.parse(JSON.stringify(definition))
  });
}

export function exportAssembly(assembly) {
  return freeze({
    format: PACKAGE_FORMAT.version,
    kind: 'assembly',
    exportedAt: new Date().toISOString(),
    assembly: {
      id: assembly.id,
      name: assembly.name,
      author: assembly.author,
      description: assembly.description
    },
    modules: Object.values(assembly.modules).map(m => JSON.parse(JSON.stringify(m))),
    definitions: Object.values(assembly.definitions).map(d => JSON.parse(JSON.stringify(d))),
    bindings: JSON.parse(JSON.stringify(assembly.bindings))
  });
}

export function serializePackage(pkg) {
  return JSON.stringify(pkg, null, 2);
}

export function importPackage(json) {
  const raw = typeof json === 'string' ? JSON.parse(json) : json;
  if (!raw || typeof raw !== 'object') throw new TypeError('Invalid package');
  const format = text(raw.format, 'package format', 20);
  if (!format.startsWith('1.')) throw new TypeError(`Unsupported package format: ${format}`);
  const kind = text(raw.kind, 'package kind', 20);
  if (!['module', 'definition', 'assembly'].includes(kind)) throw new TypeError(`Unknown package kind: ${kind}`);
  if (kind === 'module') return importModulePackage(raw);
  if (kind === 'definition') return importDefinitionPackage(raw);
  return importAssemblyPackage(raw);
}

function importModulePackage(raw) {
  if (!raw.module) throw new TypeError('Module package missing module data');
  const module = deserializeModule(raw.module);
  return freeze({ kind: 'module', module });
}

function importDefinitionPackage(raw) {
  if (!raw.definition) throw new TypeError('Definition package missing definition data');
  const def = raw.definition;
  object(def, ['id', 'type', 'name', 'author', 'description', 'properties'], 'imported definition');
  if (!DEFINITION_TYPES.includes(def.type)) throw new TypeError(`Invalid definition type: ${def.type}`);
  return freeze({ kind: 'definition', definition: freeze(JSON.parse(JSON.stringify(def))) });
}

function importAssemblyPackage(raw) {
  if (!raw.assembly) throw new TypeError('Assembly package missing assembly data');
  if (!Array.isArray(raw.modules)) throw new TypeError('Assembly package missing modules array');
  let assembly = createAssembly(raw.assembly);
  for (const modData of raw.modules) {
    const module = deserializeModule(modData);
    assembly = addModule(assembly, module);
  }
  if (Array.isArray(raw.definitions)) {
    for (const defData of raw.definitions) {
      assembly = addDefinition(assembly, defData);
    }
  }
  if (raw.bindings && typeof raw.bindings === 'object') {
    for (const [key, defId] of Object.entries(raw.bindings)) {
      const [moduleId, portId] = key.split(':');
      if (assembly.modules[moduleId] && assembly.definitions[defId]) {
        try { assembly = bindPort(assembly, moduleId, portId, defId); } catch { /* skip invalid bindings on import */ }
      }
    }
  }
  return freeze({ kind: 'assembly', assembly });
}

export function validatePackageJSON(json) {
  try {
    importPackage(json);
    return { valid: true, error: null };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}
