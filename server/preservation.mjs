import { createHash } from 'node:crypto';

// Explicit data-only surfaces. Auth credentials, vaults, functions and code are excluded.
export const SOURCE_RELATIONS = Object.freeze([
  'public.ai_usage_events', 'public.audit_events', 'public.idempotency_keys', 'public.inventory_adjustments',
  'public.inventory_items', 'public.inventory_photos', 'public.item_pricing_records', 'public.mayfaire_preferences',
  'public.research_jobs', 'public.research_results', 'public.research_sources', 'public.right2inv_approval_receipts',
  'public.right2inv_feedback_totals', 'public.right2inv_owner_allowances', 'public.sale_outcomes',
  'public.shopify_connections', 'public.shopify_product_mappings', 'public.shopify_publish_jobs', 'public.webhook_deliveries',
  'public.workspace_members', 'public.workspaces', 'right2inv_private.adventure_events',
  'right2inv_private.adventure_practice', 'right2inv_private.adventure_publish_operations',
  'right2inv_private.adventure_settings', 'right2inv_private.adventure_shows', 'storage.buckets', 'storage.objects',
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HASH = /^[a-f0-9]{64}$/;
function identity(value) { if (!UUID.test(value)) throw new TypeError('Expected import UUID'); return value; }
function relation(value) { if (!SOURCE_RELATIONS.includes(value)) throw new TypeError('Unknown source relation'); return value; }
const literal = value => `'${String(value).replaceAll("'", "''")}'`;
export const hash = value => createHash('sha256').update(value).digest('hex');

export function sourceManifestSQL() {
  return SOURCE_RELATIONS.map(name => `select ${literal(name)} as relation, count(*)::int as records,
    coalesce(sum(octet_length(raw)),0)::bigint::text as bytes,
    encode(sha256(convert_to(coalesce(string_agg(raw,E'\\n' order by raw collate "C"),''),'UTF8')),'hex') as sha256
    from (select to_jsonb(t)::text as raw from ${name} t) records`).join(' union all ');
}
export function sourcePageSQL(name, offset, limit = 40) {
  relation(name);
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new RangeError('Invalid export page');
  return `select row_number() over(order by raw collate "C")::int as ordinal,raw
    from (select to_jsonb(t)::text as raw from ${name} t) records
    order by raw collate "C" offset ${offset} limit ${limit}`;
}
export function verifySourceRecords(manifest, records) {
  relation(manifest.relation);
  if (!Array.isArray(records) || records.length !== manifest.records || !HASH.test(manifest.sha256)) throw new Error('Source record count/hash mismatch');
  const sorted = [...records].sort((a,b) => a.ordinal-b.ordinal);
  let bytes = 0;
  for (let index = 0; index < sorted.length; index++) {
    const row = sorted[index];
    if (row.ordinal !== index+1 || typeof row.raw !== 'string') throw new Error('Incomplete or duplicate source page');
    const parsed = JSON.parse(row.raw);
    if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error('Invalid source record');
    bytes += Buffer.byteLength(row.raw);
  }
  if (String(bytes) !== String(manifest.bytes) || hash(sorted.map(row => row.raw).join('\n')) !== manifest.sha256) throw new Error('Source data changed or was truncated');
  return sorted;
}
export function archivePageSQL(importId, name, records) {
  identity(importId); relation(name);
  if (!Array.isArray(records) || !records.length || records.length > 100) throw new RangeError('Expected a bounded archive page');
  const values = records.map(row => {
    if (!Number.isSafeInteger(row.ordinal) || row.ordinal < 1 || typeof row.raw !== 'string') throw new TypeError('Invalid record');
    const encoded = Buffer.from(row.raw).toString('base64');
    return `(${literal(importId)},${literal(name)},${row.ordinal},convert_from(decode('${encoded}','base64'),'UTF8')::jsonb,${literal(hash(row.raw))})`;
  });
  return `insert into merchant_private.source_records(import_id,relation,ordinal,payload,sha256)
    values ${values.join(',')} on conflict(import_id,relation,ordinal) do nothing`;
}
export function finalizeArchiveSQL(importId) {
  identity(importId);
  return `begin; do $$ begin
    if (select count(*) from merchant_private.source_manifests where import_id=${literal(importId)}) <> ${SOURCE_RELATIONS.length}
      then raise exception 'Incomplete source manifests'; end if;
    if exists (
      select 1 from merchant_private.source_manifests m left join lateral (
        select count(*)::int as records,coalesce(sum(octet_length(payload::text)),0)::bigint as bytes,
          encode(sha256(convert_to(coalesce(string_agg(payload::text,E'\\n' order by ordinal),''),'UTF8')),'hex') as sha256
        from merchant_private.source_records r where r.import_id=m.import_id and r.relation=m.relation
      ) actual on true where m.import_id=${literal(importId)}
        and (m.records<>actual.records or m.bytes<>actual.bytes or m.sha256<>actual.sha256)
    ) then raise exception 'Archive count, byte length or content hash differs from source'; end if;
    end $$;
    update merchant_private.import_runs set status='archived' where id=${literal(importId)} and status='preparing'; commit`;
}

export function verifyFilesSQL(importId) {
  identity(importId); const id = literal(importId);
  return `begin; do $$ begin
    if not exists(select 1 from merchant_private.import_runs where id=${id} and status='archived')
      then raise exception 'A complete archive is required'; end if;
    if exists (
      select 1 from merchant_private.source_records r
      left join merchant_private.file_verifications v on v.import_id=r.import_id and v.bucket_id=r.payload->>'bucket_id' and v.name=r.payload->>'name'
      left join storage.objects target on target.bucket_id=v.bucket_id and target.name=v.name
      where r.import_id=${id} and r.relation='storage.objects'
        and (v.name is null or target.name is null or v.bytes is distinct from (r.payload->'metadata'->>'size')::bigint
          or v.bytes is distinct from (target.metadata->>'size')::bigint
          or v.source_sha256 is distinct from v.target_sha256)
    ) then raise exception 'Original file verification is incomplete'; end if;
    if (select count(*) from merchant_private.file_verifications where import_id=${id}) <>
       (select records from merchant_private.source_manifests where import_id=${id} and relation='storage.objects')
      then raise exception 'File verification count mismatch'; end if;
    end $$;
    update merchant_private.import_runs set status='files_verified' where id=${id}; commit`;
}

/** Publish preserved item/photo/history data only after file-byte verification. */
export function projectInventorySQL(importId) {
  identity(importId);
  const id = literal(importId);
  return `begin; do $$ begin
    if not exists(select 1 from merchant_private.import_runs where id=${id} and status='files_verified')
      then raise exception 'Verified originals are required before inventory import'; end if;
    if exists(select 1 from public.inventory_items i join merchant_private.import_runs r on i.workspace_id=r.target_workspace_id where r.id=${id})
      then raise exception 'Destination inventory is not empty; reconcile before retrying'; end if;
    end $$;
    insert into public.inventory_items select (jsonb_populate_record(null::public.inventory_items,payload)).*
      from merchant_private.source_records where import_id=${id} and relation='public.inventory_items';
    insert into public.inventory_photos select (jsonb_populate_record(null::public.inventory_photos,payload)).*
      from merchant_private.source_records where import_id=${id} and relation='public.inventory_photos';
    insert into public.item_pricing_records
      select (jsonb_populate_record(null::public.item_pricing_records,
        r.payload || jsonb_build_object('source_actor_user_id',r.payload->'actor_user_id','actor_user_id',
          (select mapping.identity_map->>(r.payload->>'actor_user_id') from merchant_private.import_runs mapping where mapping.id=${id})))).*
      from merchant_private.source_records r where import_id=${id} and relation='public.item_pricing_records';
    do $$ declare name text; expected integer; actual integer; begin
      foreach name in array array['inventory_items','inventory_photos','item_pricing_records'] loop
        select records into expected from merchant_private.source_manifests where import_id=${id} and relation='public.'||name;
        execute format('select count(*) from public.%I where workspace_id=(select target_workspace_id from merchant_private.import_runs where id=%L)',name,${id}) into actual;
        if actual<>expected then raise exception 'Projection count mismatch for %',name; end if;
      end loop;
    end $$;
    update merchant_private.import_runs set status='imported',completed_at=now() where id=${id}; commit`;
}
