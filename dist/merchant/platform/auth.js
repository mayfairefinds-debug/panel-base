import { DataAccessError, createSupabaseReader } from './supabase-rest.js';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Supabase Auth password flow. The application owns an in-memory access session. */
export function createPasswordAuth({ url, publishableKey, fetch: request = globalThis.fetch, now = Date.now }) {
  createSupabaseReader({ url, publishableKey, fetch: request }); // Same trusted origin/key contract.
  async function send(path, { body, accessToken, signal } = {}) {
    signal?.throwIfAborted();
    let response;
    try {
      response = await request(new URL(`/auth/v1/${path}`, url), {
        method: 'POST', headers: { apikey: publishableKey, 'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'omit', redirect: 'error', cache: 'no-store', signal,
      });
    } catch {
      signal?.throwIfAborted();
      throw new DataAccessError('network_error', 'Unable to reach sign-in. Check your connection and try again.');
    }
    signal?.throwIfAborted();
    if (!response.ok) {
      if (response.status === 429) throw new DataAccessError('rate_limited', 'Too many attempts. Wait before trying again.');
      throw new DataAccessError('authentication_failed', 'Sign-in failed. Check your credentials and account confirmation.');
    }
    return response;
  }
  return Object.freeze({
    async signUp({ email, password, signal }) {
      if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) throw new TypeError('Email and password are required');
      let response;
      try { response = await send('signup', { body: { email: email.trim(), password }, signal }); }
      catch (error) {
        if (error.code === 'authentication_failed') throw new DataAccessError('signup_failed', 'Account creation could not be completed. Check the address and password requirements.');
        throw error;
      }
      let value;
      try { value = await response.json(); } catch { signal?.throwIfAborted(); throw new DataAccessError('invalid_response', 'Account creation returned an invalid response.'); }
      signal?.throwIfAborted();
      if (!UUID.test(value?.user?.id ?? value?.id ?? '')) throw new DataAccessError('invalid_response', 'Account creation returned an invalid response.');
      // Confirmed-email projects obfuscate existing addresses. Never claim a new
      // identity, expose user metadata, or accept signup as workspace membership.
      return Object.freeze({ needsConfirmation: !value.access_token });
    },
    async signIn({ email, password, signal }) {
      if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) throw new TypeError('Email and password are required');
      const response = await send('token?grant_type=password', { body: { email: email.trim(), password }, signal });
      let value;
      try { value = await response.json(); } catch { signal?.throwIfAborted(); throw new DataAccessError('invalid_response', 'Sign-in returned an invalid response.'); }
      signal?.throwIfAborted();
      if (typeof value?.access_token !== 'string' || !value.access_token || /\s/.test(value.access_token)
        || !UUID.test(value.user?.id || '') || typeof value.user?.email !== 'string'
        || !Number.isSafeInteger(value.expires_in) || value.expires_in <= 0 || value.expires_in > 604800) {
        throw new DataAccessError('invalid_response', 'Sign-in returned an invalid session.');
      }
      const expiresAt = now() + value.expires_in * 1000;
      // Do not retain passwords, refresh tokens, user metadata or provider identities.
      return Object.freeze({ accessToken: value.access_token, expiresAt,
        user: Object.freeze({ id: value.user.id, email: value.user.email }) });
    },
    async signOut({ accessToken, signal }) {
      if (typeof accessToken !== 'string' || !accessToken || /\s/.test(accessToken)) throw new TypeError('Expected access token');
      try { await send('logout?scope=local', { accessToken, signal }); }
      catch (error) { throw new DataAccessError(error.code || 'signout_failed', 'Local sign-out is complete, but the service could not confirm session revocation.'); }
    },
  });
}
