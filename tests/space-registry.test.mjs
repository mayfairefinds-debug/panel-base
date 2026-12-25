import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {SPACE_ENTRIES} from '../dist/registry/spaces/index.js';
import {TOOL_ENTRIES} from '../dist/registry/tools/index.js';
import {Registry} from '../dist/registry/loader.js';

const REQUIRED_FIELDS = ['id', 'name', 'sourceId', 'description', 'tools', 'tags', 'order'];

describe('Space registry', () => {
  it('loads all entries', () => {
    assert.equal(SPACE_ENTRIES.length, 8);
  });

  it('builds a Registry without errors', () => {
    const reg = new Registry(SPACE_ENTRIES);
    assert.equal(reg.size, 8);
  });

  it('has no duplicate ids', () => {
    const ids = SPACE_ENTRIES.map(e => e.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('every entry has required fields', () => {
    for (const entry of SPACE_ENTRIES) {
      for (const field of REQUIRED_FIELDS) {
        assert.ok(entry[field] !== undefined, `Space ${entry.id} missing: ${field}`);
      }
    }
  });

  it('every entry is frozen', () => {
    for (const entry of SPACE_ENTRIES) {
      assert.ok(Object.isFrozen(entry), `Space ${entry.id} is not frozen`);
    }
  });

  it('every tool reference resolves in the tool registry', () => {
    const toolRegistry = new Registry(TOOL_ENTRIES);
    for (const space of SPACE_ENTRIES) {
      for (const toolId of space.tools) {
        assert.ok(toolRegistry.has(toolId),
          `Space "${space.id}" references unknown tool: ${toolId}`);
      }
    }
  });

  it('layout panel keys match the tools list', () => {
    for (const space of SPACE_ENTRIES) {
      if (!space.layout) continue;
      const layoutIds = Object.keys(space.layout.panels);
      const toolSet = new Set(space.tools);
      for (const panelId of layoutIds) {
        assert.ok(toolSet.has(panelId),
          `Space "${space.id}" layout has panel "${panelId}" not in its tools list`);
      }
    }
  });

  it('spaces with tools have layout entries for each tool', () => {
    for (const space of SPACE_ENTRIES) {
      if (space.tools.length === 0) continue;
      assert.ok(space.layout, `Space "${space.id}" has tools but no layout`);
      const layoutIds = new Set(Object.keys(space.layout.panels));
      for (const toolId of space.tools) {
        assert.ok(layoutIds.has(toolId),
          `Space "${space.id}" tool "${toolId}" has no layout entry`);
      }
    }
  });

  it('order values are unique', () => {
    const orders = SPACE_ENTRIES.map(e => e.order);
    assert.equal(new Set(orders).size, orders.length);
  });

  it('tool counts match existing configurations', () => {
    const reg = new Registry(SPACE_ENTRIES);
    assert.equal(reg.get('default').tools.length, 0);
    assert.equal(reg.get('library').tools.length, 2);
    assert.equal(reg.get('features').tools.length, 1);
    assert.equal(reg.get('game').tools.length, 12);
    assert.equal(reg.get('music').tools.length, 9);
    assert.equal(reg.get('draw').tools.length, 9);
    assert.equal(reg.get('notes').tools.length, 3);
  });
});
