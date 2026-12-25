export async function exportSpaceZip(spaceId, appName, toolsForSpace, onProgress) {
  onProgress?.('Collecting file list…');

  const tools = toolsForSpace(spaceId);
  if (!tools.length) throw new Error('No tools in this Space');

  // Trace all JS imports starting from each tool's implementation
  const files = new Map();
  const traced = new Set();

  async function traceJS(path) {
    const normalized = normalizePath(path);
    if (traced.has(normalized)) return;
    traced.add(normalized);
    let text;
    try {
      const res = await fetch(normalized);
      if (!res.ok) return;
      text = await res.text();
      files.set(normalized, text);
    } catch { return; }
    const importPattern = /\b(?:import|export)\s+(?:[^;'"\n]*?\sfrom\s*)?['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g;
    for (const match of text.matchAll(importPattern)) {
      const ref = (match[1] || match[2])?.split(/[?#]/)[0];
      if (!ref || /^[a-z][a-z0-9+.-]*:/i.test(ref)) continue;
      const target = resolvePath(normalized, ref);
      await traceJS(target);
    }
  }

  async function traceCSS(path) {
    const normalized = normalizePath(path);
    if (traced.has(normalized)) return;
    traced.add(normalized);
    let text;
    try {
      const res = await fetch(normalized);
      if (!res.ok) return;
      text = await res.text();
      files.set(normalized, text);
    } catch { return; }
    for (const match of text.matchAll(/@import\s+['"]([^'"]+)['"]|url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)) {
      const ref = (match[1] || match[2])?.split(/[?#]/)[0];
      if (!ref || /^[a-z][a-z0-9+.-]*:|^data:/i.test(ref)) continue;
      const target = resolvePath(normalized, ref);
      if (target.endsWith('.css')) await traceCSS(target);
      else {
        try {
          const res = await fetch(target);
          if (res.ok) files.set(target, await res.text());
        } catch {}
      }
    }
  }

  // Trace tool implementations
  onProgress?.('Tracing tool dependencies…');
  for (const tool of tools) {
    if (tool.implementation) {
      await traceJS(tool.implementation.replace(/^\.\//, ''));
    }
  }

  // Shared foundation
  onProgress?.('Collecting shared layers…');
  const shared = [
    'startup.js', 'app.js',
    'atoms/ui.js', 'atoms/layout.js', 'atoms/icon.js',
    'components/panels.js', 'components/workspace.js',
    'core/layout.js', 'core/panel-geometry.js', 'core/panel-settings.js',
    'core/data.js', 'core/configuration-layouts.js',
    'core/workspace-commands.js',
    'registry/loader.js',
  ];
  for (const path of shared) await traceJS(path);
  await traceCSS('tokens.css');
  await traceCSS('atoms/atoms.css');
  await traceCSS('style.css');

  // Registry entries
  for (const tool of tools) {
    await traceJS(`registry/tools/${tool.id}.js`);
  }
  await traceJS(`registry/spaces/${spaceId}.js`);
  await traceJS('registry/tools/index.js');
  await traceJS('registry/spaces/index.js');

  // Favicon
  try {
    const res = await fetch('favicon.svg');
    if (res.ok) files.set('favicon.svg', await res.text());
  } catch {}

  // Generate entry point: current page HTML with single-space lock
  onProgress?.('Generating entry point…');
  const html = document.documentElement.outerHTML;
  const entryHtml = '<!doctype html>\n' + html
    .replace(/id="workspace"/, `id="workspace" data-single-space="${spaceId}"`)
    .replace(/<title>[^<]*<\/title>/, `<title>${appName}</title>`);
  files.set('index.html', entryHtml);

  // Build ZIP
  onProgress?.(`Building ZIP (${files.size} files)…`);
  const zipBlob = buildZipBlob(files);

  // Trigger download
  const slug = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '');
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);

  onProgress?.(`Downloaded ${slug}.zip (${files.size} files, ${(zipBlob.size / 1024).toFixed(0)} KB)`);
  return { fileCount: files.size, bytes: zipBlob.size };
}

function normalizePath(path) {
  const parts = path.split('/').filter(Boolean);
  const result = [];
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..' && result.length) result.pop();
    else if (part !== '..') result.push(part);
  }
  return result.join('/');
}

function resolvePath(from, ref) {
  if (!ref.startsWith('.')) return normalizePath(ref);
  const dir = from.includes('/') ? from.slice(0, from.lastIndexOf('/')) : '';
  return normalizePath(dir + '/' + ref);
}

function buildZipBlob(files) {
  const encoder = new TextEncoder();
  const entries = [...files].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const [path, content] of entries) {
    const nameBytes = encoder.encode(path);
    const dataBytes = typeof content === 'string' ? encoder.encode(content) : new Uint8Array(content);
    const crc = crc32(dataBytes);

    // Local file header (store, no compression)
    const local = new ArrayBuffer(30);
    const lv = new DataView(local);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // stored
    lv.setUint16(12, 33, true); // date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true); // compressed
    lv.setUint32(22, dataBytes.length, true); // uncompressed
    lv.setUint16(26, nameBytes.length, true);

    localParts.push(new Uint8Array(local), nameBytes, dataBytes);

    // Central directory entry
    const central = new ArrayBuffer(46);
    const cv = new DataView(central);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x800, true);
    cv.setUint16(10, 0, true); // stored
    cv.setUint16(14, 33, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);

    centralParts.push(new Uint8Array(central), nameBytes);
    offset += 30 + nameBytes.length + dataBytes.length;
  }

  const dirSize = centralParts.reduce((s, p) => s + p.length, 0);
  const end = new ArrayBuffer(22);
  const ev = new DataView(end);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, dirSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...localParts, ...centralParts, new Uint8Array(end)], { type: 'application/zip' });
}

function crc32(bytes) {
  const table = crc32.table || (crc32.table = Uint32Array.from({ length: 256 }, (_, v) => {
    for (let n = 0; n < 8; n++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
    return v >>> 0;
  }));
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
