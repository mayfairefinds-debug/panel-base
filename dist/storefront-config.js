// Public owner storefront configuration, independently replaceable in a site copy.
// deliveryReady is a sales-readiness switch, never purchase authorization.
export const STOREFRONT_CONFIG = Object.freeze({
  shop: '0jtvzy-41.myshopify.com',
  apiVersion: '2026-10',
  checkoutHosts: Object.freeze(['mayfairefinds.store', 'mayfairefinds.myshopify.com']),
  productId: 'gid://shopify/Product/8424922153029',
  variantId: 'gid://shopify/ProductVariant/46465256161349',
  deliveryReady: false,
});
