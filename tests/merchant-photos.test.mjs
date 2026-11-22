import test from 'node:test';
import assert from 'node:assert/strict';
import { createPrivatePhotoReader } from '../dist/merchant/platform/storage.js';
import { createPhotoRepository } from '../dist/merchant/photo-repository.js';
import { createPhotoSource } from '../dist/merchant/photo-source.js';

const workspaceId = '10000000-0000-0000-0000-000000000001';
const itemId = '20000000-0000-0000-0000-000000000001';
const photoId = '30000000-0000-0000-0000-000000000001';
const path = `${workspaceId}/${itemId}/${photoId}/original.jpg`;
const config = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_fixture' };
const row = (extra = {}) => ({ id: photoId, workspace_id: workspaceId, item_id: itemId, storage_key: path,
  ai_storage_key: path.replace('original.jpg', 'ai.jpg'), original_filename: '<original>.jpg', sort_order: 0, upload_status: 'uploaded', removed_at: null, ...extra });
const blob = () => new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });
const deferred = () => { let resolve; const promise = new Promise(done => resolve = done); return { promise, resolve }; };

test('private photo transport uses only authenticated header credentials and bounded raster bytes', async () => {
  const calls = [];
  const transport = createPrivatePhotoReader({ ...config, fetch: async (...args) => { calls.push(args); return new Response(blob()); } });
  await assert.rejects(transport.read(path), { code: 'authentication_required' });
  assert.equal(calls.length, 0);
  const result = await transport.read(path, { accessToken: 'fixture-token' });
  assert.equal(result.type, 'image/jpeg'); assert.equal(result.size, 3);
  const [url, options] = calls[0];
  assert.equal(url.pathname, `/storage/v1/object/authenticated/inventory-originals/${path}`);
  assert.equal(url.search, ''); assert.equal(url.href.includes('fixture-token'), false);
  assert.equal(options.headers.Authorization, 'Bearer fixture-token');
  assert.equal(options.headers.apikey, config.publishableKey);
  assert.deepEqual([options.method, options.credentials, options.cache, options.redirect], ['GET', 'omit', 'no-store', 'error']);
});

test('private photo transport rejects unsafe configuration, paths, types, sizes and late responses', async () => {
  assert.throws(() => createPrivatePhotoReader({ ...config, url: 'https://user:secret@example.test' }));
  assert.throws(() => createPrivatePhotoReader({ ...config, publishableKey: 'sb_secret_test' }));
  let calls = 0;
  const transport = createPrivatePhotoReader({ ...config, fetch: async () => { calls++; return new Response(blob()); } });
  for (const invalid of ['../original.jpg', 'a//b', 'a/./b', 'a\\b', 'a/\n/b']) await assert.rejects(transport.read(invalid, { accessToken: 'fixture' }));
  const controller = new AbortController(); controller.abort();
  await assert.rejects(transport.read(path, { accessToken: 'fixture', signal: controller.signal }), { name: 'AbortError' });
  assert.equal(calls, 0);
  for (const response of [new Response('svg', { headers: { 'content-type': 'image/svg+xml' } }),
    new Response(blob(), { headers: { 'content-type': 'image/jpeg', 'content-length': '20000000' } }),
    new Response(new Uint8Array(16 * 1024 * 1024 + 1), { headers: { 'content-type': 'image/jpeg' } }),
    new Response('', { headers: { 'content-type': 'image/jpeg' } })]) {
    await assert.rejects(createPrivatePhotoReader({ ...config, fetch: async () => response }).read(path, { accessToken: 'fixture' }), { code: 'invalid_photo' });
  }
  const later = new AbortController();
  await assert.rejects(createPrivatePhotoReader({ ...config, fetch: async () => { later.abort(); return new Response(blob()); } })
    .read(path, { accessToken: 'fixture', signal: later.signal }), { name: 'AbortError' });
  await assert.rejects(createPrivatePhotoReader({ ...config, fetch: async () => new Response('PRIVATE ERROR', { status: 403 }) })
    .read(path, { accessToken: 'fixture' }), error => error.code === 'access_denied' && !error.message.includes('PRIVATE'));
});

