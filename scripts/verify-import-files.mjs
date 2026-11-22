import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, join, relative } from 'node:path';
import { hash, verifyFilesSQL } from '../server/preservation.mjs';

// Offline only: produce evidence SQL after comparing freshly downloaded source
// and destination bytes with the retained originals. This script does no I/O to
// Supabase and never executes the generated SQL.
const directory = resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('Usage: node scripts/verify-import-files.mjs <private-import-directory>');
const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'));
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if (!uuid.test(manifest.importId) || !uuid.test(manifest.workspaceId)) throw new Error('Invalid manifest identity');
const literal = value => `'${String(value).replaceAll("'", "''")}'`;
async function files(root) {
  const result = new Set();
  async function walk(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const child = join(path, entry.name);
      if (entry.isDirectory()) await walk(child);
      else if (entry.isFile()) result.add(relative(root, child).split('\\').join('/'));
      else throw new Error('Unexpected non-regular import file');
    }
  }
  await walk(root);
  return result;
}
const rows = [];
let totalBytes = 0;
for (const bucket of ['inventory-originals', 'business-logos']) {
  const retained = join(directory, 'source-files', bucket, manifest.workspaceId);
  const source = join(directory, 'source-check', bucket);
  const target = join(directory, 'target-files', bucket);
  const [originalFiles, sourceFiles, targetFiles] = await Promise.all([files(retained), files(source), files(target)]);
  if (originalFiles.size !== sourceFiles.size || originalFiles.size !== targetFiles.size ||
      [...originalFiles].some(name => !sourceFiles.has(name) || !targetFiles.has(name))) {
    throw new Error(`Incomplete or extra files in ${bucket}`);
  }
  for (const name of [...originalFiles].sort()) {
    const [original, currentSource, destination] = await Promise.all([
      readFile(join(retained, name)), readFile(join(source, name)), readFile(join(target, name)),
    ]);
    const digest = hash(original);
    if (hash(currentSource) !== digest || hash(destination) !== digest) throw new Error(`File bytes differ: ${bucket}/${name}`);
    const key = `${manifest.workspaceId}/${name}`;
    rows.push(`(${literal(manifest.importId)},${literal(bucket)},${literal(key)},${original.length},${literal(digest)},${literal(digest)})`);
    totalBytes += original.length;
  }
}
const expected = manifest.tables.find(table => table.relation === 'storage.objects')?.records;
if (rows.length !== expected) throw new Error('File count differs from source manifest');
const sql = `begin;
do $$ begin
  if not exists(select 1 from merchant_private.import_runs where id=${literal(manifest.importId)} and status='archived')
    then raise exception 'A complete archive is required'; end if;
end $$;
insert into merchant_private.file_verifications(import_id,bucket_id,name,bytes,source_sha256,target_sha256)
values ${rows.join(',\n')}
on conflict(import_id,bucket_id,name) do nothing;
commit;
${verifyFilesSQL(manifest.importId)};\n`;
await writeFile(join(directory, 'file-verification.sql'), sql, { mode: 0o600 });
const report = { importId: manifest.importId, files: rows.length, bytes: totalBytes, algorithm: 'SHA-256', verifiedAt: new Date().toISOString() };
await writeFile(join(directory, 'file-verification.json'), JSON.stringify(report, null, 2), { mode: 0o600 });
console.log(JSON.stringify(report));
