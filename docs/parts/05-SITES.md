# Part 05 — Sites and Shopify theme

**Purpose:** reuse the UI kit in separate public websites and in a Shopify Liquid storefront theme.

**Code:** `apps/panel-base/`, `apps/mayfaire-fire/`, public site assets; `themes/panel-base-shopify/` Liquid sections/templates/snippets/assets; `scripts/build-shopify-theme.mjs` and theme checks.

**Rules:** a theme uses Shopify-native product/cart/payment data; never invent a replacement authoritative inventory database. Public Mayfaire composition must not leak Merchant account modules or credentials. Packaging/preview must not silently publish or replace the live theme. Local theme quality checks are different from real staging-store acceptance.

**Detailed contracts:** [PROGRAMS](../PROGRAMS.md), [MAYFAIRE-FIRE](../MAYFAIRE-FIRE.md), [SHOPIFY-THEME](../SHOPIFY-THEME.md), [STOREFRONT](../STOREFRONT.md), [PRODUCT-DIRECTION](../PRODUCT-DIRECTION.md).

**Verify:** `npm run check:shopify`, `npm run verify:shopify` where supported, `tests/shopify-theme.test.mjs`, storefront tests, and narrow/desktop browser acceptance. Shop publication is explicit.
