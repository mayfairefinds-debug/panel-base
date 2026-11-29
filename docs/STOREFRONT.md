# Shared Shopify storefront connection

Inherits [PANELBASE.md](../PANELBASE.md) and [PROGRAMS.md](PROGRAMS.md). The specialized behavior below applies to this capability or host, not to every PanelBase installation.

**November 22 update:** the $19 starter is now ACTIVE, confirmed by readback. Shopify-paid Cloudflare delivery is implemented but disabled pending signing-secret/email setup and real acceptance; deliveryReady remains false. This custom design needs no Digital Products attachment or replacement checkout. [Current delivery contract](PAID-DOWNLOADS.md). Older draft/unimplemented references below are history.

Mayfaire Fire now consumes this adapter as a separate [public-shop composition](MAYFAIRE-FIRE.md), with collection-only paging, the owner's story and a multi-item bag. Its public deployment is separate from the program/purchase panel described below.

Trigger: open **Get Panel Base · $19** or choose **Check availability**. Expected result: an ordinary Base panel reads the specific public product/variant from the existing Shopify store, displays its price/availability, and offers checkout only when the variant is available and delivery has been explicitly marked ready. This is a new site-composition and commerce-adapter requirement, not a kit or panel bug.

## Ownership and boundaries

- `dist/platform/shopify-storefront.js` owns public provider I/O. It imports no application, DOM, storage, Merchant or account code. Original `fetch`/AbortSignal implementation; no SDK or runtime dependency added.
- `dist/storefront-config.js` binds this site to the existing store, product/variant, stable API version and exact approved checkout hosts. It contains public identifiers only. Replace this configuration to use the adapter on another owner-controlled storefront.
- `dist/purchase.js` owns the purchase-panel state and native controls. `dist/app.js` supplies the adapter/configuration and opens the existing panel system. No atom or catalog API changes.
- Shopify owns product availability/pricing, cart and hosted payment. This module does not collect card data, create orders, confirm payment, store buyer records, or grant purchase/download entitlement.

Store readback identified `0jtvzy-41.myshopify.com` and current primary `mayfairefinds.myshopify.com`. Do not infer that either owner-purchased custom domain is already attached to Shopify. Mayfaire Fire's independent Cloudflare site can reuse this adapter; its page/layout/domain deployment is not implemented by this increment.

## Public operations

`createShopifyStorefront({shop, apiVersion, checkoutHosts, fetcher, timeoutMs})` uses Shopify's tokenless Storefront API for public `product`, paged `catalog`, and explicit single-variant `checkout` operations. Default timeout is 15 seconds. Shop must be a myshopify.com hostname. API version is pinned to `2026-10`. No Admin/private token or existing Merchant connection is exported to the browser. Requests omit cookies and referrers, reject HTTP redirects, support caller cancellation and time out; there are no automatic retries or polls. HTTP/network/GraphQL failures use safe messages rather than displaying provider payloads.

- `product(productId, {signal})`: one explicit Shopify product ID; up to 20 variants. Missing/unpublished returns null; malformed/wrong product identity fails. A host must select its explicit variant and treat a variant outside this bounded page as unavailable rather than substitute a different one.
- `catalog({first=12, after=null, collectionHandle=null, signal})`: 1–20 public products per explicit page, minimal public content/image/minimum-price fields and provider page cursor. Supplying a collection handle restricts the request to that collection; a missing collection yields an empty page, never a global fallback. No recursive loading, inventory import, private stock or customer query.
- `checkout(variantIdOrIds, {signal})`: creates a new cart with exactly one unit of each of 1–20 distinct variants, only on explicit request. The original single-variant string signature remains supported. Provider user errors, warnings, changed/missing/extra lines or quantity reject. Returns only an HTTPS checkout URL on an explicitly approved store hostname and cart/checkout path. Cart IDs/keys and buyer information are not requested. Never infer payment from cart creation or possession of its checkout URL.

