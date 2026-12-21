import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, writeFile, mkdir, cp, rm, symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildShopifyTheme, themeFiles, projectRoot} from '../scripts/build-shopify-theme.mjs';

test('Shopify release is deterministic, independently installable and exports exact shared tokens', async () => {
  const root = await mkdtemp(join(tmpdir(), 'panel-theme-release-'));
  try {
    const first = await buildShopifyTheme({outputRoot: root});
    const second = await buildShopifyTheme({outputRoot: root});
    assert.equal(first.id, second.id);
    assert.equal(first.published, false);
    assert.equal(first.store, null);
    const names = execFileSync('unzip', ['-Z1', first.archive], {encoding: 'utf8'}).trim().split('\n');
    assert.deepEqual(names.sort(), first.files.map(x => x.path).sort());
    for (const path of names) assert.match(path, /^(assets|config|layout|locales|sections|snippets|templates)\//);
    assert(!names.some(path => /merchant|supabase|storefront-config|README|\.local|manifest/.test(path)));
    assert.deepEqual(await readFile(join(first.theme, 'assets/panel-tokens.css')), await readFile(join(projectRoot, 'dist/tokens.css')));
    assert.deepEqual(await readFile(join(first.theme,'assets/public-share-core.js')),await readFile(join(projectRoot,'dist/core/public-share.js')));
    assert.equal((await readFile(join(first.theme,'assets/public-share-actions.js'),'utf8')).includes("from './public-sharing-platform.js'"),true);
    const extract = join(root, 'extract');
    await mkdir(extract);
    execFileSync('unzip', ['-q', first.archive, '-d', extract]);
    for (const path of names) assert.deepEqual(await readFile(join(extract, path)), await readFile(join(first.theme, path)));
    await writeFile(join(first.theme, 'assets/theme.css'), 'corrupted release');
    await assert.rejects(buildShopifyTheme({outputRoot: root}), /Existing release file changed/);
  } finally { await rm(root, {recursive: true, force: true}); }
});

test('Theme packaging fails closed on unexpected private files, credentials and symlinks', async () => {
  const root = await mkdtemp(join(tmpdir(), 'panel-theme-boundary-'));
  const source = join(root, 'theme');
  try {
    await cp(join(projectRoot, 'themes/panel-base-shopify'), source, {recursive: true});
    await writeFile(join(source, 'assets/private.json'), '{}');
    await assert.rejects(themeFiles({source}), /Unexpected theme file/);
    await rm(join(source, 'assets/private.json'));
    await writeFile(join(source, 'assets/leak.js'), 'const token = "shpat_fixture";');
    await assert.rejects(themeFiles({source}), /Credential marker/);
    await rm(join(source, 'assets/leak.js'));
    await symlink(join(projectRoot, 'README.md'), join(source, 'assets/link.css'));
    await assert.rejects(themeFiles({source}), /symlink rejected/);
  } finally { await rm(root, {recursive: true, force: true}); }
});

test('Every template, section group, snippet and translation resolves within the standalone theme', async () => {
  const files = await themeFiles();
  const locale = JSON.parse(files.get('locales/en.default.json'));
  for (const [path, bytes] of files) {
    const source = bytes.toString();
    if (path.endsWith('.json') && /^(templates|sections)\//.test(path)) {
      const template = JSON.parse(source);
      assert.deepEqual([...new Set(template.order)], template.order);
      for (const id of template.order) assert(template.sections[id], `${path}: ${id}`);
      for (const section of Object.values(template.sections)) assert(files.has(`sections/${section.type}.liquid`), `${path}: ${section.type}`);
    }
    if (!path.endsWith('.liquid')) continue;
    for (const [, snippet] of source.matchAll(/{%[-\s]*render\s+'([^']+)'/g)) assert(files.has(`snippets/${snippet}.liquid`), `${path}: ${snippet}`);
    for (const [, group] of source.matchAll(/{%[-\s]*sections\s+'([^']+)'/g)) assert(files.has(`sections/${group}.json`), `${path}: ${group}`);
    for (const [, key] of source.matchAll(/'([a-z_]+\.[a-z_.]+)'\s*\|\s*t\b/g)) assert.equal(typeof key.split('.').reduce((v, k) => v?.[k], locale), 'string', `${path}: ${key}`);
    const schema = source.match(/{% schema %}([\s\S]*?){% endschema %}/);
    if (schema) {
      const value = JSON.parse(schema[1]);
      for (const settings of [value.settings, ...(value.blocks || []).map(b => b.settings)].filter(Boolean)) {
        const ids = settings.filter(s => s.id).map(s => s.id);
        assert.equal(new Set(ids).size, ids.length, `${path}: duplicate settings`);
      }
    }
  }
});
