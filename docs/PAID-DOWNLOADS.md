# Shopify payment to private Cloudflare download

Inherits [PANELBASE.md](../PANELBASE.md) and [DISTRIBUTION.md](DISTRIBUTION.md). Host-specific rules and dated evidence below do not impose a universal account, service or commerce requirement, or authorize provider operations.

Current owner direction, November 22, 2026: keep the existing **active $19 Shopify product and checkout**, keep ZIPs in private Cloudflare R2, and grant downloads after Shopify payment. The owner approved **seven-day links**, replacements on request, refund revocation and storing only order/access metadata in Cloudflare. The earlier shared public link was rejected and closed; do not restore it.

## Current deployment

Worker `panel-base-download` runs `deployment/panel-base-delivery.mjs` and the internal archive helper `panel-base-download.mjs`. **DELIVERY_ENABLED is 0** pending configuration and acceptance. The unsigned download URL returns **403**. The existing Shopify product is ACTIVE at $19; checkout/product settings and the website's `deliveryReady:false` have not been changed by this integration. The Digital Products app is unused by this custom design and has not been removed.

Bindings: private R2 `panel-base-releases` as RELEASES; D1 `panel-base-delivery` as ACCESS (database `e68815e4-14f6-40c6-9675-73cc09cc4c0a`); transactional email DELIVERY_EMAIL restricted to `downloads@panel-base.site`. Schema: `deployment/panel-base-delivery.sql`. Download-signing and operator-reissue secrets were generated directly into encrypted Cloudflare secrets without printing or saving their values. **SHOPIFY_WEBHOOK_SECRET is missing.** Email Sending management endpoints return HTTP401, so customer-recipient eligibility is unverified. The email binding does not prove onboarding.

| Endpoint | Contract |
|---|---|
| `/api/panel-base/delivery/shopify` | POST; verify raw-body Shopify HMAC, then process payment/revocation |
| `/downloads/panel-base-starter.zip?token=…` | GET/HEAD; verify signature, expiry and non-revoked database grant before reading private R2 |
| `/api/panel-base/delivery/reissue` | Operator-authenticated POST; replace a link only for an existing non-revoked paid grant |
| `/api/panel-base/delivery/status` | Public configuration booleans, no orders or secrets |

## Access and data rules

Only `orders/paid` for the exact shop, product `8424922153029` and variant `46465256161349`, paid financial status, positive quantity and non-test/non-cancelled order creates access. Recipient is the email/contact_email in the signed order. Wrong signatures/shops/products/variants, unpaid orders and test events grant nothing. Browser redirects, client settings and public order numbers are never proof of payment.

There is one row per order, storing order ID, revoked flag, random nonce, expiry/grant/sent timestamps and an email-send lease. No email, customer name, address, raw event or raw download token is stored. Duplicate payment events neither extend expiry nor create another grant; atomic leases prevent concurrent sends. Signed tokens contain order ID, expiry and nonce, no email. Every GET/HEAD checks the current row, so replacement or refund invalidates old links. Links are bearer access during their seven-day lifetime; device/account locks and one-use limits were not requested.

Payment email is awaited with a bounded response window; slow work is tied to the Worker lifetime with waitUntil. Failure returns a retryable webhook response, and an accepted delivery is recorded. Provider acceptance followed by an unknown process/database failure may cause a duplicate email on retry; it does not create another grant. Shopify retries are finite. Operators must monitor failed webhooks and reconcile incomplete deliveries. No exactly-once-email or inbox-arrival guarantee is claimed.

Refund/cancellation events revoke grants. A starter-related reversal arriving before payment creates a revoked tombstone, so an old paid-event replay cannot revive it. Any refund on an order holding a starter grant revokes that grant. `orders/updated` catches refunded/partially-refunded/voided/cancelled orders, including amount-only refunds whose refund payload lacks line items. Unrelated orders are not imported. Status/tombstone records remain until explicit removal to prevent replay.

Buyer email is processed transiently for sending, not saved in D1/R2/application logs. Cloudflare Email Sending processes the recipient/content as the mail provider; its own mail metadata/retention applies. Shopify remains the customer-record source. URL queries are redacted in Worker logs; application code logs neither webhook bodies nor buyer details. Download responses are no-store/noindex/no-referrer. The R2 public domain remains disabled.

## Remaining configuration

The Shopify connector acts as **Shopify ChatGPT MCP App**. Its webhook list is scoped to that app and its signing secret is not available to the external Worker. Do not register an app-owned callback whose HMAC the Worker cannot verify. Use merchant-created webhooks and the store signing secret:

1. In **Shopify → Settings → Notifications → Webhooks**, get the store signing secret. Put it directly into **Cloudflare → Workers → panel-base-download → Settings → Variables and Secrets** as encrypted **SHOPIFY_WEBHOOK_SECRET**. Do not paste it into chat/source/URLs.
2. Confirm **Cloudflare Email Service → Email Sending** is onboarded for `panel-base.site` and can send to customers from `downloads@panel-base.site`. Arbitrary-recipient sending requires Workers Paid. No billing upgrade or domain onboarding was performed. This is separate from incoming Email Routing: live routing confirms **support@panel-base.site forwards to mayfairefinds@gmail.com**, enabled and ready.
3. Check the owner's existing Shopify Notifications connection before creating duplicates. Once secret/email prerequisites are confirmed, register any missing **merchant-created** webhooks, **JSON**, API **2026-10**, with URL **https://panel-base.site/api/panel-base/delivery/shopify**:
   - **Order payment** (`orders/paid`)
   - **Order update** (`orders/updated`)
   - **Order cancellation** (`orders/cancelled`)
   - **Refund create** (`refunds/create`)
