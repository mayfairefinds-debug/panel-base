import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
async function modules(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(entry => entry.isDirectory() ? modules(resolve(directory, entry.name)) : entry.name.endsWith('.js') ? [resolve(directory, entry.name)] : []));
  return nested.flat();
}
function rank(path) {
  const folder = relative(root, path).split(sep)[0];
  return ({ core: 0, platform: 1, atoms: 2, display: 3, charts: 4, components: 5, effects: 6, presets: 7 })[folder] ?? 8;
}
test('module imports point toward foundations and contain no dependency cycles', async () => {
  const files = await modules(root), graph = new Map();
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    const imports = [...source.matchAll(/^\s*(?:import|export)\s+(?:[^'"\n]*?\sfrom\s*)?['"](\.[^'"]+)['"]/gm)]
      .map(match => resolve(dirname(file), match[1])).filter(target => target.endsWith('.js'));
    for (const target of imports) {
      assert.ok(files.includes(target), `Missing module: ${relative(root, target)}`);
      assert.ok(rank(target) <= rank(file), `Upward dependency: ${relative(root, file)} imports ${relative(root, target)}`);
    }
    graph.set(file, imports);
  }
  const active = new Set(), complete = new Set();
  function visit(file) {
    assert.ok(!active.has(file), `Dependency cycle: ${relative(root, file)}`);
    if (complete.has(file)) return;
    active.add(file); graph.get(file).forEach(visit); active.delete(file); complete.add(file);
  }
  files.forEach(visit);
});
