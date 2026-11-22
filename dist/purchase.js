// Site composition: a normal panel consumes the public commerce adapter.
export function mountPurchasePanel(panel, { storefront, productId, variantId, deliveryReady = false } = {}) {
  const status = panel.querySelector('[data-purchase-status]');
  const price = panel.querySelector('[data-purchase-price]');
  const buy = panel.querySelector('[data-purchase-buy]');
  const refresh = panel.querySelector('[data-purchase-refresh]');
  const next = panel.querySelector('[data-purchase-checkout]');
  let current, controller, busy = false, disposed = false;
  const listeners = new AbortController();
  function begin(message) {
    controller?.abort(); controller = new AbortController(); busy = true;
    buy.disabled = true; refresh.disabled = true; next.hidden = true; next.removeAttribute('href');
    panel.setAttribute('aria-busy', 'true'); status.textContent = message;
    return controller.signal;
  }
  function finish(signal) {
    if (disposed || signal.aborted) return;
    busy = false; refresh.disabled = false; panel.removeAttribute('aria-busy');
    buy.disabled = !(deliveryReady && current?.availableForSale);
  }
  async function load() {
    if (busy || disposed) return;
    const signal = begin('Checking availability…'); current = undefined;
    try {
      const product = await storefront.product(productId, { signal });
      if (signal.aborted || disposed) return;
      current = product?.variants?.nodes?.find(variant => variant.id === variantId);
      if (current) {
        const money = current.price;
        if (!money || !/^\d+(?:\.\d+)?$/.test(money.amount) || !/^[A-Z]{3}$/.test(money.currencyCode)) throw Error('The shop did not return a valid price.');
        price.textContent = `${new Intl.NumberFormat(undefined, { style: 'currency', currency: money.currencyCode }).format(Number(money.amount))} ${money.currencyCode}`;
      } else price.textContent = '$19 USD · planned price';
      status.textContent = !current ? 'This starter is not available to purchase yet.' : !current.availableForSale ? 'This starter is currently unavailable.' : !deliveryReady ? 'Download delivery is being prepared. Purchases will open here when ready.' : 'Ready to purchase. Shopify confirms the final total at checkout.';
    } catch (error) {
      if (!signal.aborted && !disposed) { current = undefined; status.textContent = error.message || 'Could not check availability. Please try again.'; }
    } finally { finish(signal); }
  }
  async function checkout() {
    if (busy || disposed || !deliveryReady || !current?.availableForSale) return;
    const signal = begin('Preparing your checkout…');
    try {
      const url = await storefront.checkout(variantId, { signal });
      if (signal.aborted || disposed) return;
      next.href = url; next.hidden = false;
      status.textContent = 'Your checkout is ready. Continue to Shopify to pay; no payment has been taken yet.';
      // A separate explicit link avoids asynchronous popup blockers and preserves this workspace.
    } catch (error) {
      if (!signal.aborted && !disposed) { current = undefined; status.textContent = error.message || 'Could not prepare checkout. Please try again.'; }
    } finally { finish(signal); }
  }
  refresh.addEventListener('click', load, { signal: listeners.signal });
  buy.addEventListener('click', checkout, { signal: listeners.signal });
  buy.disabled = true;
  return Object.freeze({ load, dispose() { disposed = true; controller?.abort(); listeners.abort(); next.removeAttribute('href'); next.hidden = true; buy.disabled = true; panel.removeAttribute('aria-busy'); } });
}
