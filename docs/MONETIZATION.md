# Optional tokens, packs and monetization preview

Inherits [PANELBASE.md](../PANELBASE.md) and [FEATURE-CONTRACT.md](FEATURE-CONTRACT.md). Host-specific rules and dated evidence below do not impose a universal account, service or commerce requirement, or authorize provider operations.

For the actual Merchant’s Square product, read [MERCHANT-PRODUCT.md](MERCHANT-PRODUCT.md). Its accepted direction is a self-service store-linked website with prepaid usage tokens and one verified operator allowance. Merchant implementation details and deployment limits are in [MERCHANT-BILLING.md](MERCHANT-BILLING.md). The owner now explicitly intends earned tokens to connect to levels/feedback/help/community; no automatic award amounts are invented. This document describes only the reusable Base preview; it is not the complete product/payment specification.

## Scope

Here tokens mean potential usage credits, distinct from CSS/theme tokens. The user explicitly selected an optional placeholder system: sample catalog, no checkout, no spendable balance and no charges. This extends the base program without migrating Right2Inv's payment implementation or assuming its pricing, owner allowances, currency, token unit or account ownership.

The base program starts with the preview off. Appearance settings expose **Token & pack preview**; Profile links to those settings. Enabling it makes a normal movable Tokens & packs panel and wallet launcher available. The preference and panel layout can persist in the browser. It is a presentation preference, never permission to charge, grant tokens or bypass a server paywall. Disabling hides the panel and launcher and preserves panel geometry; it does not imply deletion of a real wallet or subscription cancellation.

No card fields, payment URLs, purchase success simulation, fake receipts, zero/positive spendable balance, owner-unlimited grant, token redemption or XP award is implemented. Prices in the example are unconfigured. Example pack quantities are explicitly sample contents, not actual entitlements.

## Layers and API

- `core/monetization.js`: bounded copied public catalog data. Resource IDs/labels identify consumable usage units or entitlement-style access. Packs can bundle several resources. These describe offers; they cannot grant or debit anything. Display-only `priceLabel` is not a settlement amount or checkout quote.
- `presets/monetization.js`: example configuration only. Token quantities and pack names are demonstrative, not a required product policy. Business/preset data does not implement payment logic.
- `components/token-packs.js`: reusable preview renderer using native atoms. `createTokenPacks({catalog,enabled=false})` returns a node with `.catalog`, `.enabled`, `.configure({catalog,enabled})` and `.dispose()`. Configure validates before changing the current view; no network/storage/account selectors. The checkout controls remain disabled, even when the preview is enabled.
- `app.js`: feature preference, lazy panel creation (the small module itself is a static import), default layout, launcher state and persistence of geometry/preference only. Profile/contact data and financial data are not added to snapshots.
- Existing panel/workspace: same move/bar/dock/minimize/close lifecycle. Turning the preview off hides its scope without cloning or replacing content.

Trigger → expected result: enable preview → existing panel appears with explicit example catalog and unavailable wallet; disabling removes the launch surface and hides content. Re-enabling restores the same panel and placement. Adding a custom pack in a host-supplied catalog renders its resources without changing the widget or profile. Invalid catalogs fail atomically and leave the previous catalog intact. Disposal prevents subsequent updates.

Catalog input:

```js
{
  resources: [
    { id: 'tokens', label: 'Usage tokens', kind: 'consumable', description: 'Meaning defined by the host program' },
    { id: 'feature', label: 'Example feature access', kind: 'entitlement', description: 'A future feature grant, not a game skill' },
  ],
  packs: [{
    id: 'example', title: 'Example mixed pack', description: 'Preview only',
    contents: [{ resourceId: 'tokens', quantity: 100 }, { resourceId: 'feature', quantity: 1 }],
    priceLabel: null,
  }],
}
```

IDs are stable configuration keys, not authenticated identity. Quantities are positive safe integers; catalogs reject duplicate/unknown IDs, invalid amounts and oversized input. Optional display prices are bounded strings and never parsed into money. Real checkout must obtain a fresh authoritative quote by pack ID on the server.

## Expansion direction

A useful small starting point is prepaid usage tokens and clearly itemized packs. The catalog can also describe mixed credit/feature bundles or additional non-money resource units. It deliberately does not encode subscription renewal, expiration, discounts, gifting, transfers or reward economics without a chosen policy.

Potential next improvements after a real account/payment layer exists:

1. Show a server-authorized cost estimate before an explicit paid action, with a usage/receipt history afterward.
2. Keep pack catalog, private wallet/ledger and payment-provider adapters separate so other providers or monetization models can be added without replacing panels.
3. Reserve usage atomically before work, settle/release on the defined outcome, and use idempotency keys for payments and charges. A timeout is not proof a remote payment or action did not complete; do not retry writes blindly.
4. Grant only from verified provider events and server-owned pack definitions, never from a browser redirect, local balance, enabled checkbox or client-supplied quantity. Handle duplicate/concurrent delivery, refunds, reversals and expired/revoked entitlements explicitly.
5. Define personal versus workspace ownership and any exceptional allowance on the server. Workspace owner, app operator, local profile name and unlimited-billing eligibility are different concepts.

Tokens/paid access, player XP/skills, and a player's bag stay separate. A catalog entry cannot award progression, mint bag items or unlock protected features. Any future relationship requires explicit rules and authoritative event handling. This avoids silently importing Right2Inv's business-specific game or credit policy into every base program.

## Reference inspection

Read `Right2Inv-Prod/docs/monetization/web-token-plan-2026-11-10.md`, the superseded launch-plan context, `src/credit-status.jsx` and `_shared/shopify-token-payment.mjs`. The useful patterns are separating owner-only status from a customer wallet, signed payment verification, server-owned pack lookup, duplicate-payment prevention, atomic usage accounting and not equating a success page with a credited purchase. No code, data, credentials or deployed resources were migrated or changed.

## Verification

Pure tests cover defensive catalog copies, stable references, duplicate IDs, invalid quantities and display-only prices. Browser scenarios cover default-off behavior, explicit enable/disable, disabled checkout/no balance claims, data-driven custom bundles, invalid-update preservation, disposal, panel identity and placement across toggles/reload, hidden-scope access, local preview preference and mobile layout. No real provider, payment, wallet, refund or spend path is claimed.
