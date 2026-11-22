// Email confirmation may return a provider-issued session in the URL. This app
// requires explicit password sign-in and never retains callback credentials.
const callback = new URLSearchParams(location.hash.slice(1));
if (callback.has('access_token') || callback.has('refresh_token')) history.replaceState(null, '', location.pathname + location.search);
import('./main.js').catch(() => {
  document.querySelector('#merchant-startup').textContent = 'Merchant’s Square could not load. Refresh this page to try again.';
});
