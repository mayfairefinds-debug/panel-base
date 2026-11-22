import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const lists = await Promise.all(entries.map(entry => entry.isDirectory()
    ? filesIn(join(directory, entry.name))
    : /\.(js|mjs)$/.test(entry.name) ? [join(directory, entry.name)] : []));
  return lists.flat();
}
const files = [...await filesIn(join(root, 'dist')), ...await filesIn(join(root, 'scripts')), ...await filesIn(join(root, 'tests')), ...await filesIn(join(root, 'server')), ...await filesIn(join(root, 'apps')), join(root, 'serve.mjs')];
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    console.error(result.stderr || result.error);
    process.exit(1);
  }
}
console.log(`Syntax checked ${files.length} JavaScript files.`);