The panel starts without network activity. Opening it or explicitly checking availability starts a read; loading disables duplicate actions. Missing, unavailable, failed and delivery-not-ready states keep checkout disabled and offer explicit retry. No digital file is advertised as available before delivery is verified. `deliveryReady:false` is an operator sales-readiness setting, not authorization; changing it cannot protect R2 or prove payment. Keep it false until paid delivery is implemented and tested.

After an allowed **Prepare Shopify checkout**, the panel displays a separate **Continue to Shopify checkout** link (`_blank`, noopener/noreferrer). This preserves the Base workspace and avoids popup blockers after asynchronous cart creation; it does not embed payment in the panel. Refresh clears an earlier cart URL immediately. Disposal aborts pending work, removes listeners and the checkout URL, and ignores late results. Closing/minimizing the normal panel preserves mounted public state according to the panel contract. Nothing is persisted in local/session storage.

## Manual setup and publishing

`npm run storefront:status` performs only public product/catalog reads and reports reachability, product visibility, explicit variant availability and delivery readiness. It does not create a cart or modify the shop. Confirm product publication/channel exposure in Shopify; a public catalog read alone does not establish a distinct installed Headless channel or per-storefront analytics attribution.

The known $19 product is still DRAFT and has no verified digital asset. Shopify's payment webhook/signing-secret setup, buyer entitlement, link expiry/recovery policy and private R2 download endpoint remain separate work. Before storing purchase records or setting expiry/recovery behavior, settle their lifecycle/ownership with the owner as required by AGENTS.md. No new app, billing plan or checkout extension is installed here. The current Digital Products Link field supports specific providers, so an arbitrary private Cloudflare object is not an automatic delivery integration.

Publishing remains explicit. The builder now includes 149 public files (155 payload files) with this original adapter/composition. Building or testing does not replace the hosted website, Shopify attachment, or private R2 release pointer. The R2 published archive still identifies `b01c65de326f`; this local working package is newer. Existing store, domains, Merchant services and buyer data are unchanged.

## Verification

`tests/shopify-storefront.test.mjs` covers public request shape/cancellation/timeout, paging, exact cart contents, provider errors/warnings, wrong identity, unapproved/malformed checkout targets and no automatic retry. Shopify's bundled validator accepted all three GraphQL operations against `2026-10`. Real read-only API probes confirmed a reachable catalog with at least one published product and null for the draft Panel Base product.

`scripts/product-browser-check.mjs` checks the actual opening/readiness state at desktop/phone sizes, then uses an explicitly injected fixture adapter with the real panel composition to verify unpublished/sold-out/ready/loading, duplicate clicks, checkout URL, failures/retry/stale-link clearing, disposal and overflow. Fixture carts do not reach Shopify; no live checkout/payment/delivery success is claimed. The extracted-ZIP browser suite checks portability separately. See STATUS.md for observed results.

Provider references checked 2026-11-17: [tokenless access](https://shopify.dev/docs/api/storefront/latest#authentication), [product](https://shopify.dev/docs/api/storefront/latest/queries/product), [cartCreate](https://shopify.dev/docs/api/storefront/latest/mutations/cartCreate), [multiple storefronts](https://shopify.dev/docs/storefronts/headless/overview).

UC-19 optional [public item sharing](PUBLIC-SHARING.md) uses explicit host-supplied public canonical URL/title/text/image, fixed configured visitor destinations, native device share and copy/manual fallback. `createPublicShare` composes existing controls; `record.sharing` flows through the existing addon preview/export/runtime/package. Existing collection actions can mount the same disposable component. Native Shopify blocks/cards use aligned Liquid markup with canonical generated validation/device/action modules; this repository’s Mayfaire shop requires provider `onlineStoreUrl`. No provider post, private record serialization, third-party script, commerce write or publication. Checks: `public-share.test.mjs`, library/addon/package runners, local Theme Check/Shopify fixture and extracted Mayfaire runner. Observed receipts: SPINE.md.
