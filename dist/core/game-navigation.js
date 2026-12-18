// Scale-based layer navigation through assembly entrance ports. Pure data; no DOM.
// Contract: docs/MODULAR-WORLD-ASSEMBLY.md

import { SCALES, PORT_TYPES } from './game-module.js';

const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };

export function createContext(assembly, moduleId) {
  const module = assembly.modules[moduleId];
  if (!module) throw new TypeError(`Module ${moduleId} not in assembly`);
  return freeze({ assemblyId: assembly.id, path: [moduleId], current: moduleId });
}

export function navigateIn(context, assembly, portId) {
  const module = assembly.modules[context.current];
  if (!module) throw new TypeError(`Current module ${context.current} not in assembly`);
  const port = module.ports.find(p => p.id === portId);
  if (!port) throw new TypeError(`Port ${portId} not found`);
  if (port.type !== 'entrance') throw new TypeError(`Port ${portId} is not an entrance`);
  if (!port.connectedTo) throw new TypeError(`Entrance ${portId} is not connected`);
  const target = assembly.modules[port.connectedTo];
  if (!target) throw new TypeError(`Target module ${port.connectedTo} not in assembly`);
  return freeze({ assemblyId: context.assemblyId, path: [...context.path, port.connectedTo], current: port.connectedTo });
}

export function navigateOut(context) {
  if (context.path.length <= 1) throw new TypeError('Already at the root module');
  const newPath = context.path.slice(0, -1);
  return freeze({ assemblyId: context.assemblyId, path: newPath, current: newPath[newPath.length - 1] });
}

export function canNavigateOut(context) {
  return context.path.length > 1;
}

export function getBreadcrumbs(context, assembly) {
  return freeze(context.path.map(moduleId => {
    const mod = assembly.modules[moduleId];
    return { moduleId, name: mod ? mod.name : moduleId, scale: mod ? mod.scale : null };
  }));
}

export function getAvailableEntrances(context, assembly) {
  const module = assembly.modules[context.current];
  if (!module) return freeze([]);
  return freeze(module.ports
    .filter(p => p.type === 'entrance' && p.connectedTo && assembly.modules[p.connectedTo])
    .map(p => {
      const target = assembly.modules[p.connectedTo];
      return { portId: p.id, label: p.label, targetModuleId: p.connectedTo, targetName: target.name, targetScale: target.scale };
    }));
}

export function getCurrentModule(context, assembly) {
  return assembly.modules[context.current] ?? null;
}

export function getCurrentScale(context, assembly) {
  const module = assembly.modules[context.current];
  return module ? module.scale : null;
}

export function findParentModules(assembly, moduleId) {
  const parents = [];
  for (const [mid, mod] of Object.entries(assembly.modules)) {
    for (const port of mod.ports) {
      if (port.type === 'entrance' && port.connectedTo === moduleId) {
        parents.push({ moduleId: mid, portId: port.id, label: port.label });
      }
    }
  }
  return freeze(parents);
}

export function getScaleDepth(context, assembly) {
  const module = assembly.modules[context.current];
  if (!module) return -1;
  return SCALES.indexOf(module.scale);
}

export function canNavigateDeeper(context, assembly) {
  const module = assembly.modules[context.current];
  if (!module) return false;
  const scaleIndex = SCALES.indexOf(module.scale);
  if (scaleIndex >= SCALES.length - 1) return false;
  return module.ports.some(p => p.type === 'entrance' && p.connectedTo && assembly.modules[p.connectedTo]);
}
