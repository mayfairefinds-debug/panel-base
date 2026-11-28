import { MAX_MANIFEST_BYTES, publicURL } from './manifest.js';
export { mount } from './runtime.js';
const installs = new WeakMap();
async function readManifest(url, signal) {
  const response = await fetch(publicURL(url, { local: true }), { signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', mode: 'cors' });
  if (!response.ok) throw new Error(`Manifest HTTP ${response.status}`);
  const reader = response.body.getReader(), chunks = []; let size = 0;
  try {
    for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > MAX_MANIFEST_BYTES) throw new Error('Manifest too large'); chunks.push(value); }
  } finally { await reader.cancel(); reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
/** Bootstrap one explicit script, with cancellation on removal and an idempotent handle. */
export function install(script) {
  if (installs.has(script)) return installs.get(script);
  if (!(script instanceof HTMLScriptElement) || !script.isConnected) throw new TypeError('Install requires a connected script');
  const controller = new AbortController(); let runtime, disposed = false;
  const timeout = setTimeout(() => controller.abort(new Error('Embed load timed out')), 20000);
  const observer = new MutationObserver(() => { if (!script.isConnected) dispose(); });
  const dispose = () => { if (disposed) return; disposed = true; clearTimeout(timeout); observer.disconnect(); controller.abort(); runtime?.dispose(); installs.delete(script); };
  observer.observe(document.documentElement, { childList: true, subtree: true });
  const ready = (async () => {
    try {
      const manifest = await readManifest(script.dataset.panelBaseConfig, controller.signal);
      const { mount } = await import('./runtime.js');
      runtime = await mount({ target: document.body, manifest, signal: controller.signal });
      clearTimeout(timeout);
      script.dispatchEvent(new CustomEvent('panel-base-ready', { detail: runtime }));
      return runtime;
    } catch (error) { dispose(); script.dispatchEvent(new CustomEvent('panel-base-error', { detail: error.message })); throw error; }
  })();
  // Automatic installs report on their own script and never cause unhandled rejection.
  ready.catch(() => {});
  const handle = Object.freeze({ ready, dispose }); installs.set(script, handle); return handle;
}
function bootstrap() {
  for (const script of document.querySelectorAll('script[type="module"][data-panel-base-config]')) {
    if (script.src === import.meta.url) install(script);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap, { once: true }); else bootstrap();
