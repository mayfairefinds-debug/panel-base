import test from 'node:test';
import assert from 'node:assert/strict';
import { switchSpace, saveLayout, resetLayout, workspaceState, OUTCOMES } from '../dist/core/workspace-commands.js';

function createHost(overrides = {}) {
  let active = 'default';
  let rev = 1;
  let restoring = false;
  let status = 'default';
  let hasSaved = false;
  let storageOk = true;
  const spaces = new Map([
    ['default', { id: 'default', name: 'Default', toolCount: 0 }],
    ['draw', { id: 'draw', name: 'Draw', toolCount: 9 }],
    ['music', { id: 'music', name: 'Music', toolCount: 9 }],
  ]);
  return {
    hasSpace: id => spaces.has(id),
    activeSpace: () => active,
    isRestoring: () => restoring,
    revision: () => rev,
    layoutStatus: () => status,
    hasSavedLayout: () => hasSaved,
    persistenceStatus: () => storageOk,
    listSpaces: () => [...spaces.values()],
    applySwitch(id) { active = id; rev++; status = 'default'; },
    applySave() { rev++; status = 'saved'; hasSaved = true; },
    applyReset() { rev++; status = 'default'; hasSaved = false; },
    _setRestoring(v) { restoring = v; },
    _setStatus(v) { status = v; },
    _setSaved(v) { hasSaved = v; },
    _setStorageOk(v) { storageOk = v; },
    ...overrides,
  };
}

// --- switchSpace ---

test('switch to a valid space returns applied', () => {
  const host = createHost();
  const r = switchSpace(host, 'draw');
  assert.strictEqual(r.status, OUTCOMES.APPLIED);
  assert.strictEqual(r.space, 'draw');
  assert.strictEqual(r.reason, null);
  assert.strictEqual(r.revision, 2);
  assert.strictEqual(host.activeSpace(), 'draw');
});

test('switch to already active space returns unchanged', () => {
  const host = createHost();
  const r = switchSpace(host, 'default');
  assert.strictEqual(r.status, OUTCOMES.UNCHANGED);
  assert.strictEqual(r.reason, 'already active');
});

test('switch to unknown space returns rejected', () => {
  const host = createHost();
  const r = switchSpace(host, 'nonexistent');
  assert.strictEqual(r.status, OUTCOMES.REJECTED);
  assert.ok(r.reason.includes('unknown space'));
});

test('switch with empty string returns rejected', () => {
  const r = switchSpace(createHost(), '');
  assert.strictEqual(r.status, OUTCOMES.REJECTED);
});

test('switch while restoring returns rejected', () => {
  const host = createHost();
  host._setRestoring(true);
  const r = switchSpace(host, 'draw');
  assert.strictEqual(r.status, OUTCOMES.REJECTED);
  assert.ok(r.reason.includes('restoring'));
});

test('switch with stale revision returns rejected', () => {
  const host = createHost();
  const r = switchSpace(host, 'draw', { expectedRevision: 999 });
  assert.strictEqual(r.status, OUTCOMES.REJECTED);
  assert.ok(r.reason.includes('stale revision'));
  assert.strictEqual(host.activeSpace(), 'default');
});

test('switch with matching revision returns applied', () => {
  const host = createHost();
  const r = switchSpace(host, 'draw', { expectedRevision: 1 });
  assert.strictEqual(r.status, OUTCOMES.APPLIED);
});

test('switch that throws returns failed', () => {
  const host = createHost({ applySwitch() { throw new Error('layout broke'); } });
  const r = switchSpace(host, 'draw');
  assert.strictEqual(r.status, OUTCOMES.FAILED);
  assert.strictEqual(r.reason, 'layout broke');
});

// --- saveLayout ---

test('save with unsaved changes returns applied', () => {
  const host = createHost();
  host._setStatus('changed');
  const r = saveLayout(host);
  assert.strictEqual(r.status, OUTCOMES.APPLIED);
  assert.strictEqual(r.reason, null);
  assert.ok(r.revision > 1);
});

test('save with no changes returns unchanged', () => {
  const host = createHost();
  const r = saveLayout(host);
  assert.strictEqual(r.status, OUTCOMES.UNCHANGED);
});

test('save while restoring returns rejected', () => {
  const host = createHost();
  host._setStatus('changed');
  host._setRestoring(true);
  const r = saveLayout(host);
  assert.strictEqual(r.status, OUTCOMES.REJECTED);
});

test('save with stale revision returns rejected', () => {
  const host = createHost();
  host._setStatus('changed');
  const r = saveLayout(host, { expectedRevision: 999 });
  assert.strictEqual(r.status, OUTCOMES.REJECTED);
});

test('save with storage failure reports reason', () => {
  const host = createHost();
  host._setStatus('changed');
  host._setStorageOk(false);
  const r = saveLayout(host);
  assert.strictEqual(r.status, OUTCOMES.APPLIED);
  assert.strictEqual(r.reason, 'applied but not persisted');
});

