import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { parseSpine, findTermRoute, workItemGraph, normalizeQuery, STATE_PROGRESS } from '../dist/core/spine-data.js';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const spineText = await readFile(resolve(root, 'docs/SPINE.md'), 'utf8');
const parsed = parseSpine(spineText);

test('parseSpine returns frozen work items, terms and branches', () => {
  assert.ok(Object.isFrozen(parsed));
  assert.ok(Array.isArray(parsed.workItems));
  assert.ok(Array.isArray(parsed.terms));
  assert.ok(Array.isArray(parsed.branches));
  assert.ok(parsed.workItems.length >= 20, 'at least 20 work items');
  assert.ok(parsed.terms.length >= 15, 'at least 15 term routes');
  assert.ok(parsed.branches.length >= 5, 'at least 5 branch entries');
});

test('work items have required fields', () => {
  for (const item of parsed.workItems) {
    assert.ok(Object.isFrozen(item));
    assert.equal(typeof item.id, 'string');
    assert.ok(item.id.length > 0);
    assert.equal(typeof item.name, 'string');
    assert.ok(Array.isArray(item.aliases));
    assert.equal(typeof item.state.base, 'string');
    assert.equal(typeof item.state.full, 'string');
    assert.equal(typeof item.progress, 'number');
    assert.ok(item.progress >= 0 && item.progress <= 100);
    assert.ok(Array.isArray(item.ownerLinks));
    assert.equal(typeof item.gate, 'string');
  }
});

test('known work IDs are present', () => {
  const ids = new Set(parsed.workItems.map(w => w.id));
  for (const id of ['RR', 'CFG', 'CREG', 'WD', 'APK', 'SPINE-VIEW', 'BRAIN', 'NOTES', 'DRAW', 'WAPI']) {
    assert.ok(ids.has(id), 'missing work ID: ' + id);
  }
});

test('state progress mapping covers all base states', () => {
  const bases = new Set(parsed.workItems.map(w => w.state.base));
  for (const base of bases) {
    assert.ok(base in STATE_PROGRESS || base === 'unknown', 'unmapped state: ' + base);
  }
});

test('SPINE-VIEW is in candidate state', () => {
  const sv = parsed.workItems.find(w => w.id === 'SPINE-VIEW');
  assert.ok(sv);
  assert.equal(sv.state.base, 'candidate');
  assert.equal(sv.progress, STATE_PROGRESS.candidate);
});

test('work items have owner links with label and href', () => {
  const cfg = parsed.workItems.find(w => w.id === 'CFG');
  assert.ok(cfg);
  assert.ok(cfg.ownerLinks.length > 0, 'CFG should have owner links');
  for (const link of cfg.ownerLinks) {
    assert.equal(typeof link.label, 'string');
    assert.equal(typeof link.href, 'string');
  }
});

test('terms have aliases and contract links', () => {
  for (const term of parsed.terms) {
    assert.ok(Object.isFrozen(term));
    assert.ok(Array.isArray(term.aliases));
    assert.ok(term.aliases.length > 0);
    assert.ok(Array.isArray(term.contractLinks));
    assert.equal(typeof term.source, 'string');
  }
});

test('branches have track, branch, revision and state', () => {
  for (const b of parsed.branches) {
    assert.ok(Object.isFrozen(b));
    assert.equal(typeof b.track, 'string');
    assert.equal(typeof b.branch, 'string');
    assert.equal(typeof b.revision, 'string');
    assert.ok(b.revision.length >= 7, 'revision should be a commit hash');
  }
});

test('findTermRoute exact match by work ID', () => {
  const results = findTermRoute(parsed, 'CFG');
  assert.ok(results.length > 0);
  assert.equal(results[0].kind, 'work');
  assert.equal(results[0].item.id, 'CFG');
});

test('findTermRoute matches by alias', () => {
  const results = findTermRoute(parsed, 'pixel art');
  assert.ok(results.length > 0);
  const kinds = results.map(r => r.kind);
  assert.ok(kinds.includes('work') || kinds.includes('term'));
});

test('findTermRoute matches term routing entries', () => {
  const results = findTermRoute(parsed, 'flowchart');
  assert.ok(results.length > 0);
  const hasTermMatch = results.some(r => r.kind === 'term');
  const hasWorkMatch = results.some(r => r.kind === 'work');
  assert.ok(hasTermMatch || hasWorkMatch, 'flowchart should match a term or work route');
});

test('findTermRoute returns empty for nonsense', () => {
  assert.deepEqual(findTermRoute(parsed, 'xyzzy-nonexistent-term-12345'), []);
  assert.deepEqual(findTermRoute(parsed, ''), []);
});

test('findTermRoute case insensitive', () => {
  const a = findTermRoute(parsed, 'SPINE-VIEW');
  const b = findTermRoute(parsed, 'spine-view');
  assert.equal(a.length, b.length);
  assert.equal(a[0]?.item?.id, b[0]?.item?.id);
});

test('workItemGraph produces valid graph structure', () => {
  const graph = workItemGraph(parsed);
  assert.ok(Object.isFrozen(graph));
  assert.equal(graph.id, 'spine-relationships');
  assert.ok(Array.isArray(graph.nodes));
  assert.ok(Array.isArray(graph.edges));
  assert.equal(graph.nodes.length, parsed.workItems.length);
  const nodeIds = new Set(graph.nodes.map(n => n.id));
  for (const edge of graph.edges) {
    assert.ok(nodeIds.has(edge.from), 'dangling edge.from: ' + edge.from);
    assert.ok(nodeIds.has(edge.to), 'dangling edge.to: ' + edge.to);
    assert.equal(typeof edge.label, 'string');
  }
});

test('workItemGraph nodes have position and label', () => {
  for (const node of workItemGraph(parsed).nodes) {
    assert.equal(typeof node.id, 'string');
    assert.equal(typeof node.label, 'string');
    assert.ok(node.label.includes(':'), 'label should be ID: Name');
    assert.equal(typeof node.x, 'number');
    assert.equal(typeof node.y, 'number');
    assert.ok(node.x >= 0);
    assert.ok(node.y >= 0);
  }
});

test('normalizeQuery strips and lowercases', () => {
  assert.equal(normalizeQuery('  Hello World  '), 'hello world');
  assert.equal(normalizeQuery('CFG-03'), 'cfg 03');
  assert.equal(normalizeQuery(''), '');
});

test('parseSpine rejects invalid input', () => {
  assert.throws(() => parseSpine(null), TypeError);
  assert.throws(() => parseSpine(''), TypeError);
  assert.throws(() => parseSpine(42), TypeError);
});

test('parseSpine handles minimal valid spine', () => {
  const minimal = `# Spine
## Work index
| ID | Work | State | Owner | Gate |
|---|---|---|---|---|
| TEST | Test item | Idea | [doc](TEST.md) | First gate |

## Term routing
| Term | Owner | Source |
|---|---|---|
| test term | [TEST](TEST.md) | test.js |

## Branch ledger
| Track | Branch | Revision | State |
|---|---|---|---|
| Main | main | ${'a'.repeat(40)} | Current |

## Resume
## Maintenance
`;
  const result = parseSpine(minimal);
  assert.equal(result.workItems.length, 1);
  assert.equal(result.workItems[0].id, 'TEST');
  assert.equal(result.workItems[0].state.base, 'idea');
  assert.equal(result.workItems[0].progress, 10);
  assert.equal(result.terms.length, 1);
  assert.equal(result.branches.length, 1);
});
