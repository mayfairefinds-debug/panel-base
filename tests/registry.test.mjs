import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {Registry} from '../dist/registry/loader.js';

const fixtures = [
  {id: 'alpha', name: 'Alpha tool', purpose: 'First tool', tags: ['creative', 'drawing']},
  {id: 'beta', name: 'Beta tool', purpose: 'Second tool', tags: ['creative', 'music']},
  {id: 'gamma', name: 'Gamma utility', purpose: 'Third tool', tags: ['utility']},
];

describe('Registry', () => {
  it('constructs from an array of entries', () => {
    const reg = new Registry(fixtures);
    assert.equal(reg.size, 3);
  });

  it('rejects non-array input', () => {
    assert.throws(() => new Registry('bad'), {name: 'TypeError'});
    assert.throws(() => new Registry(null), {name: 'TypeError'});
  });

  it('rejects entries without string id', () => {
    assert.throws(() => new Registry([{name: 'no id'}]), {name: 'TypeError'});
    assert.throws(() => new Registry([{id: 42}]), {name: 'TypeError'});
    assert.throws(() => new Registry([{id: ''}]), {name: 'TypeError'});
  });

  it('rejects duplicate ids', () => {
    assert.throws(() => new Registry([{id: 'x'}, {id: 'x'}]), {message: /Duplicate/});
  });

  it('freezes entries', () => {
    const reg = new Registry(fixtures);
    const entry = reg.get('alpha');
    assert.throws(() => { entry.name = 'changed'; }, {name: 'TypeError'});
  });

  it('deeply freezes nested layout values and tool arrays', () => {
    const reg = new Registry([Object.freeze({
      id: 'draw',
      layout: Object.freeze({panels: {'draw-canvas-panel': {x: 15}}}),
      tools: ['draw-canvas-panel'],
    })]);
    const draw = reg.get('draw');
    assert.throws(() => { draw.layout.panels['draw-canvas-panel'].x = 999; }, TypeError);
    assert.throws(() => draw.tools.push('injected-panel'), TypeError);
    assert.equal(draw.layout.panels['draw-canvas-panel'].x, 15);
    assert.deepEqual(draw.tools, ['draw-canvas-panel']);
  });

  it('deeply freezes cyclic metadata without recursing forever', () => {
    const metadata = {};
    metadata.self = metadata;
    const reg = new Registry([{id: 'cyclic', metadata}]);
    assert.ok(Object.isFrozen(reg.get('cyclic').metadata));
    assert.throws(() => { reg.get('cyclic').metadata.self.changed = true; }, TypeError);
  });

  it('get returns entry or null', () => {
    const reg = new Registry(fixtures);
    assert.equal(reg.get('alpha').id, 'alpha');
    assert.equal(reg.get('nonexistent'), null);
  });

  it('has checks existence', () => {
    const reg = new Registry(fixtures);
    assert.equal(reg.has('alpha'), true);
    assert.equal(reg.has('nonexistent'), false);
  });

  it('list returns all entries', () => {
    const reg = new Registry(fixtures);
    assert.equal(reg.list().length, 3);
    assert.deepEqual(reg.list().map(e => e.id), ['alpha', 'beta', 'gamma']);
  });

  it('ids returns all ids', () => {
    const reg = new Registry(fixtures);
    assert.deepEqual(reg.ids(), ['alpha', 'beta', 'gamma']);
  });

  it('filter with predicate', () => {
    const reg = new Registry(fixtures);
    const creative = reg.filter(e => e.tags.includes('creative'));
    assert.equal(creative.length, 2);
  });

  it('byTag finds matching entries', () => {
    const reg = new Registry(fixtures);
    assert.equal(reg.byTag('creative').length, 2);
    assert.equal(reg.byTag('utility').length, 1);
    assert.equal(reg.byTag('nonexistent').length, 0);
  });

  it('byTag is case-insensitive', () => {
    const reg = new Registry(fixtures);
    assert.equal(reg.byTag('Creative').length, 2);
  });

  it('search by exact id scores highest', () => {
    const reg = new Registry(fixtures);
    const results = reg.search('alpha');
    assert.equal(results[0].id, 'alpha');
    assert.equal(results[0].score, 100);
  });

  it('search by name scores high', () => {
    const reg = new Registry(fixtures);
    const results = reg.search('Beta tool');
    assert.equal(results[0].id, 'beta');
    assert.ok(results[0].score >= 70);
  });

  it('search by tag/purpose finds matches', () => {
    const reg = new Registry(fixtures);
    const results = reg.search('drawing');
    assert.ok(results.some(r => r.id === 'alpha'));
  });

  it('search returns empty for no match', () => {
    const reg = new Registry(fixtures);
    assert.equal(reg.search('zzzznothing').length, 0);
  });

  it('search rejects non-string', () => {
    const reg = new Registry(fixtures);
    assert.throws(() => reg.search(42), {name: 'TypeError'});
  });

  it('empty query returns all entries', () => {
    const reg = new Registry(fixtures);
    assert.equal(reg.search('').length, 3);
  });

  it('works with empty registry', () => {
    const reg = new Registry([]);
    assert.equal(reg.size, 0);
    assert.equal(reg.list().length, 0);
    assert.equal(reg.search('anything').length, 0);
  });
});
