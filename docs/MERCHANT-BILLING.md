# Merchant prepaid tokens and Shopify app connection

Inherits [PANELBASE.md](../PANELBASE.md) and [MERCHANTS-SQUARE.md](MERCHANTS-SQUARE.md). Host-specific rules and dated evidence below do not impose a universal account, service or commerce requirement, or authorize provider operations.

## Product rules confirmed on 2026-11-16

- Tokens belong to the purchasing user, across their authorized workspaces; workspace ownership is not an unlimited operator allowance.
- Target price is 50 US cents per token, sold in packs. No subscription, automatic top-up or surprise overage.
- Each token covers an item's initial successful AI run and one successful rerun. The next explicit run costs another token, which includes its own rerun. Internal model/search calls are part of the run, not separate purchases.
- Technical failure releases the reservation and does not use up the free rerun. This is the implemented policy; cash refunds/chargebacks still require an agreed handling policy before purchases are enabled.
- Earned tokens fund the same item allowance. Levels, feedback, help and community contributions are intended to connect to this, but there are no invented automatic reward amounts. The user explicitly deferred new automatic reward/community rules for this increment; existing systems stay as-is. The trusted evidence-bound grant RPC is available; no browser can mint rewards. Existing XP/Insight rules remain source evidence, with no fabricated progress or implicit XP-to-money conversion.
- The accepted direction now uses Shopify **one-time app purchases** with Merchant's own token ledger. This replaces the original proposed checkout at the operator's retail store. Public Shopify distribution and app approval are separate external requirements. Shopify App Pricing does not cover one-time purchases; the supported manual Billing API is used for this model.

Trigger: explicitly buy a configured pack → Shopify approval opens in a separate tab → a provider-confirmed active purchase grants that purchasing user's tokens once. An approval redirect by itself grants nothing. Reading/editing saved items and publishing manually do not debit research tokens. Reading your own wallet does not require remaining a member of a particular business.

Trigger: Send to AI/Send back to AI → display the current token cost → atomically reserve the allowance with the queued job → settle when research commits successfully or release when the job fails. If the displayed cost changes, update it and require another explicit click. The database gate also protects direct Edge/worker invocations. New captures check affordability before saving/uploading; frozen technical retries retain the original item/photo IDs. Photos and current input remain available after insufficient balance or uncertain network results.

## Owning layers

| Owner | Responsibility |
|---|---|
| `dist/merchant/token-policy.js` | Price, two-run allowance, bounded packs and explicit cost scenarios |
| `dist/merchant/research-cost.js` | Read-only scoped quote, no charge on inspection, cost-change confirmation |
| `dist/merchant/tokens-view.js`, `workspace.js` | Native wallet/packs/history, own-account launcher, separate-tab approval and scope clearing |
| `server/merchant/shopify-oauth.mjs`, `router.mjs` | HTTPS authorization start, random state/browser cookie, expiring handoff, callback HMAC/time validation, single-use consumption, current permission checks and fixed workspace |
| `_shared/shopify-app.mjs` | Strict Shopify domains, native cryptographic verification, expiring token response checks, billing queries and exact receipt/price validation |
| `_shared/workspace-connections.ts` | Encrypted OAuth token use/refresh, database lease and revision guards; existing custom connections retained |
| `store-connections` | Independent user/membership/role checks, platform app identity verification, encrypted credential save |
| `merchant-token-billing` | Authenticated pack purchase/reconciliation and raw-body-signed provider events; no card entry or retail order import |
| `20261116153329_merchant_shopify_oauth.sql` | OAuth credential method, guarded renewal leases and revision-checked uninstall cleanup |
| `20261116153330_merchant_prepaid.sql` | Private wallet/ledger/packs/purchases/allowances, user-bound reads, same-transaction research reservation and settlement |

All new business tables are private, RLS enabled, and have no anonymous/authenticated table/schema grants. Public RPC execution is explicitly revoked before granting narrow own-user reads/actions. Mutating service RPCs cannot be invoked by browser roles. No balance, receipt, token credential or allowance is taken from browser storage, redirects, editable user metadata or a workspace role.

A job reservation is keyed to the job and retry attempt. The account advisory lock serializes balance changes; a unique active item reservation prevents sharing a free rerun between concurrent jobs. Completion/failure triggers settle/release within the original database transaction. A failed or retried job keeps its identity; duplicate completion and payment events cannot double-charge or double-credit. Foreign-key and account/history/pending-pack lookups are indexed.

Packs are server-owned, empty by default, and constrained to integer quantities at 50 cents each. Purchasing freezes quantity/price/store/user into the intent. An uncertain create response is reconciled against the app's own Shopify purchases by its unique intent name; it is never blindly repeated. The bounded reconciliation scan may need operator review if the purchase cannot be found. No paid access is granted from a confirmation URL alone. Active webhook statuses must match a known globally unique stored charge; unmatched deliveries await authenticated reconciliation.

OAuth renewal uses expiring offline credentials with both tokens encrypted. A 45-second database lease prevents simultaneous rotations; changed or revoked credentials fail closed. A failed/ambiguous rotation requires reconnecting rather than blindly retrying an old refresh token. Authorization/recovery handoffs currently use bounded in-memory state on the single host and expire independently of further requests; restarting the host cancels unfinished handoffs. Persistent login itself retains its existing encrypted file repository. A multi-host launch needs shared handoff/session storage.

