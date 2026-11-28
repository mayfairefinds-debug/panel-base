import { readFile, writeFile, mkdir, lstat } from 'node:fs/promises';
import { resolve, dirname, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { zipFiles } from './release/zip.mjs';
const repository = fileURLToPath(new URL('../', import.meta.url));
export function scopedTokens(source) {
  return '/* Generated from ../tokens.css by package:embed. Do not edit. */\n' + source.replaceAll(':root', ':host').replace(/(?<!\()\[data-([^\]]+)\]/g, ':host([data-$1])').replace(/((?:--[a-z0-9-]+|color-scheme):[^;}]+)(?=[;}])/gi, '$1!important');
}
export function scopedRecordStyles(source) {
  return '/* Generated from ../library.css. Recipe styles cannot reach panel chrome or the host. */\n@scope ([data-record-details]) {\n' + source.replace(/^@import[^\n]*\n/gm, '') + '\n}\n';
}
const allowed = path => /^(?:embed|core|platform|atoms|components|display|charts|presets)\/[a-z0-9/-]+\.(?:js|css|json|html)$/.test(path) || path === 'checklist.js';
const entries = ['embed/loader.js', 'embed/index.html', 'embed/builder.js', 'embed/builder.css', 'embed/example.json'];
function references(path, source) {
  const refs = [];
  if (path.endsWith('.js')) {
    for (const match of source.matchAll(/\b(?:import|export)\s+(?:[^;'"\n]*?\sfrom\s*)?['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]|new URL\(\s*['"]([^'"]+)['"]\s*,\s*import.meta.url/g)) refs.push(match[1] || match[2] || match[3]);
  }
  if (path.endsWith('.css')) for (const match of source.matchAll(/@import\s+['"]([^'"]+)['"]|url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)) refs.push(match[1] || match[2]);
  if (path.endsWith('.html')) for (const match of source.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)\s*=\s*['"]([^'"]+)['"]/g)) refs.push(match[1]);
  return refs;
}
export async function embedFiles({ root = repository } = {}) {
  const files = new Map(), queue = [...entries, 'embed/embed.css'];
  while (queue.length) {
    const path = queue.shift(); if (files.has(path)) continue;
    if (!allowed(path)) throw new Error(`Forbidden embed dependency: ${path}`);
    const full = resolve(root, 'dist', path);
    // Refuse symlinks in every segment, including directories.
    let part = resolve(root, 'dist');
    for (const name of path.split('/')) { part = resolve(part, name); if ((await lstat(part)).isSymbolicLink()) throw new Error(`Symlink dependency: ${path}`); }
    if (!(await lstat(full)).isFile()) throw new Error(`Not a file: ${path}`);
    const bytes = path === 'embed/tokens.css' ? Buffer.from(scopedTokens(await readFile(resolve(root, 'dist/tokens.css'), 'utf8'))) : path === 'embed/record.css' ? Buffer.from(scopedRecordStyles(await readFile(resolve(root, 'dist/library.css'), 'utf8'))) : await readFile(full);
    files.set(path, bytes);
    for (const reference of references(path, bytes.toString('utf8'))) {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(reference)) throw new Error(`Nonlocal dependency: ${path} → ${reference}`);
      queue.push(posix.normalize(posix.join(posix.dirname(path), reference)));
    }
  }
  return files;
}
export async function packageEmbed({ output = resolve(repository, 'releases/embed') } = {}) {
  const { version } = JSON.parse(await readFile(resolve(repository, 'package.json'), 'utf8'));
  const files = await embedFiles(), hash = bytes => createHash('sha256').update(bytes).digest('hex');
  const manifest = { version, files: [...files].sort(([a], [b]) => a.localeCompare(b)).map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: hash(bytes) })) };
  files.set('checksums.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'));
  files.set('README.txt', Buffer.from(`Panel Base Embed ${version}\nUpload this folder under an immutable versioned HTTPS path. Entry: embed/loader.js. Example public config: embed/example.json. Self-hosting only; no hosted config service.\nServe JS as text/javascript, CSS as text/css, JSON as application/json. For public cross-origin modules/config/styles send Access-Control-Allow-Origin: *. Never enable credentials.\nCSP: permit your asset origin in script-src, style-src and connect-src. Existing Web Components use inline shadow styles and style attributes: hosts must allow those or this embed is unsupported. No eval required.\nRemove the install script to remove an automatic embed; API users call dispose(). Documentation: docs/UNIVERSAL-EMBED.md in source repository. Browser assets are inspectable, not DRM. No paid ZIP, backend, credentials or visitor collection.\n`));
  const versionRoot = resolve(output, version); await mkdir(versionRoot, { recursive: true });
  for (const [path, bytes] of files) { const destination = resolve(versionRoot, path); await mkdir(dirname(destination), { recursive: true }); await writeFile(destination, bytes); }
  const archive = zipFiles(files), zip = resolve(output, `panel-base-embed-${version}.zip`); await writeFile(zip, archive);
  await writeFile(zip + '.sha256', hash(archive) + '\n');
  return { version, zip, files: files.size, bytes: [...files.values()].reduce((sum, bytes) => sum + bytes.length, 0), loaderBytes: files.get('embed/loader.js').length };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) console.log(JSON.stringify(await packageEmbed(), null, 2));