test('photo repository binds metadata and downloads to explicit workspace/item/photo identities', async () => {
  const calls = [], downloads = [];
  let records = [row()];
  const repository = createPhotoRepository({ reader: { read: async (...args) => { calls.push(args); return records; } },
    storage: { read: async (...args) => { downloads.push(args); return blob(); } } });
  const page = await repository.list({ workspaceId, itemId, accessToken: 'first' });
  assert.equal(calls[0][0], 'inventory_photos'); assert.equal(calls[0][1].item_id, `eq.${itemId}`);
  assert.equal(calls[0][1].workspace_id, `eq.${workspaceId}`); assert.equal(calls[0][1].limit, 51);
  assert.equal(calls[0][1].order, 'sort_order.asc,id.asc');
  assert.ok(Object.isFrozen(page) && Object.isFrozen(page.photos) && Object.isFrozen(page.photos[0]));
  assert.equal(page.photos[0].filename, '<original>.jpg');
  await repository.get({ workspaceId, itemId, photoId, variant: 'ai', accessToken: 'second' });
  assert.equal(calls.at(-1)[1].id, `eq.${photoId}`);
  assert.equal(downloads[0][0], path.replace('original.jpg', 'ai.jpg')); assert.equal(downloads[0][1].accessToken, 'second');
  records = [row({ workspace_id: itemId })];
  await assert.rejects(repository.list({ workspaceId, itemId }), { code: 'invalid_response' });
  await assert.rejects(repository.get({ workspaceId, itemId, photoId }), { code: 'photo_unavailable' });
  records = [row({ storage_key: `${workspaceId}/foreign.jpg` })];
  await assert.rejects(repository.list({ workspaceId, itemId }), { code: 'invalid_response' });
  records = [row(), row()]; await assert.rejects(repository.list({ workspaceId, itemId }), { code: 'invalid_response' });
  records = []; await assert.rejects(repository.get({ workspaceId, itemId, photoId }), { code: 'photo_unavailable' });
  assert.equal(downloads.length, 1, 'Rejected metadata never reaches Storage');
});

test('photo pagination keeps every preserved record and an explicit next offset', async () => {
  const rows = Array.from({ length: 51 }, (_, n) => {
    const id = `30000000-0000-0000-0000-${String(n + 1).padStart(12, '0')}`;
    return row({ id, storage_key: `${workspaceId}/${itemId}/${id}/original.jpg`, ai_storage_key: null });
  });
  const repository = createPhotoRepository({ reader: { read: async () => rows }, storage: { read: async () => blob() } });
  const page = await repository.list({ workspaceId, itemId }); assert.equal(page.photos.length, 50); assert.equal(page.nextOffset, 50);
  rows.pop(); assert.equal((await repository.list({ workspaceId, itemId })).nextOffset, null);
});

test('photo state rejects stale item/file responses and clears bytes on disconnect/disposal', async () => {
  const pendingList = deferred(), pendingFile = deferred(); let oldSignal;
  const changes = [];
  const repository = {
    list: async options => options.itemId === 'old' ? pendingList.promise : { photos: [{ id: photoId, aiPath: 'ai' }], nextOffset: null },
    get: async options => { if (options.variant === 'original') { oldSignal = options.signal; return pendingFile.promise; } return blob(); },
  };
  const source = createPhotoSource({ repository, onChange: state => changes.push(state) });
  const old = source.connect({ workspaceId, itemId: 'old', accessToken: 'first' });
  const current = source.connect({ workspaceId, itemId, accessToken: 'second' });
  await new Promise(resolve => setImmediate(resolve));
  await source.select(photoId, 'ai');
  assert.equal(source.state.variant, 'ai'); assert.equal(source.state.phase, 'ready'); assert.equal(oldSignal.aborted, true);
  pendingList.resolve({ photos: [{ id: 'old-photo' }], nextOffset: null }); pendingFile.resolve(blob()); await Promise.all([old, current]);
  assert.equal(source.state.selectedId, photoId); assert.equal(source.state.variant, 'ai');
  source.disconnect(); assert.equal(source.state.blob, null); assert.deepEqual(source.state.photos, []);
  source.dispose(); assert.equal(source.state.phase, 'disconnected'); assert.throws(() => source.connect({}));
  assert.ok(changes.every(state => Object.isFrozen(state)));
});
