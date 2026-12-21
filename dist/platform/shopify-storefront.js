// Public commerce adapter. No Admin credentials, buyer records or browser storage.
export const STOREFRONT_PRODUCT_QUERY = `query PanelBaseProduct($id: ID!) {
  product(id: $id) { id title description onlineStoreUrl images(first: 12) { nodes { url altText } } variants(first: 20) {
    nodes { id title availableForSale requiresShipping price { amount currencyCode } }
    pageInfo { hasNextPage }
  } }
}`;
export const STOREFRONT_CATALOG_QUERY = `query PanelBaseCatalog($first: Int!, $after: String) {
  products(first: $first, after: $after) {
    nodes { id title description availableForSale featuredImage { url altText }
      priceRange { minVariantPrice { amount currencyCode } }
    }
    pageInfo { hasNextPage endCursor }
  }
}`;
export const STOREFRONT_COLLECTION_QUERY = `query MayfaireCollection($handle: String!, $first: Int!, $after: String) {
  collection(handle: $handle) { products(first: $first, after: $after) {
    nodes { id title description availableForSale featuredImage { url altText }
      priceRange { minVariantPrice { amount currencyCode } }
    }
    pageInfo { hasNextPage endCursor }
  } }
}`;
export const STOREFRONT_CART_MUTATION = `mutation PanelBaseCheckout($input: CartInput!) {
  cartCreate(input: $input) {
    cart { checkoutUrl totalQuantity lines(first: 20) {
      nodes { quantity merchandise { ... on ProductVariant { id } } }
    } }
    userErrors { field message }
    warnings { code message }
  }
}`;

export class StorefrontError extends Error {
  constructor(code, message) { super(message); this.name = 'StorefrontError'; this.code = code; }
}
const fail = (code, message) => { throw new StorefrontError(code, message); };
const validId = (id, kind) => typeof id === 'string' && new RegExp(`^gid://shopify/${kind}/[0-9]+$`).test(id);

export function createShopifyStorefront({ shop, apiVersion = '2026-10', checkoutHosts = [], fetcher = globalThis.fetch, timeoutMs = 15000 } = {}) {
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop || '')) throw new TypeError('Use the store’s myshopify.com hostname.');
  if (!/^20\d{2}-(01|04|07|10)$/.test(apiVersion)) throw new TypeError('Use a stable Shopify API version.');
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) throw new TypeError('Invalid storefront timeout.');
  const allowed = new Set([shop]);
  for (const host of checkoutHosts) {
    const url = new URL(`https://${host}`);
    if (url.hostname !== host || url.port || url.username || url.password || url.pathname !== '/') throw new TypeError('Invalid checkout hostname.');
    allowed.add(host);
  }
  const endpoint = `https://${shop}/api/${apiVersion}/graphql.json`;
  async function request(query, variables, signal) {
    const timeout = AbortSignal.timeout(timeoutMs);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    combined.throwIfAborted();
    try {
      const response = await fetcher(endpoint, {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }), signal: combined,
      });
      if (!response.ok) fail('unavailable', 'The shop could not be reached. Please try again.');
      const result = await response.json();
      combined.throwIfAborted();
      if (result.errors?.length || !result.data) fail('provider', 'The shop could not complete this request. Please try again.');
      return result.data;
    } catch (error) {
      if (signal?.aborted) throw signal.reason;
      if (error instanceof StorefrontError) throw error;
      if (timeout.aborted) fail('timeout', 'The shop took too long to respond. Please try again.');
      fail('unavailable', 'The shop could not be reached. Please try again.');
    }
  }
  return Object.freeze({
    async product(id, { signal } = {}) {
      if (!validId(id, 'Product')) throw new TypeError('Invalid product ID.');
      const product = (await request(STOREFRONT_PRODUCT_QUERY, { id }, signal)).product ?? null;
      if (product && (product.id !== id || !Array.isArray(product.variants?.nodes))) fail('provider', 'The shop returned an incomplete product.');
      return product;
    },
    async catalog({ first = 12, after = null, collectionHandle = null, signal } = {}) {
      if (!Number.isInteger(first) || first < 1 || first > 20 || (after !== null && (typeof after !== 'string' || after.length > 2048))) throw new TypeError('Invalid catalog page.');
      if (collectionHandle !== null) {
        if (typeof collectionHandle !== 'string' || !/^[a-z0-9][a-z0-9-]{0,199}$/.test(collectionHandle)) throw new TypeError('Invalid collection handle.');
        const data = await request(STOREFRONT_COLLECTION_QUERY, { handle: collectionHandle, first, after }, signal);
        if (data.collection === null) return { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } };
        if (!Array.isArray(data.collection?.products?.nodes) || !data.collection.products.pageInfo) fail('provider', 'The shop returned an incomplete collection.');
        return data.collection.products;
      }
      const data = await request(STOREFRONT_CATALOG_QUERY, { first, after }, signal);
      if (!Array.isArray(data.products?.nodes) || !data.products.pageInfo) fail('provider', 'The shop returned an incomplete catalog.');
      return data.products;
    },
    async checkout(variantId, { signal } = {}) {
      const ids = Array.isArray(variantId) ? [...variantId] : [variantId];
      if (!ids.length || ids.length > 20 || new Set(ids).size !== ids.length || ids.some(id => !validId(id, 'ProductVariant'))) throw new TypeError('Choose 1–20 distinct variant IDs.');
      const data = await request(STOREFRONT_CART_MUTATION, { input: { lines: ids.map(merchandiseId => ({ merchandiseId, quantity: 1 })) } }, signal);
      const result = data.cartCreate, cart = result?.cart, lines = cart?.lines?.nodes;
      if (result?.userErrors?.length || result?.warnings?.length || cart?.totalQuantity !== ids.length || lines?.length !== ids.length || new Set(lines?.map(line => line.merchandise?.id)).size !== ids.length || lines.some(line => line.quantity !== 1 || !ids.includes(line.merchandise?.id))) {
        fail('cart', 'This item could not be added as requested. Check its availability and try again.');
      }
      let url;
      try { url = new URL(cart.checkoutUrl); } catch { fail('checkout', 'The shop did not return a valid checkout link.'); }
      if (url.protocol !== 'https:' || url.username || url.password || url.port || !allowed.has(url.hostname) || !/^\/(?:checkouts|cart)(?:\/|$)/.test(url.pathname)) fail('checkout', 'The shop did not return an approved checkout link.');
      return url.href;
    },
  });
}
