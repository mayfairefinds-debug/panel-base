import { DataAccessError } from './supabase-rest.js';

const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const MAX_BYTES = 16 * 1024 * 1024;

/** Authenticated raster-image downloads. Credentials never enter image URLs. */
export function createPrivatePhotoReader({ url, publishableKey, fetch: request = globalThis.fetch }) {
  const origin = new URL(url);
  if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw new TypeError('Expected an HTTPS project origin');
  if (typeof publishableKey !== 'string' || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) throw new TypeError('Expected a publishable key');
  if (typeof request !== 'function') throw new TypeError('Expected fetch');
  return Object.freeze({
    async read(path, { accessToken, signal } = {}) {
      if (typeof path !== 'string' || path.length > 2048 || path.split('/').some(part => !part || part === '.' || part === '..' || /[\\\x00-\x1f\x7f]/.test(part))) throw new TypeError('Invalid photo path');
      if (typeof accessToken !== 'string' || !accessToken || /\s/.test(accessToken)) throw new DataAccessError('authentication_required', 'Sign in before loading photos');
      signal?.throwIfAborted();
      const target = new URL(`/storage/v1/object/authenticated/inventory-originals/${path.split('/').map(encodeURIComponent).join('/')}`, origin);
      let response;
      try {
        response = await request(target, {
          method: 'GET', headers: { apikey: publishableKey, Authorization: `Bearer ${accessToken}`, Accept: [...TYPES].join(', ') },
          credentials: 'omit', cache: 'no-store', redirect: 'error', signal,
        });
      } catch {
        signal?.throwIfAborted();
        throw new DataAccessError('network_error', 'Unable to reach the photo service');
      }
      signal?.throwIfAborted();
      if (!response.ok) throw new DataAccessError(response.status === 401 ? 'authentication_required' : response.status === 403 ? 'access_denied' : 'photo_unavailable', 'Photo could not be loaded');
      const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
      const length = response.headers.get('content-length');
      if (!TYPES.has(type) || !response.body || length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_BYTES)) {
        await response.body?.cancel().catch(() => {});
        throw new DataAccessError('invalid_photo', 'Unsupported or oversized photo');
      }
      const stream = response.body.getReader(), chunks = [];
      let size = 0;
      try {
        while (true) {
          signal?.throwIfAborted();
          const { value, done } = await stream.read();
          signal?.throwIfAborted();
          if (done) break;
          size += value.byteLength;
          if (size > MAX_BYTES) throw new DataAccessError('invalid_photo', 'Photo exceeds the size limit');
          chunks.push(value);
        }
        if (!size) throw new DataAccessError('invalid_photo', 'Photo is empty');
        return new Blob(chunks, { type });
      } catch (error) {
        await stream.cancel().catch(() => {});
        signal?.throwIfAborted();
        throw error instanceof DataAccessError ? error : new DataAccessError('network_error', 'Photo download was interrupted');
      } finally { stream.releaseLock(); }
    },
  });
}
