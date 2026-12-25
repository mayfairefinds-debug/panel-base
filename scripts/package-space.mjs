import { readFile, writeFile, mkdir, lstat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, join, posix, dirname, relative } from 'node:path';
import { TOOL_ENTRIES } from '../dist/registry/tools/index.js';
import { SPACE_ENTRIES } from '../dist/registry/spaces/index.js';
import { Registry } from '../dist/registry/loader.js';
import { verifyReferences } from './package-panel-base.mjs';
import { sha256 } from './release/verify.mjs';
import { zipFiles } from './release/zip.mjs';

const repository = fileURLToPath(new URL('../', import.meta.url));
const dist = join(repository, 'dist');
const toolRegistry = new Registry(TOOL_ENTRIES);
const spaceRegistry = new Registry(SPACE_ENTRIES);

async function traceImports(entryPath, collected = new Map()) {
  const normalized = posix.normalize(entryPath);
  if (collected.has(normalized)) return collected;

  const absolute = join(dist, normalized);
  let bytes;
  try { bytes = await readFile(absolute); }
  catch { return collected; }
  collected.set(normalized, bytes);

  const source = bytes.toString('utf8');
  const importPattern = /\b(?:import|export)\s+(?:[^;'"\n]*?\sfrom\s*)?['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(importPattern)) {
    const ref = (match[1] || match[2]).split(/[?#]/)[0];
    if (!ref || /^[a-z][a-z0-9+.-]*:/i.test(ref)) continue;
    const target = posix.normalize(posix.join(posix.dirname(normalized), ref));
    await traceImports(target, collected);
  }
  return collected;
}

async function collectCSSImports(cssPath, collected = new Map()) {
  const normalized = posix.normalize(cssPath);
  if (collected.has(normalized)) return collected;

  const absolute = join(dist, normalized);
  let bytes;
  try { bytes = await readFile(absolute); }
  catch { return collected; }
  collected.set(normalized, bytes);

  const source = bytes.toString('utf8');
  for (const match of source.matchAll(/@import\s+['"]([^'"]+)['"]|url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)) {
    const ref = (match[1] || match[2])?.split(/[?#]/)[0];
    if (!ref || /^[a-z][a-z0-9+.-]*:|^data:/i.test(ref)) continue;
    const target = posix.normalize(posix.join(posix.dirname(normalized), ref));
    if (target.endsWith('.css')) await collectCSSImports(target, collected);
    else {
      try { collected.set(target, await readFile(join(dist, target))); }
      catch { /* optional asset */ }
    }
  }
  return collected;
}

function generateEntryPoint(sourceHtml, space, tools, appName) {
  const toolIds = new Set(tools.map(t => t.id));
  let html = sourceHtml;

  // Lock workspace to this Space
  html = html.replace(
    /id="workspace"/,
    `id="workspace" data-single-space="${space.id}"`
  );

  // Replace title
  const name = appName || space.name;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${name}</title>`);

  // Pre-populate the Space switcher with just this Space (disabled in app.js)
  html = html.replace(
    /(<select[^>]*id="workspace-configuration"[^>]*>)<\/select>/,
    `$1<option value="${space.id}" selected>${name}</option></select>`
  );

  return html;
}

export async function collectSpacePayload(spaceId, { appName } = {}) {
  const space = spaceRegistry.get(spaceId);
  if (!space) throw Error(`Unknown space: ${spaceId}`);

  const tools = space.tools.map(id => toolRegistry.get(id)).filter(Boolean);
  if (tools.length === 0) throw Error(`Space "${spaceId}" has no registered tools`);

  const files = new Map();

  // Trace each tool's implementation and all its imports
  for (const tool of tools) {
    if (tool.implementation) {
      await traceImports(tool.implementation.replace(/^\.\//, ''), files);
    }
  }

  // Always include shared foundation files the workspace needs
  const sharedEntries = [
    'atoms/ui.js', 'atoms/layout.js', 'atoms/icon.js',
    'atoms/atoms.css', 'tokens.css', 'style.css',
    'components/panels.js', 'components/workspace.js',
    'core/layout.js', 'core/panel-geometry.js', 'core/panel-settings.js',
    'core/data.js', 'core/configuration-layouts.js',
    'core/workspace-commands.js',
    'registry/loader.js',
    'favicon.svg',
  ];
  for (const entry of sharedEntries) {
    if (!files.has(entry)) {
      await traceImports(entry, files);
    }
  }

  // CSS files
  await collectCSSImports('tokens.css', files);
  await collectCSSImports('atoms/atoms.css', files);
  await collectCSSImports('style.css', files);

  // Space and tool registry entries (data, not code — include for self-description)
  const spaceFile = `registry/spaces/${spaceId}.js`;
  try { files.set(spaceFile, await readFile(join(dist, spaceFile))); } catch {}
  for (const tool of tools) {
    const toolFile = `registry/tools/${tool.id}.js`;
    try { files.set(toolFile, await readFile(join(dist, toolFile))); } catch {}
  }

  // Generate Single Space entry point
  const sourceHtml = (await readFile(join(dist, 'index.html'))).toString('utf8');
  const entryHtml = generateEntryPoint(sourceHtml, space, tools, appName);
  files.set('index.html', Buffer.from(entryHtml));

  // Include startup loader and the full app module
  await traceImports('startup.js', files);
  await traceImports('app.js', files);

  // Build manifest
  const name = appName || space.name;
  const { version } = JSON.parse(await readFile(join(repository, 'package.json'), 'utf8'));
  const fileList = [...files].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: sha256(bytes) }));
  const contentHash = sha256(JSON.stringify({ spaceId, version, files: fileList }));

  const manifest = {
    schemaVersion: 1,
    product: name,
    version,
    kind: 'space-apk',
    spaceId,
    toolCount: tools.length,
    tools: tools.map(t => t.id),
    contentHash,
    fileCount: files.size,
    totalBytes: [...files.values()].reduce((s, b) => s + b.length, 0),
    files: fileList,
  };

  return { files, manifest, space, tools };
}

export async function buildSpacePackage(spaceId, { appName, outputRoot } = {}) {
  outputRoot = outputRoot || join(repository, 'releases', 'spaces');
  const { files, manifest } = await collectSpacePayload(spaceId, { appName });
  const dirName = `${manifest.product.toLowerCase().replace(/\s+/g, '-')}-${manifest.version}-${manifest.contentHash.slice(0, 12)}`;
  const outputDir = join(outputRoot, dirName);
  await mkdir(outputDir, { recursive: true });

  for (const [path, bytes] of files) {
    const target = join(outputDir, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }

  await writeFile(join(outputDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  // Also produce a ZIP
  const zipBytes = zipFiles(files);
  const zipPath = join(outputRoot, `${dirName}.zip`);
  await writeFile(zipPath, zipBytes);

  return { directory: outputDir, zip: zipPath, manifest };
}

// CLI: node scripts/package-space.mjs <spaceId> [--name "App Name"]
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const spaceId = args.find(a => !a.startsWith('--'));
  const nameIdx = args.indexOf('--name');
  const appName = nameIdx >= 0 ? args[nameIdx + 1] : undefined;

  if (!spaceId) {
    console.log('Usage: node scripts/package-space.mjs <spaceId> [--name "App Name"]');
    console.log('Available spaces:', SPACE_ENTRIES.map(s => s.id).join(', '));
    process.exit(0);
  }

  try {
    const result = await buildSpacePackage(spaceId, { appName });
    console.log(JSON.stringify({
      space: result.manifest.spaceId,
      name: result.manifest.product,
      tools: result.manifest.toolCount,
      files: result.manifest.fileCount,
      bytes: result.manifest.totalBytes,
      directory: result.directory,
      zip: result.zip,
    }, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
