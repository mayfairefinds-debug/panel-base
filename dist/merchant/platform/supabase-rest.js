/** Read-only Data API transport. The host supplies each session; nothing is stored. */
export class DataAccessError extends Error {
  constructor(code, message) { super(message); this.name = 'DataAccessError'; this.code = code; }
}

export function createSupabaseReader({ url, publishableKey, fetch: request = globalThis.fetch }) {
  const origin = new URL(url);
  if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new TypeError('Expected an HTTPS project origin');
  }
  if (typeof publishableKey !== 'string' || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
    throw new TypeError('Expected a publishable key; secret and legacy keys are not accepted');
  }
  if (typeof request !== 'function') throw new TypeError('Expected fetch');

  return Object.freeze({
    async read(table, parameters, { accessToken, signal } = {}) {
      if (!/^[a-z][a-z0-9_]*$/.test(table)) throw new TypeError('Invalid table');
      if (typeof accessToken !== 'string' || !accessToken || /\s/.test(accessToken)) {
        throw new DataAccessError('authentication_required', 'Sign in before loading workspace data');
      }
      signal?.throwIfAborted();
      const target = new URL(`/rest/v1/${table}`, origin);
      target.search = new URLSearchParams(parameters).toString();
      let response;
      try {
        response = await request(target, {
          method: 'GET', headers: { apikey: publishableKey, Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
          credentials: 'omit', cache: 'no-store', redirect: 'error', signal,
        });
      } catch {
        signal?.throwIfAborted();
        throw new DataAccessError('network_error', 'Unable to reach the data service');
      }
      signal?.throwIfAborted();
      if (!response.ok) {
        const code = response.status === 401 ? 'authentication_required' : response.status === 403 ? 'access_denied' : 'service_error';
        throw new DataAccessError(code, code === 'authentication_required' ? 'Sign in again to load workspace data' : 'Unable to load workspace data');
      }
      let rows;
      try { rows = await response.json(); }
      catch {
        signal?.throwIfAborted();
        throw new DataAccessError('invalid_response', 'The data service returned an invalid response');
      }
      signal?.throwIfAborted();
      if (!Array.isArray(rows)) throw new DataAccessError('invalid_response', 'Expected a data page');
      return rows;
    },
  });
}
