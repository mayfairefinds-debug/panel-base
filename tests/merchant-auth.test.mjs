import test from 'node:test';
import assert from 'node:assert/strict';
import { createPasswordAuth } from '../dist/merchant/platform/auth.js';
const config = { url: 'https://fixture.supabase.co', publishableKey: 'sb_publishable_fixture' };
const payload = extra => ({ access_token: 'fixture-access', refresh_token: 'DO-NOT-RETAIN', expires_in: 3600,
  user: { id: '10000000-0000-0000-0000-000000000001', email: 'fixture@example.test', user_metadata: { role: 'owner' } }, ...extra });

test('account creation sends only email/password and never grants a session or membership', async () => {
  let captured;
  const auth = createPasswordAuth({ ...config, fetch: async (url, options) => { captured = { url, options }; return Response.json(payload().user); } });
  const result = await auth.signUp({ email: 'fixture@example.test', password: 'fixture-password' });
  assert.equal(captured.url.pathname, '/auth/v1/signup');
  assert.deepEqual(Object.keys(JSON.parse(captured.options.body)).sort(), ['email', 'password']);
  assert.deepEqual(result, { needsConfirmation: true });
  assert.ok(Object.isFrozen(result));
  const duplicate = createPasswordAuth({ ...config, fetch: async () => Response.json({ ...payload().user, identities: [] }) });
  assert.deepEqual(await duplicate.signUp({ email: 'fixture@example.test', password: 'fixture-password' }), result);
});

test('password auth posts credentials only to the configured Auth endpoint and retains only access-session fields', async () => {
  let captured;
  const auth = createPasswordAuth({ ...config, now: () => 1000, fetch: async (url, options) => { captured = { url, options }; return Response.json(payload()); } });
  const session = await auth.signIn({ email: ' fixture@example.test ', password: ' original password ' });
  assert.equal(captured.url.href, 'https://fixture.supabase.co/auth/v1/token?grant_type=password');
  assert.deepEqual(JSON.parse(captured.options.body), { email: 'fixture@example.test', password: ' original password ' });
  assert.equal(captured.options.redirect, 'error'); assert.equal(captured.options.credentials, 'omit'); assert.equal(captured.options.cache, 'no-store');
  assert.deepEqual(Object.keys(session).sort(), ['accessToken', 'expiresAt', 'user']);
  assert.deepEqual(Object.keys(session.user).sort(), ['email', 'id']);
  assert.equal(session.expiresAt, 3601000); assert.ok(Object.isFrozen(session) && Object.isFrozen(session.user));
  assert.equal(JSON.stringify(session).includes('DO-NOT-RETAIN'), false);
});

test('auth errors never expose provider details or claim success', async () => {
  for (const [status, code] of [[400, 'authentication_failed'], [401, 'authentication_failed'], [429, 'rate_limited'], [500, 'authentication_failed']]) {
    const auth = createPasswordAuth({ ...config, fetch: async () => Response.json({ msg: 'PRIVATE' }, { status }) });
    await assert.rejects(auth.signIn({ email: 'fixture@example.test', password: 'fixture' }), error => { assert.equal(error.code, code); assert.ok(!error.message.includes('PRIVATE')); return true; });
  }
  const auth = createPasswordAuth({ ...config, fetch: async () => { throw new Error('PRIVATE'); } });
  await assert.rejects(auth.signIn({ email: 'fixture@example.test', password: 'fixture' }), { code: 'network_error' });
});

test('invalid and canceled sessions cannot be released', async () => {
  for (const value of [payload({ access_token: '' }), payload({ expires_in: -1 }), payload({ user: { id: 'forged' } }), {}]) {
    const auth = createPasswordAuth({ ...config, fetch: async () => Response.json(value) });
    await assert.rejects(auth.signIn({ email: 'fixture@example.test', password: 'fixture' }), { code: 'invalid_response' });
  }
  const controller = new AbortController();
  const auth = createPasswordAuth({ ...config, fetch: async () => { controller.abort(); return Response.json(payload()); } });
  await assert.rejects(auth.signIn({ email: 'fixture@example.test', password: 'fixture', signal: controller.signal }), { name: 'AbortError' });
});

test('sign out requests only the current session and reports failed remote revocation', async () => {
  let target;
  const auth = createPasswordAuth({ ...config, fetch: async (url, options) => { target = { url, options }; return new Response(null, { status: 204 }); } });
  await auth.signOut({ accessToken: 'fixture-token' });
  assert.equal(target.url.searchParams.get('scope'), 'local');
  assert.equal(target.options.headers.Authorization, 'Bearer fixture-token');
  const denied = createPasswordAuth({ ...config, fetch: async () => new Response(null, { status: 503 }) });
  await assert.rejects(denied.signOut({ accessToken: 'fixture-token' }), /could not confirm/);
});
