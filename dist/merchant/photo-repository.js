import { DataAccessError } from './platform/supabase-rest.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function uuid(value) { if (typeof value !== 'string' || !UUID.test(value)) throw new TypeError('Expected a UUID'); return value.toLowerCase(); }
function text(value, nullable = false) { if (nullable && value === null) return null; if (typeof value !== 'string') throw new TypeError('Expected text'); return value; }
function photo(row, workspaceId, itemId) {
  if (uuid(row.workspace_id) !== workspaceId || uuid(row.item_id) !== itemId) throw new TypeError('Unexpected photo owner');
  const id = uuid(row.id), prefix = `${workspaceId}/${itemId}/${id}/`;
  function path(value, nullable = false) {
    if (nullable && value === null) return null;
    if (typeof value !== 'string' || !value.startsWith(prefix) || value.length <= prefix.length || value.length > 2048 || value.split('/').some(part => !part || part === '.' || part === '..' || /[\\\x00-\x1f\x7f]/.test(part))) throw new TypeError('Unexpected photo path');
    return value;
  }
  if (!Number.isSafeInteger(row.sort_order) || row.removed_at !== null && (typeof row.removed_at !== 'string' || !Number.isFinite(Date.parse(row.removed_at)))) throw new TypeError('Invalid photo metadata');
  return Object.freeze({ id, workspaceId, itemId, originalPath: path(row.storage_key), aiPath: path(row.ai_storage_key, true),
    filename: text(row.original_filename, true), uploadStatus: text(row.upload_status), removedAt: row.removed_at, sortOrder: row.sort_order });
}

/** Private item-photo metadata and files; RLS authorizes every request. */
export function createPhotoRepository({ reader, storage }) {
  if (typeof reader?.read !== 'function' || typeof storage?.read !== 'function') throw new TypeError('Expected metadata and file readers');
  return Object.freeze({
    async list({ workspaceId, itemId, offset = 0, accessToken, signal } = {}) {
      workspaceId = uuid(workspaceId); itemId = uuid(itemId);
      if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(offset + 50)) throw new RangeError('Invalid photo offset');
      const rows = await reader.read('inventory_photos', {
        select: 'id,workspace_id,item_id,storage_key,ai_storage_key,original_filename,sort_order,upload_status,removed_at',
        workspace_id: `eq.${workspaceId}`, item_id: `eq.${itemId}`, order: 'sort_order.asc,id.asc', offset, limit: 51,
      }, { accessToken, signal });
      signal?.throwIfAborted();
      try {
        if (!Array.isArray(rows) || rows.length > 51) throw new TypeError('Unbounded photo page');
        const photos = rows.map(row => photo(row, workspaceId, itemId));
        if (new Set(photos.map(row => row.id)).size !== photos.length) throw new TypeError('Duplicate photo');
        return Object.freeze({ photos: Object.freeze(photos.slice(0, 50)), nextOffset: photos.length > 50 ? offset + 50 : null });
      } catch { throw new DataAccessError('invalid_response', 'Photo metadata failed validation'); }
    },
    async get({ workspaceId, itemId, photoId, variant = 'original', accessToken, signal } = {}) {
      workspaceId = uuid(workspaceId); itemId = uuid(itemId); photoId = uuid(photoId);
      if (!['original', 'ai'].includes(variant)) throw new TypeError('Unknown photo version');
      // Re-read the exact metadata row rather than trusting a caller-supplied key.
      const rows = await reader.read('inventory_photos', {
        select: 'id,workspace_id,item_id,storage_key,ai_storage_key,original_filename,sort_order,upload_status,removed_at',
        workspace_id: `eq.${workspaceId}`, item_id: `eq.${itemId}`, id: `eq.${photoId}`, limit: 1,
      }, { accessToken, signal });
      signal?.throwIfAborted();
      let record;
      try {
        if (!Array.isArray(rows) || rows.length !== 1) throw new TypeError('Photo unavailable');
        record = photo(rows[0], workspaceId, itemId);
        if (record.id !== photoId) throw new TypeError('Unexpected photo');
      } catch { throw new DataAccessError('photo_unavailable', 'Photo is unavailable'); }
      const path = variant === 'ai' ? record.aiPath : record.originalPath;
      if (!path) throw new DataAccessError('photo_unavailable', 'This photo version is unavailable');
      const blob = await storage.read(path, { accessToken, signal });
      signal?.throwIfAborted();
      return blob;
    },
  });
}
