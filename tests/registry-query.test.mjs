import test from 'node:test';
import assert from 'node:assert/strict';
import {queryTools, querySpaces, toolDetail, spaceDetail} from '../dist/registry/query.js';

test('queryTools returns up to default limit with no filters', () => {
  const all = queryTools();
  assert.ok(all.length <= 20, 'default limit is 20');
  assert.ok(all.length > 0);
  assert.ok(all.every(t => typeof t.id === 'string'));
  const explicit = queryTools({limit: 100});
  assert.ok(explicit.length >= 33, 'explicit limit 100 returns all 33+ tools');
});

test('queryTools search finds audio tools', () => {
  const results = queryTools({search: 'audio'});
  assert.ok(results.length > 0);
  assert.ok(results[0].score > 0, 'search results should have scores');
});

test('queryTools filters by tag', () => {
  const game = queryTools({tags: 'game'});
  assert.ok(game.length > 0);
  assert.ok(game.every(t => t.tags.some(tag => tag.toLowerCase() === 'game')));
});

test('queryTools filters by space', () => {
  const music = queryTools({space: 'music'});
  assert.ok(music.length > 0);
  const space = spaceDetail('music');
  const ids = new Set(space.tools);
  assert.ok(music.every(t => ids.has(t.id)));
});

test('queryTools combines search and space', () => {
  const results = queryTools({search: 'pad', space: 'music'});
  assert.ok(results.length > 0);
  assert.ok(results.every(t => t.id.includes('pad') || t.name.toLowerCase().includes('pad') || t.purpose?.toLowerCase().includes('pad')));
});

test('queryTools unknown space returns empty', () => {
  assert.deepStrictEqual(queryTools({space: 'nonexistent'}), []);
});

test('queryTools respects limit', () => {
  const limited = queryTools({limit: 2});
  assert.ok(limited.length <= 2);
});

test('querySpaces returns all spaces with no filters', () => {
  const all = querySpaces();
  assert.ok(all.length >= 6);
});

test('querySpaces search finds creative spaces', () => {
  const results = querySpaces({search: 'pixel'});
  assert.ok(results.length > 0);
  assert.ok(results.some(s => s.id === 'draw'));
});

test('querySpaces filters by tag', () => {
  const creative = querySpaces({tags: 'creative'});
  assert.ok(creative.length > 0);
  assert.ok(creative.every(s => s.tags.some(t => t.toLowerCase() === 'creative')));
});

test('querySpaces filters by tool', () => {
  const withAssets = querySpaces({tool: 'asset-browser-panel'});
  assert.ok(withAssets.length > 0);
  assert.ok(withAssets.every(s => s.tools.includes('asset-browser-panel')));
});

test('toolDetail returns entry with spaces', () => {
  const detail = toolDetail('draw-canvas-panel');
  assert.ok(detail);
  assert.strictEqual(detail.id, 'draw-canvas-panel');
  assert.ok(Array.isArray(detail.spaces));
  assert.ok(detail.spaces.some(s => s.id === 'draw'));
});

test('toolDetail returns null for unknown id', () => {
  assert.strictEqual(toolDetail('nonexistent'), null);
});

test('spaceDetail returns entry with resolved tools', () => {
  const detail = spaceDetail('game');
  assert.ok(detail);
  assert.strictEqual(detail.id, 'game');
  assert.ok(Array.isArray(detail.resolvedTools));
  assert.ok(detail.resolvedTools.length > 0);
  assert.ok(detail.resolvedTools.every(t => typeof t.id === 'string' && typeof t.name === 'string'));
});

test('spaceDetail returns null for unknown id', () => {
  assert.strictEqual(spaceDetail('nonexistent'), null);
});

test('CLI help does not throw', async () => {
  const {registryCommand} = await import('../scripts/registry-query.mjs');
  const result = registryCommand(['--help']);
  assert.ok(result.help);
});

test('CLI tools command works', async () => {
  const {registryCommand} = await import('../scripts/registry-query.mjs');
  const result = registryCommand(['tools', '--search', 'canvas']);
  assert.ok(Array.isArray(result));
  assert.ok(result.length > 0);
});

test('CLI tool detail works', async () => {
  const {registryCommand} = await import('../scripts/registry-query.mjs');
  const result = registryCommand(['tool', 'music-audio-panel']);
  assert.strictEqual(result.id, 'music-audio-panel');
  assert.ok(Array.isArray(result.spaces));
});

test('CLI unknown command throws', async () => {
  const {registryCommand} = await import('../scripts/registry-query.mjs');
  assert.throws(() => registryCommand(['bogus']), /Unknown command/);
});

test('queryTools rejects invalid search type', () => {
  assert.throws(() => queryTools({search: 42}), /search must be text/);
});

test('queryTools rejects invalid limit', () => {
  assert.throws(() => queryTools({limit: -1}), /limit must be a positive integer/);
  assert.throws(() => queryTools({limit: 1.5}), /limit must be a positive integer/);
  assert.throws(() => queryTools({limit: NaN}), /limit must be a positive integer/);
  assert.throws(() => queryTools({limit: Infinity}), /limit must be a positive integer/);
});

test('queryTools defaults to 20, caps at 100', () => {
  const defaulted = queryTools();
  assert.ok(defaulted.length <= 20 || defaulted.length <= 100);
  const capped = queryTools({limit: 200});
  assert.ok(capped.length <= 100);
  const limited = queryTools({limit: 3});
  assert.ok(limited.length <= 3);
});

test('toolDetail rejects non-string id', () => {
  assert.throws(() => toolDetail(42), /id must be text/);
});

test('spaceDetail rejects non-string id', () => {
  assert.throws(() => spaceDetail(null), /id must be text/);
});
