import test from 'node:test';
import assert from 'node:assert/strict';
import { SOURCE_RELATIONS, sourceManifestSQL, sourcePageSQL, verifySourceRecords, hash, archivePageSQL, finalizeArchiveSQL, verifyFilesSQL, projectInventorySQL } from '../server/preservation.mjs';
const id = '10000000-0000-0000-0000-000000000001';
const records = [{ ordinal: 1, raw: '{"id": "one", "text": "Original Ω"}' }, { ordinal: 2, raw: '{"id": "two"}' }];
const manifest = { relation: 'public.inventory_items', records: 2, bytes: String(records.reduce((n,row)=>n+Buffer.byteLength(row.raw),0)), sha256: hash(records.map(row=>row.raw).join('\n')) };

test('preservation verifies complete exact UTF-8 records, counts, order and hashes', () => {
  assert.equal(verifySourceRecords(manifest, records).length, 2);
  assert.equal(verifySourceRecords(manifest, records.toReversed())[0].ordinal, 1);
  for (const invalid of [records.slice(0,1), [records[0],records[0]], [{ ...records[0], raw: '{"changed":true}' },records[1]]]) {
    assert.throws(()=>verifySourceRecords(manifest,invalid));
  }
  assert.throws(()=>verifySourceRecords({ ...manifest, bytes: '1' },records));
  assert.throws(()=>verifySourceRecords({ ...manifest, sha256: '0'.repeat(64) },records));
});

test('source queries are allowlisted reads and retain JSON bigints as text', () => {
  assert.equal(SOURCE_RELATIONS.length, 28);
  assert.ok(!SOURCE_RELATIONS.some(name=>/auth\.|vault\./.test(name)));
  const sql = sourceManifestSQL();
  assert.match(sql,/to_jsonb\(t\)::text/); assert.match(sql,/sha256/);
  assert.doesNotMatch(sql,/\b(insert|update|delete|create|alter)\b/i);
  assert.throws(()=>sourcePageSQL('auth.users',0));
  assert.throws(()=>sourcePageSQL('public.inventory_items;delete from public.workspaces',0));
  for (const offset of [-1, Infinity, 1.5]) assert.throws(()=>sourcePageSQL('public.inventory_items',offset));
});

test('archive encoding treats hostile strings as data and cannot overwrite retained originals', () => {
  const raw = JSON.stringify({ text: "'); drop table public.inventory_items; -- \\ Ω", number: '9223372036854775807' });
  const sql = archivePageSQL(id,'public.inventory_items',[{ordinal:1,raw}]);
  assert.ok(sql.includes(Buffer.from(raw).toString('base64')));
  assert.doesNotMatch(sql,/drop table/); assert.match(sql,/do nothing/);
  assert.throws(()=>archivePageSQL("x'",'public.inventory_items',records));
});

test('publication requires verified originals and refuses to overwrite destination inventory', () => {
  assert.match(finalizeArchiveSQL(id),/Archive count, byte length or content hash differs/);
  assert.match(verifyFilesSQL(id),/File verification count mismatch/);
  assert.match(verifyFilesSQL(id),/v.bytes is distinct from \(target.metadata/);
  const sql = projectInventorySQL(id);
  assert.match(sql,/status='files_verified'/); assert.match(sql,/Destination inventory is not empty/);
  assert.match(sql,/source_actor_user_id/); assert.match(sql,/completed_at=now/);
  assert.doesNotMatch(sql,/\b(delete|truncate)\b/i);
  assert.throws(()=>projectInventorySQL('invalid'));
});
