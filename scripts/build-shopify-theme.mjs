import {lstat, readdir, readFile, mkdir, writeFile, rename, mkdtemp, rm} from 'node:fs/promises';
import {resolve, join, relative} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {zipFiles} from './release/zip.mjs';

export const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const allowed = /^(assets\/[a-z0-9][a-z0-9._-]*\.(css|js|svg)|(?:layout|sections|snippets|templates)\/[a-z0-9][a-z0-9._-]*\.(liquid|json)|(?:config|locales)\/[a-z0-9][a-z0-9._-]*\.json)$/;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

export async function themeFiles({source = join(projectRoot, 'themes/panel-base-shopify'), tokens = join(projectRoot, 'dist/tokens.css')} = {}) {
  const files = new Map();
  async function walk(directory) {
    for (const entry of await readdir(directory, {withFileTypes: true})) {
      const absolute = join(directory, entry.name), name = relative(source, absolute).replaceAll('\\', '/');
      if ((await lstat(absolute)).isSymbolicLink()) throw Error(`Theme symlink rejected: ${name}`);
      if (entry.isDirectory()) {
        if (!/^(assets|layout|sections|snippets|templates|config|locales)$/.test(name)) throw Error(`Unexpected theme directory: ${name}`);
        await walk(absolute);
      } else if (name === '.shopifyignore') continue;
      else {
        if (!allowed.test(name)) throw Error(`Unexpected theme file: ${name}`);
        if (name === 'assets/panel-tokens.css') throw Error('Tokens are generated from dist/tokens.css; remove the theme copy');
        const bytes = await readFile(absolute);
        if (/\b(?:sb_secret_|shpat_|shpca_|SUPABASE_SERVICE_ROLE_KEY|BEGIN (?:RSA |EC )?PRIVATE KEY)/.test(bytes.toString())) throw Error(`Credential marker in ${name}`);
        if (name.endsWith('.json')) JSON.parse(bytes);
        files.set(name, bytes);
      }
    }
  }
  await walk(source);
  files.set('assets/panel-tokens.css', await readFile(tokens));
  // Exact canonical sharing contracts and device I/O, without the workspace runtime.
  for(const [name,path]of [['public-share-core','core/public-share.js'],['public-sharing-platform','platform/public-sharing.js'],['public-share-actions','components/public-share-actions.js']]){
    if(files.has('assets/'+name+'.js'))throw Error('Sharing assets are generated from the canonical kit');
    const content=(await readFile(join(projectRoot,'dist',path),'utf8')).replaceAll('../core/public-share.js','./public-share-core.js').replaceAll('../platform/public-sharing.js','./public-sharing-platform.js');
    files.set('assets/'+name+'.js',Buffer.from(content));
  }
  for (const name of ['layout/theme.liquid', 'config/settings_schema.json', 'config/settings_data.json', 'templates/index.json', 'templates/product.json', 'templates/cart.json', 'locales/en.default.json']) {
    if (!files.has(name)) throw Error(`Required theme file missing: ${name}`);
  }
  return new Map([...files].sort(([a], [b]) => a.localeCompare(b, 'en')));
}

export async function buildShopifyTheme(options = {}) {
  const files = await themeFiles(options), zip = zipFiles(files), id = sha(zip);
  const outputRoot = resolve(options.outputRoot || join(projectRoot, 'releases/shopify'));
  await mkdir(outputRoot, {recursive: true});
  const staging = await mkdtemp(join(outputRoot, '.prepare-')), destination = join(outputRoot, id);
  const receipt = {id, version: JSON.parse(files.get('config/settings_schema.json'))[0].theme_version,
    files: [...files].map(([path, bytes]) => ({path, bytes: bytes.length, sha256: sha(bytes)})),
    archive: join(destination, 'panel-base-shopify.zip'), theme: join(destination, 'theme'),
    published: false, store: null};
  try {
    for (const [path, bytes] of files) {
      const target = join(staging, 'theme', path);
      await mkdir(resolve(target, '..'), {recursive: true});
      await writeFile(target, bytes, {flag: 'wx'});
    }
    await writeFile(join(staging, 'panel-base-shopify.zip'), zip, {flag: 'wx'});
    await writeFile(join(staging, 'manifest.json'), JSON.stringify(receipt, null, 2) + '\n', {flag: 'wx'});
    try { await rename(staging, destination); }
    catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
      const existing = await readFile(join(destination, 'panel-base-shopify.zip'));
      if (sha(existing) !== id) throw Error('Existing release does not match its identity');
      for (const [path, bytes] of files) {
        if (!(await readFile(join(destination, 'theme', path))).equals(bytes)) throw Error(`Existing release file changed: ${path}`);
      }
    }
    await writeFile(join(outputRoot, 'latest.json'), JSON.stringify(receipt, null, 2) + '\n');
    return receipt;
  } finally { await rm(staging, {recursive: true, force: true}); }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv.length > 2) throw Error('No arguments supported; this command only builds a local theme release.');
  const receipt = await buildShopifyTheme();
  console.log(JSON.stringify({id: receipt.id, version: receipt.version, files: receipt.files.length, archive: receipt.archive, theme: receipt.theme, published: false}, null, 2));
}
