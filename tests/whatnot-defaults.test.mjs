import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { whatnotDefaults, whatnotSetupInstructions } from '../dist/merchant/whatnot-defaults.js';
import { preferences } from '../dist/merchant/legacy/preferences.mjs';
import { createApp } from '../server/merchant/router.mjs';

test('Whatnot setup keeps prices and manual activation through preference round trips', () => {
  const expected = { enabled: true, discountPercent: 75, durationSeconds: 30, availableAtFullPrice: true, purchaseLimit: 1, reserveForLive: false, preserveBinPrice: true, startFlashSales: false };
  assert.deepEqual(preferences().whatnot, expected);
  assert.deepEqual(preferences(preferences({ whatnot: { preserveBinPrice: false, startFlashSales: true, price: 1 } })).whatnot, expected);
  const text = whatnotSetupInstructions(expected);
  for (const phrase of ['existing Buy It Now price', '75% off', '30 seconds', 'full-price purchasing enabled', 'purchase limit to 1', 'Reserve for Live disabled', 'Do not start']) assert.ok(text.includes(phrase));
  for (const value of [{ discountPercent: 100 }, { durationSeconds: 0 }, { purchaseLimit: 1.5 }, { enabled: 'true' }]) assert.throws(() => whatnotDefaults(value));
});

test('authenticated preferences inherit and save Whatnot defaults without provider calls or changing other settings', async () => {
  const workspace = 'b6000000-0000-0000-0000-000000000001', user = 'a6000000-0000-0000-0000-000000000001';
  let own = { defaults: { cost: '4.00' }, shows: { channel: 'whatnot' } }, writes = 0;
  const server = createApp({ config: { url: 'https://fixture.invalid', key: 'fixture' }, fetchImpl: async (url, options) => {
    const path = new URL(url).pathname;
    if (path === '/auth/v1/user') return Response.json({ id: user });
    if (path === '/rest/v1/workspace_members') return Response.json([{ workspace_id: workspace, role: 'owner' }]);
    if (path === '/rest/v1/mayfaire_preferences') return Response.json([{ preferences: own }]);
    if (path === '/rest/v1/workspace_preferences') return Response.json([{ preferences: { whatnot: { durationSeconds: 60 } } }]);
    if (path === '/rest/v1/rpc/merchant_save_preferences') { own = JSON.parse(options.body).p_preferences; writes++; return Response.json(own); }
    throw Error('Unexpected provider or backend call');
  } });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/merchant/preferences`;
    const headers = { Authorization: 'Bearer fixture', 'X-Workspace-ID': workspace, 'X-Mayfaire': '1', 'Content-Type': 'application/json' };
    assert.equal((await fetch(url)).status, 403);
    const initial = await (await fetch(url, { headers })).json();
    assert.equal(initial.preferences.whatnot.durationSeconds, 60);
    const response = await fetch(url, { headers, method: 'PUT', body: JSON.stringify({ ...initial.preferences, whatnot: whatnotDefaults() }) });
    assert.equal(response.status, 200);
    const saved = await response.json();
    assert.deepEqual(saved.preferences.whatnot, whatnotDefaults());
    assert.equal(saved.preferences.defaults.cost, '4.00');
    assert.equal(writes, 1);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