Uninstall handling validates the signed payload identity, probes the current unexpired token, and compares both metadata/credential revisions before deleting credentials. A valid current token makes an old uninstall event harmless. Expired tokens or an inconclusive provider response return a retryable error for reconciliation; cleanup is not falsely acknowledged. This is a remaining operational acceptance case. Stored inventory/history are retained under the existing disconnect contract. Mandatory privacy/redaction workflows and retention/export policy are not implemented by this increment and remain public-launch gates.

## Deployment and configuration

The user has no public HTTPS address yet. Both commercial migrations and the connection/billing/research changes remain **local and unapplied/undeployed**. A separately authorized narrow Queue fix deployed `create-shopify-draft` version 17 using the prior live support files; it did not ship the commercial/OAuth shared implementation. See QUEUE.md. Transactional verification installs them only inside a rolled-back transaction. Current live inventory, owner data, connections and balances remain unchanged.

1. Review/apply the OAuth migration followed by the prepaid migration. The latter projects exactly one original operator allowance through the already verified completed import identity map; it does not grant old payments, rewards, customer credits or workspace-owner privileges. A missing/ambiguous mapping fails closed. `billing_private.settings.enabled` remains false.
2. Deploy the updated `store-connections`, `shopify-inventory`, `create-shopify-draft`, `research-inventory-item` and new `merchant-token-billing` bundles. The worker endpoint remains unchanged; it invokes the updated research handler. Do not enable charging with old research bundles or undrained pre-billing queued/running jobs.
3. Register the standalone Shopify app, its public distribution and required approval. Set the fixed HTTPS address in `MERCHANT_PUBLIC_ORIGIN` on the host and Edge. Register `/api/merchant/connections/shopify/callback` as the exact OAuth redirect. Host secrets: `MERCHANT_SHOPIFY_CLIENT_ID`, `MERCHANT_SHOPIFY_CLIENT_SECRET`. Edge secrets: matching `SHOPIFY_APP_CLIENT_ID`, `SHOPIFY_APP_CLIENT_SECRET`, plus existing connector encryption keys. No secret belongs in browser code or chat.
4. Register `APP_PURCHASES_ONE_TIME_UPDATE` and `APP_UNINSTALLED` deliveries to `/api/merchant/shopify/webhooks`. Existing server/provider secrets and custom connections are retained. No theme/customer/order-read scopes are introduced: existing product, inventory, location and publication operations justify `write_products`, `write_inventory`, `read_locations`, `write_publications`.
5. Configure chosen pack quantities/active flags through trusted administration. No pack is seeded active. A configured `MERCHANT_BILLING_TEST=1` permits test charges in the billing handler; production rejects test receipts. Merchant approval must be explicit in either mode.
6. In an isolated test deployment with test billing enabled, verify independent test-store OAuth/renewal/reconnect/uninstall and test purchase/duplicate delivery/reconciliation. Keep the main deployment disabled during this stage. Agree cash refunds/chargebacks, privacy requests, export/deletion/retention, production mail and hosting before a public launch or enabling real purchases. Automatic rewards remain deferred; define reward actions/amounts/approval and data ownership before exposing community profiles/posts.
7. Only then, separately authorize turning on charging. Existing queued/running jobs must be reconciled/drained first; new jobs need `requested_session_id`. Wallet reads and operator allowance should be checked before enablement. No charge or real financial test was performed here.

The host explicitly reports `configured:false, enabled:false` if the wallet RPC is not deployed. Network/permission failures are not interpreted as a free allowance. Once the billing schema is present, the database flag is authoritative. Customer balances start only from verified purchases or approved grants.

## Verification

- Node: token pair/pack/economics rules; callback/state/browser/role/race checks; exact webhook bytes; expiration response bounds; price/currency/test-receipt rejection; PKCE/password recovery; personal-wallet access without a selected business.
- SQL: `supabase/tests/merchant-prepaid.sql` and `merchant-shopify-oauth.sql`, applied after the two migration texts inside **one transaction and rolled back**. These cover duplicate grants/payments/intents, pair pricing, failure release and retry, zero balance, outsider denial, browser mint denial, ordinary-owner isolation, active reservation conflicts, renewal leases, wrong-lease/stale-uninstall rejection and retained inventory. Cross-transaction load testing is not claimed.
- Browser: `merchant-commercial-checks.html` plus the token-enabled original workflow harness, existing account, connectors, inventory and compact-layout harnesses at desktop/phone sizes. Business/provider responses are synthetic. GraphQL billing and identity operations validate against Shopify Admin **2026-10**. TypeScript stripping/syntax checks are not a deployed Deno end-to-end test.

Official references: [one-time app purchases](https://shopify.dev/docs/apps/launch/billing/manual-pricing/support-one-time-purchases), [standalone app authorization](https://shopify.dev/docs/apps/build/authentication-authorization/authenticate-standalone-apps), [expiring offline tokens](https://shopify.dev/docs/apps/build/authentication-authorization/migrate-to-expiring-offline-access-tokens), [distribution](https://shopify.dev/docs/apps/launch/distribution), [app requirements](https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements), [revenue share/fees](https://shopify.dev/docs/apps/launch/distribution/revenue-share).
