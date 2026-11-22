import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

test('offline import verifier requires every original, fresh source and destination byte', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'base-import-verification-'));
  const importId = '10000000-0000-0000-0000-000000000001';
  const workspaceId = '20000000-0000-0000-0000-000000000002';
  const run = () => spawnSync(process.execPath, ['scripts/verify-import-files.mjs', directory], { encoding: 'utf8' });
  try {
    await writeFile(join(directory, 'manifest.json'), JSON.stringify({ importId, workspaceId, tables: [{ relation: 'storage.objects', records: 2 }] }));
    for (const bucket of ['inventory-originals', 'business-logos']) {
      for (const stage of ['source-files', 'source-check', 'target-files']) {
        const root = stage === 'source-files' ? join(directory, stage, bucket, workspaceId) : join(directory, stage, bucket);
        await mkdir(root, { recursive: true });
        await writeFile(join(root, 'original.bin'), Buffer.from([0, 1, 128, 255]));
      }
    }
    const success = run();
    assert.equal(success.status, 0, success.stderr);
    assert.equal(JSON.parse(success.stdout).files, 2);
    assert.equal(JSON.parse(success.stdout).bytes, 8);
    assert.match(await readFile(join(directory, 'file-verification.sql'), 'utf8'), /File verification count mismatch/);
    const target = join(directory, 'target-files', 'inventory-originals', 'original.bin');
    await writeFile(target, Buffer.from([0, 1, 128, 254]));
    assert.notEqual(run().status, 0, 'Equal-length byte corruption must fail');
    await writeFile(target, Buffer.from([0, 1, 128, 255]));
    const extra = join(directory, 'target-files', 'inventory-originals', 'extra.bin');
    await writeFile(extra, 'extra');
    assert.notEqual(run().status, 0, 'Unexpected files must fail');
    await unlink(extra);
    await unlink(join(directory, 'source-check', 'inventory-originals', 'original.bin'));
    assert.notEqual(run().status, 0, 'Missing freshly read source must fail');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
