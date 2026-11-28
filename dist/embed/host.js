export async function createHost(target, { signal } = {}) {
  if (!(target instanceof HTMLElement) || !target.isConnected || target.ownerDocument !== document) throw new TypeError('Target must be a connected element in this document');
  const host = document.createElement('div');
  host.dataset.panelBaseEmbed = '';
  const shadow = host.attachShadow({ mode: 'open' });
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet'; sheet.href = new URL('./embed.css', import.meta.url).href;
  const owner = document.createElement('div'); owner.className = 'owner';
  shadow.append(sheet, owner);
  try {
    await new Promise((resolve, reject) => {
      const finish = error => { clearTimeout(timer); sheet.onload = sheet.onerror = null; signal?.removeEventListener('abort', abort); error ? reject(error) : resolve(); };
      const abort = () => finish(signal.reason || new DOMException('Aborted', 'AbortError'));
      const timer = setTimeout(() => finish(new Error('Embed stylesheet timed out')), 15000);
      sheet.onload = () => finish(); sheet.onerror = () => finish(new Error('Embed stylesheet unavailable'));
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) { abort(); return; }
      target.append(host);
    });
    return { host, owner, dispose: () => host.remove() };
  } catch (error) { host.remove(); throw error; }
}
