// Workspace commands: typed outcomes, explicit targets, stale-revision rejection.
// Pure — no DOM, no storage. The host interface bridges to the live workspace.

export const OUTCOMES = Object.freeze({
  APPLIED: 'applied',
  UNCHANGED: 'unchanged',
  REJECTED: 'rejected',
  FAILED: 'failed',
});

function result(status, reason, detail) {
  return Object.freeze({ status, reason: reason || null, ...detail });
}

function validateHost(host) {
  if (!host || typeof host !== 'object') throw new TypeError('host is required');
  for (const method of ['hasSpace', 'activeSpace', 'isRestoring', 'revision'])
    if (typeof host[method] !== 'function') throw new TypeError('host.' + method + ' is required');
}

function checkRevision(host, expected) {
  if (expected !== undefined && host.revision() !== expected)
    return result(OUTCOMES.REJECTED, 'stale revision: expected ' + expected + ', current ' + host.revision());
  return null;
}

export function switchSpace(host, targetId, { expectedRevision } = {}) {
  validateHost(host);
  if (typeof targetId !== 'string' || !targetId) return result(OUTCOMES.REJECTED, 'target must be a non-empty string');
  if (!host.hasSpace(targetId)) return result(OUTCOMES.REJECTED, 'unknown space: ' + targetId);
  if (host.activeSpace() === targetId) return result(OUTCOMES.UNCHANGED, 'already active');
  if (host.isRestoring()) return result(OUTCOMES.REJECTED, 'workspace is restoring');
  const stale = checkRevision(host, expectedRevision);
  if (stale) return stale;
  try {
    host.applySwitch(targetId);
    return result(OUTCOMES.APPLIED, null, { space: targetId, revision: host.revision() });
  } catch (error) {
    return result(OUTCOMES.FAILED, error.message);
  }
}

export function saveLayout(host, { expectedRevision } = {}) {
  validateHost(host);
  if (host.isRestoring()) return result(OUTCOMES.REJECTED, 'workspace is restoring');
  if (typeof host.layoutStatus !== 'function') throw new TypeError('host.layoutStatus is required');
  if (host.layoutStatus() !== 'changed') return result(OUTCOMES.UNCHANGED, 'no unsaved changes');
  const stale = checkRevision(host, expectedRevision);
  if (stale) return stale;
  try {
    host.applySave();
    const persisted = typeof host.persistenceStatus === 'function' ? host.persistenceStatus() : true;
    return result(OUTCOMES.APPLIED, persisted ? null : 'applied but not persisted',
      { space: host.activeSpace(), revision: host.revision() });
  } catch (error) {
    return result(OUTCOMES.FAILED, error.message);
  }
}

export function resetLayout(host, { confirmed = false, expectedRevision } = {}) {
  validateHost(host);
  if (host.isRestoring()) return result(OUTCOMES.REJECTED, 'workspace is restoring');
  if (typeof host.layoutStatus !== 'function') throw new TypeError('host.layoutStatus is required');
  if (host.layoutStatus() === 'default') return result(OUTCOMES.UNCHANGED, 'already at default');
  if (typeof host.hasSavedLayout === 'function' && host.hasSavedLayout() && !confirmed)
    return result(OUTCOMES.REJECTED, 'saved layout exists; pass confirmed: true to replace');
  const stale = checkRevision(host, expectedRevision);
  if (stale) return stale;
  try {
    host.applyReset();
    return result(OUTCOMES.APPLIED, null, { space: host.activeSpace(), revision: host.revision() });
  } catch (error) {
    return result(OUTCOMES.FAILED, error.message);
  }
}

export function workspaceState(host) {
  validateHost(host);
  if (typeof host.listSpaces !== 'function') throw new TypeError('host.listSpaces is required');
  const spaces = host.listSpaces();
  if (!Array.isArray(spaces)) throw new TypeError('listSpaces must return an array');
  return Object.freeze({
    activeSpace: host.activeSpace(),
    layoutStatus: typeof host.layoutStatus === 'function' ? host.layoutStatus() : 'unknown',
    revision: host.revision(),
    spaces: Object.freeze(spaces.map(s => Object.freeze({
      id: s.id, name: s.name, isCustom: Boolean(s.isCustom), toolCount: s.toolCount || 0,
    }))),
  });
}
