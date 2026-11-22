import { DataAccessError } from './platform/supabase-rest.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNS = 'id,workspace_id,title,sku,status,quantity,currency_code,intake_cost_minor,suggested_price_minor,approved_price_minor,version,created_at,updated_at,archived_at';
function uuid(value) {
  if (typeof value !== 'string' || !UUID.test(value)) throw new TypeError('Expected a workspace or item UUID');
  return value.toLowerCase();
}
function integer(value, nullable = false) {
  if (nullable && value === null) return null;
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('Expected an exact nonnegative integer');
  return value;
}
function text(value, nullable = false) {
  if (nullable && value === null) return null;
  if (typeof value !== 'string') throw new TypeError('Expected text');
  return value;
}
function timestamp(value, nullable = false) {
  if (nullable && value === null) return null;
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw new TypeError('Expected a timestamp');
  return value;
}
function item(row, workspaceId) {
  if (uuid(row.workspace_id) !== workspaceId) throw new TypeError('Unexpected workspace');
  const version = integer(row.version);
  if (!version || !/^[A-Z]{3}$/.test(row.currency_code)) throw new TypeError('Invalid inventory version or currency');
  return Object.freeze({
    id: uuid(row.id), workspaceId,
    title: text(row.title, true), sku: text(row.sku, true), status: text(row.status),
    quantity: integer(row.quantity), currencyCode: row.currency_code,
    intakeCostMinor: integer(row.intake_cost_minor), suggestedPriceMinor: integer(row.suggested_price_minor, true),
    approvedPriceMinor: integer(row.approved_price_minor, true), version,
    createdAt: timestamp(row.created_at), updatedAt: timestamp(row.updated_at), archivedAt: timestamp(row.archived_at, true),
  });
}

/** Business adapter, outside the reusable kit. RLS remains the authority. */
export function createInventoryRepository({ reader }) {
  if (typeof reader?.read !== 'function') throw new TypeError('Expected a data reader');
  async function load(workspaceId, filters, options, maximum) {
    const rows = await reader.read('inventory_items', { select: COLUMNS, workspace_id: `eq.${workspaceId}`, ...filters }, options);
    options?.signal?.throwIfAborted();
    try {
      if (!Array.isArray(rows) || rows.length > maximum) throw new TypeError('Unbounded response');
      const records = rows.map(row => item(row, workspaceId));
      if (new Set(records.map(record => record.id)).size !== records.length) throw new TypeError('Duplicate inventory');
      return records;
    } catch {
      throw new DataAccessError('invalid_response', 'Inventory data failed validation');
    }
  }
  return Object.freeze({
    async list({ workspaceId, offset = 0, limit = 50, accessToken, signal } = {}) {
      workspaceId = uuid(workspaceId);
      if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isSafeInteger(offset + limit)) {
        throw new RangeError('Expected a nonnegative offset and page size from 1 to 100');
      }
      const records = await load(workspaceId, { order: 'created_at.desc,id.desc', offset, limit: limit + 1 }, { accessToken, signal }, limit + 1);
      const hasMore = records.length > limit;
      return Object.freeze({ items: Object.freeze(records.slice(0, limit)), nextOffset: hasMore ? offset + limit : null });
    },
    async get({ workspaceId, itemId, accessToken, signal } = {}) {
      workspaceId = uuid(workspaceId); itemId = uuid(itemId);
      const records = await load(workspaceId, { id: `eq.${itemId}`, limit: 1 }, { accessToken, signal }, 1);
      if (records.length && records[0].id !== itemId) throw new DataAccessError('invalid_response', 'Unexpected inventory item');
      return records[0] ?? null;
    },
  });
}