4. Read the status endpoint. After prerequisites and registration are verified, change deliveryEnabled to true in `deployment/panel-base-delivery.json`, run `node scripts/prepare-panel-base-delivery.mjs`, and publish the prepared modules/metadata through connected Cloudflare. Preparation does not publish. Encrypted secrets are preserved. Do not deploy the retired standalone public archive handler.
5. Verify signature acceptance with an admin test notification, then perform an explicitly authorized end-to-end paid starter delivery/refund test. Production ignores test orders. Existing payment tests for other products prove checkout, not this new delivery flow. No real purchase, paid grant, customer email or webhook registration has been performed here.

## Replacement and release procedure

For a replacement request, the operator verifies the buyer email and paid/non-refunded order in Shopify. Set or securely rotate DELIVERY_ADMIN_SECRET in Cloudflare if necessary; secret values are not retrievable. POST to `/api/panel-base/delivery/reissue` with bearer operator authorization and JSON `orderId` and verified `email`. It refuses unknown/revoked orders, rotates the nonce, issues seven fresh days, invalidates old links and emails the recipient. There is no public order-number/email lookup that could disclose an entitlement.

Valid buyer links resolve the **current verified release** through R2 latest.json. To publish a newer download: build/verify the Base-only package, upload both archives under the immutable hash prefix, read back and compare sizes/SHA-256, write the release manifest, then advance/read back latest.json. Preserve older objects. Source saves and website-only publication do not advance downloads. Current starter: release `71cf1d8f859e807ce4343def7a9b136eec465761fb35e123beb4f543ebdec3e8`, 325227 bytes, SHA-256 `c1d67f0e3c7c0db6328eda76632952697f3a573348672cb533548cfd70f54e90`.

## Observed verification

**13 delivery-specific tests passed** against the actual handler and SQLite schema with simulated Shopify signatures/R2/email: paid buyer, forged/altered requests, wrong identities/status/test orders, duplicate/concurrent events, email failure and slow acceptance, refund/cancellation ordering, tampering/expiry, authorized replacement and old-link invalidation, latest-release resolution, disabled/missing config and request limits. The four archive and one closure tests pass; focused publishing/storefront checks also passed before the last two delivery cases were added. **347 JS files** passed syntax checks before the final small order-update change. Full-suite attempts report **47 file suites passed / 18 failed**; failures outside the new code (such as Whatnot defaults) also reproduce separately. No full-suite pass is claimed.

Live: D1 schema created, empty access table, Worker deployed disabled, encrypted keys generated, routes configured, status confirms missing Shopify secret, unsigned ZIP403 and unconfigured webhook503. Latest disabled deployment `679718a926ef4f65bba7a29b1189b12d`. No paid entitlement or mail was generated. Earlier ZIP hash/CRC checks prove archive storage, not paid delivery acceptance. Receipts: `.local/download/`.

References: [Shopify HMAC and retries](https://shopify.dev/docs/apps/build/webhooks/verify-deliveries), [merchant webhooks](https://help.shopify.com/en/manual/fulfillment/setup/notifications/webhooks), [Cloudflare Email Sending](https://developers.cloudflare.com/email-service/), [R2 bindings](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/), [D1 prepared statements](https://developers.cloudflare.com/d1/worker-api/prepared-statements/).


## Purchase repair — December 14, 2026

Owner request: fix the existing purchase flow. Keep the active $19 Shopify product and buyer-only Cloudflare R2 delivery; the December 10 Digital Products attachment attempt is not a prerequisite for this route. No public ZIP, new commerce provider, price change or customer-data migration.

Live merchant webhook readback found orders/paid already registered at https://panel-base.site/api/panel-base/delivery/shopify. Added and read back orders/updated, orders/cancelled and refunds/create in Shopify Notifications, JSON, API 2026-10. The connected app webhook list is app-scoped and does not show these merchant registrations.

Onboarded panel-base.site into Cloudflare Email Sending (sending-domain ID 8e75fcf254724eaaa0646171241b5399); DNS fix/status returned ready with no errors. The live recipient mode is still verified_only. Cloudflare checkout quotes Workers Paid at $5/month plus usage overages; no billing agreement, charge or upgrade was authorized or performed.

Fixed storefront-config.js to allow mayfairefinds.store alongside mayfairefinds.myshopify.com. Added a regression that accepts that exact checkout host and rejects a lookalike host. Published this change using the exact prior live starter release as the baseline, preserving all other public asset bytes. New live marker: fc878304884358c18da26b930eb8393206d05ed3ae68a4d45986801f033aa32a, deployment 17853c20e6b743489389d80f2962d402. Only storefront-config.js and _base-release.json were uploaded. Browser readback verified the new marker. This narrow website-only deployment does not advance the private paid-download release pointer.

Verification: 13 storefront/static-release tests and 17 paid-delivery/archive tests passed (30 total), including the exact custom checkout host, forged signatures, paid buyer, duplicate events, refund/cancellation ordering, expiry, replacement, private archive reads and email retry behavior. These use fixtures; no live buyer purchase or email was generated. Direct JS navigation was blocked by Chrome, so no separate live JS text/hash readback is claimed.

Remaining exact account steps: copy the existing Shopify Notifications signing secret into the prepared encrypted SHOPIFY_WEBHOOK_SECRET field on panel-base-download, approve the new Workers Paid recurring charge if desired, verify signature/email delivery, then enable DELIVERY_ENABLED and deliveryReady and run a controlled paid/refund acceptance test. Existing DOWNLOAD_SIGNING_KEY and DELIVERY_ADMIN_SECRET remain in place. Both readiness switches remain off until delivery is verified. Do not regenerate Shopify's signing secret or ask for it in chat.
