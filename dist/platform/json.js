/** Public-data adapter. Authenticated requests belong in a separate service. */
export async function fetchJSON(url, { signal, fetcher = fetch } = {}) {
  const response = await fetcher(url, { signal, credentials: 'omit' });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}
