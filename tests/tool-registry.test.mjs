import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {TOOL_ENTRIES} from '../dist/registry/tools/index.js';
import {Registry} from '../dist/registry/loader.js';

const REQUIRED_FIELDS = ['id', 'name', 'developer', 'purpose', 'tags', 'implementation'];
// Discovery vocabulary; these labels do not provide runtime routing or validation.
const KNOWN_TYPES = new Set([
  'sprite-document', 'game-source', 'audio-clip', 'asset-collection',
  'game-module', 'layout-state', 'artwork', 'asset-reference',
  'audio-stream', 'midi-stream',
  'spine-data', 'selection', 'dictionary-data',
]);

describe('Tool registry', () => {
  it('loads all entries', () => {
    assert.ok(TOOL_ENTRIES.length >= 36, `Expected at least 36 tools, got ${TOOL_ENTRIES.length}`);
  });

  it('builds a Registry without errors', () => {
    const reg = new Registry(TOOL_ENTRIES);
    assert.equal(reg.size, TOOL_ENTRIES.length);
  });

  it('has no duplicate ids', () => {
    const ids = TOOL_ENTRIES.map(e => e.id);
    assert.equal(new Set(ids).size, ids.length, 'Duplicate tool IDs found');
  });

  it('every entry has required fields', () => {
    for (const entry of TOOL_ENTRIES) {
      for (const field of REQUIRED_FIELDS) {
        assert.ok(entry[field] !== undefined && entry[field] !== null,
          `Tool ${entry.id} missing required field: ${field}`);
      }
    }
  });

  it('every entry has a non-empty string id', () => {
    for (const entry of TOOL_ENTRIES) {
      assert.equal(typeof entry.id, 'string');
      assert.ok(entry.id.length > 0);
    }
  });

  it('every entry has an array of tags', () => {
    for (const entry of TOOL_ENTRIES) {
      assert.ok(Array.isArray(entry.tags), `Tool ${entry.id} tags is not an array`);
    }
  });

  it('every input and output uses a known data type', () => {
    for (const entry of TOOL_ENTRIES) {
      for (const field of ['inputs', 'outputs']) {
        const types = entry[field] ?? [];
        assert.ok(Array.isArray(types), `Tool ${entry.id} ${field} is not an array`);
        for (const type of types) {
          assert.ok(KNOWN_TYPES.has(type), `Unknown data type "${type}" in ${entry.id}`);
        }
      }
    }
  });

  it('every entry is frozen', () => {
    for (const entry of TOOL_ENTRIES) {
      assert.ok(Object.isFrozen(entry), `Tool ${entry.id} is not frozen`);
    }
  });

  it('search finds game tools by tag', () => {
    const reg = new Registry(TOOL_ENTRIES);
    const gameTools = reg.byTag('game');
    assert.ok(gameTools.length >= 10, `Expected at least 10 game tools, got ${gameTools.length}`);
  });

  it('search finds draw tools by tag', () => {
    const reg = new Registry(TOOL_ENTRIES);
    const drawTools = reg.byTag('draw');
    assert.ok(drawTools.length >= 9, `Expected at least 9 draw tools, got ${drawTools.length}`);
  });

  it('search finds music tools by tag', () => {
    const reg = new Registry(TOOL_ENTRIES);
    const musicTools = reg.byTag('music');
    assert.equal(musicTools.length, 9);
  });

  it('search by text finds relevant tools', () => {
    const reg = new Registry(TOOL_ENTRIES);
    const results = reg.search('canvas');
    assert.ok(results.length > 0);
    assert.ok(results.some(r => r.id === 'draw-canvas-panel'));
  });
});
