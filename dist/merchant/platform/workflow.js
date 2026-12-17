/** Original application API contracts, bound to the host's current memory session. */
export function createWorkflowClient({ fetch: request = globalThis.fetch } = {}) {
  return Object.freeze({
    async call(path, { accessToken, workspaceId, method = 'GET', body, signal } = {}) {
      if (!/^\/(preferences|shows|studio|intake|items|organizer|connectors|connections|workspaces|tokens|marketplaces)(?:\/[a-zA-Z0-9-]+)*(?:\?[a-zA-Z0-9_=&-]+)?$/.test(path)) throw new TypeError('Unknown inventory operation');
      if (!accessToken || typeof accessToken !== 'string' || /\s/.test(accessToken) || (path!=='/workspaces'&&!(path==='/tokens'&&method==='GET')&&!/^[0-9a-f-]{36}$/i.test(workspaceId))) throw new Error('Sign in and choose your workspace.');
      signal?.throwIfAborted();
      let response;
      try {
        response = await request(`/api/merchant${path}`, { method, signal, credentials: path==='/connections/shopify/authorize'?'same-origin':'omit', cache: 'no-store', redirect: 'error',
          headers: { Authorization: `Bearer ${accessToken}`, ...(workspaceId?{'X-Workspace-ID': workspaceId}:{}), 'X-Mayfaire': '1', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
          body: body === undefined ? undefined : JSON.stringify(body) });
      } catch {
        signal?.throwIfAborted();
        throw new Error('Could not reach Merchant’s Square. Your current item is kept for retry.');
      }
      signal?.throwIfAborted();
      let result;
      try { result = await response.json(); } catch { throw new Error('The inventory service returned an unreadable response. Your item is kept.'); }
      signal?.throwIfAborted();
      if (!response.ok) { const error = new Error(typeof result?.error === 'string' ? result.error : 'The request could not finish.'); error.status = response.status; throw error; }
      return result;
    },
  });
}