test('save that throws returns failed', () => {
  const host = createHost({ applySave() { throw new Error('quota exceeded'); } });
  host._setStatus('changed');
  const r = saveLayout(host);
  assert.strictEqual(r.status, OUTCOMES.FAILED);
  assert.strictEqual(r.reason, 'quota exceeded');
});

// --- resetLayout ---

test('reset at default returns unchanged', () => {
  const r = resetLayout(createHost());
  assert.strictEqual(r.status, OUTCOMES.UNCHANGED);
});

test('reset changed layout without saved returns applied', () => {
  const host = createHost();
  host._setStatus('changed');
  const r = resetLayout(host);
  assert.strictEqual(r.status, OUTCOMES.APPLIED);
  assert.ok(r.revision > 1);
});

test('reset with saved layout but no confirmation returns rejected', () => {
  const host = createHost();
  host._setStatus('saved');
  host._setSaved(true);
  const r = resetLayout(host);
  assert.strictEqual(r.status, OUTCOMES.REJECTED);
  assert.ok(r.reason.includes('confirmed'));
});

test('reset with saved layout and confirmation returns applied', () => {
  const host = createHost();
  host._setStatus('saved');
  host._setSaved(true);
  const r = resetLayout(host, { confirmed: true });
  assert.strictEqual(r.status, OUTCOMES.APPLIED);
});

test('reset while restoring returns rejected', () => {
  const host = createHost();
  host._setStatus('changed');
  host._setRestoring(true);
  const r = resetLayout(host);
  assert.strictEqual(r.status, OUTCOMES.REJECTED);
});

test('reset with stale revision returns rejected', () => {
  const host = createHost();
  host._setStatus('changed');
  const r = resetLayout(host, { expectedRevision: 999 });
  assert.strictEqual(r.status, OUTCOMES.REJECTED);
});

test('reset that throws returns failed', () => {
  const host = createHost({ applyReset() { throw new Error('oops'); } });
  host._setStatus('changed');
  const r = resetLayout(host);
  assert.strictEqual(r.status, OUTCOMES.FAILED);
});

// --- workspaceState ---

test('state returns safe workspace metadata', () => {
  const host = createHost();
  const s = workspaceState(host);
  assert.strictEqual(s.activeSpace, 'default');
  assert.strictEqual(s.layoutStatus, 'default');
  assert.strictEqual(s.revision, 1);
  assert.strictEqual(s.spaces.length, 3);
  assert.ok(Object.isFrozen(s));
  assert.ok(Object.isFrozen(s.spaces));
  assert.ok(Object.isFrozen(s.spaces[0]));
});

test('state reflects active space after switch', () => {
  const host = createHost();
  switchSpace(host, 'draw');
  const s = workspaceState(host);
  assert.strictEqual(s.activeSpace, 'draw');
  assert.strictEqual(s.revision, 2);
});

test('state includes space metadata', () => {
  const s = workspaceState(createHost());
  const draw = s.spaces.find(sp => sp.id === 'draw');
  assert.ok(draw);
  assert.strictEqual(draw.name, 'Draw');
  assert.strictEqual(draw.toolCount, 9);
  assert.strictEqual(draw.isCustom, false);
});

test('state does not include private content', () => {
  const s = workspaceState(createHost());
  assert.strictEqual(s.note, undefined);
  assert.strictEqual(s.theme, undefined);
  assert.strictEqual(s.panels, undefined);
  assert.strictEqual(s.headerNote, undefined);
});

// --- validation ---

test('commands reject missing host', () => {
  assert.throws(() => switchSpace(null, 'draw'), /host is required/);
  assert.throws(() => saveLayout(null), /host is required/);
  assert.throws(() => resetLayout(null), /host is required/);
  assert.throws(() => workspaceState(null), /host is required/);
});

test('commands reject host without required methods', () => {
  assert.throws(() => switchSpace({}, 'draw'), /host\./);
});

// --- revision flow ---

test('sequential commands increment revision', () => {
  const host = createHost();
  assert.strictEqual(host.revision(), 1);
  switchSpace(host, 'draw');
  assert.strictEqual(host.revision(), 2);
  host._setStatus('changed');
  saveLayout(host);
  assert.strictEqual(host.revision(), 3);
  host._setStatus('changed');
  resetLayout(host, { confirmed: true });
  assert.strictEqual(host.revision(), 4);
});

test('failed commands do not increment revision', () => {
  const host = createHost();
  switchSpace(host, 'nonexistent');
  assert.strictEqual(host.revision(), 1);
  switchSpace(host, 'default');
  assert.strictEqual(host.revision(), 1);
  saveLayout(host);
  assert.strictEqual(host.revision(), 1);
  resetLayout(host);
  assert.strictEqual(host.revision(), 1);
});
