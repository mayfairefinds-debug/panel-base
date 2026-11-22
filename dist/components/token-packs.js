import { monetizationCatalog } from '../core/monetization.js';
import { element } from '../atoms/ui.js';
import { stack } from '../atoms/layout.js';

/** Optional presentation only. No payment, wallet, account state or token mutations. */
export function createTokenPacks({ catalog, enabled = false } = {}) {
  let current = monetizationCatalog(catalog), active = false, disposed = false;
  const root = stack([]); root.dataset.tokenPacks = '';
  function render() {
    if (!active) { root.replaceChildren(element('p', {}, 'Token & pack preview is disabled.')); return; }
    const resources = new Map(current.resources.map(resource => [resource.id, resource]));
    const cards = current.packs.map(pack => element('article', { 'data-token-pack': pack.id, 'data-atom': 'surface', style: { padding: '12px' } }, [
      element('span', { 'data-atom': 'badge' }, 'EXAMPLE PACK'), element('h3', {}, pack.title), element('p', {}, pack.description),
      element('ul', {}, pack.contents.map(item => element('li', {}, `${item.quantity.toLocaleString('en-US')} ${resources.get(item.resourceId).label}`))),
      element('p', { 'data-pack-price': '' }, pack.priceLabel === null ? 'Price not configured' : `${pack.priceLabel} · display example only`),
      element('button', { type: 'button', 'data-atom': 'button', disabled: true }, 'Checkout not configured'),
    ]));
    root.replaceChildren(
      element('span', { 'data-atom': 'badge', 'data-tone': 'accent' }, 'OPTIONAL PREVIEW'),
      element('p', {}, 'Example catalog only. No wallet, payments or active benefits are connected.'),
      element('section', { 'data-wallet-status': '', 'aria-label': 'Token wallet status' }, [element('h3', {}, 'Token wallet'), element('strong', {}, 'Not connected'), element('p', {}, 'A spendable balance will come from your account service. No tokens are granted or charged here.')]),
      element('h3', {}, 'Example packs'),
      ...(cards.length ? cards : [element('p', {}, 'No packs configured. The host program supplies its own catalog.')]),
      element('details', {}, [element('summary', {}, 'Room to grow'), element('p', {}, 'Programs can define different usage units and mixed access bundles. Cost estimates, receipts and new payment providers can attach later. Paid tokens, player skills and the player bag stay separate.')]),
    );
  }
  root.configure = ({ catalog: nextCatalog = current, enabled: nextEnabled = active } = {}) => {
    if (disposed) return;
    if (typeof nextEnabled !== 'boolean') throw new TypeError('Preview enablement must be boolean');
    const validated = monetizationCatalog(nextCatalog);
    current = validated; active = nextEnabled; render();
  };
  Object.defineProperties(root, { catalog: { get: () => current }, enabled: { get: () => active } });
  root.dispose = () => { disposed = true; };
  root.configure({ enabled });
  return root;
}
