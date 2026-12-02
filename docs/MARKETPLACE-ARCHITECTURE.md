# Universal marketplace architecture

Inherits [PANELBASE.md](../PANELBASE.md) and [MERCHANTS-SQUARE.md](MERCHANTS-SQUARE.md). Owns Merchant domain service and marketplace migration direction; does not impose inventory or commerce on the reusable kit.

Accepted direction, 2026-11-16. This supersedes Etsy-specific architectural assumptions in earlier integration plans. It describes the target and migration, not completed functionality. Current behavior remains documented in [INVENTORY.md](INVENTORY.md), [CONNECTORS.md](CONNECTORS.md), [WORKSPACE-CONNECTIONS.md](WORKSPACE-CONNECTIONS.md) and [SHOWS.md](SHOWS.md).

First local implementation: explicit intake/review classification, pure destination rules, per-product destination overrides, a trusted marketplace publication manager and personal rule controls in API & connectors now exist. The manager retains the current Shopify publisher and direct read-only Whatnot show adapter. Etsy is not yet registered as a working adapter. Approved multi-provider work fails before any provider dispatch until durable coordination exists. See [Etsy/hosting setup](ETSY-SETUP.md) for the external prerequisites and next implementation steps.

Merchants Square is the application. Marketplaces are capability-based connectors. Etsy is the next connector, not a separate inventory, approval, pricing or auction subsystem.

## Owner direction — Merchant Base cross-listing, 2026-12-02

Merchant Base is a $0.99 one-time-purchase Android configuration of Panel-Base and the existing Merchant capabilities, not a new commerce runtime. Its first commercial differentiator is transferring existing Shopify products to Etsy without re-entering product information or purchasing a recurring cross-listing subscription. Shopify and Etsy are independent external systems; Shopify-to-Etsy is a workflow over two separately authorized capability-based connectors, not a pair-specific connector. Neither storefront themes nor an embedded Shopify Admin UI are required for the standalone APK. Provider app registration, authorization and distribution approval are separate from UI placement.

Reuse the existing trusted ConnectorService, marketplace manager, workspace connection ownership, product records and explicit context bindings. Preserve source identity and connection-specific listing/variant IDs; normalize transferable facts within the existing Merchant domain model, not a new universal data schema. Each adapter owns its own provider translation. Read/write capability is determined by implemented operations and granted permissions, not by the direction of the first workflow. Reverse transfers and other marketplaces are potential compositions, not release commitments.

Initial bounded workflow: connect Shopify and Etsy, read/select existing Shopify products, preview mapped titles, descriptions, photos, prices, quantities, SKUs, variations and supported attributes, request only missing Etsy-required facts (taxonomy, maker/eligibility, shipping/processing profiles and other required fields), explicitly approve creation of Etsy drafts, attach images, retain provider references and report per-item success/failure/uncertainty. Publishing live is a separate explicit action. Do not silently duplicate listings or overwrite existing products; reconcile uncertain writes before retrying. Preserve current Shopify stock authority until the separately specified central inventory migration is accepted.

On-demand cross-listing is distinct from continuous inventory synchronization. The initial commercial scope does not promise background sync, cross-marketplace stock protection or simultaneous fan-out; preserve the existing durable-worker and central-stock requirements below for those capabilities. Use existing secure host services for provider secrets and OAuth; never bundle private secrets in the APK. Verify provider app registration, current API scopes, independent merchant distribution approval and sustainable hosting costs before commercial release. Existing prepaid AI economics remain separate from the APK price; no new charging policy is authorized. Normal marketplace fees still apply.

First prove the workflow with owner-authorized MayFaire products, then test independent merchant isolation, revocation, mapping validation, duplicate/uncertain-write recovery and Android lifecycle. No live provider action or approval is implied by this direction. Audit actual recovery-branch implementation before coding; preserve existing working features and avoid parallel systems.

## Trigger, result and invariants

Trigger: a merchant approves a product, changes stock or a marketplace price, reserves inventory for an event, or receives a sale. Expected result: central services record the authoritative transition and durable synchronization instructions; connectors translate those instructions into supported provider operations and report confirmed, failed, unsupported or uncertain outcomes. Accepted background work must continue when the application is closed.

Merchants Square owns product identities/information/photographs, research, listing drafts, approval, quantities, reservations, sales, publishing rules, synchronization state, pricing rules and user settings. Workspace ownership, server membership enforcement, encrypted connector credentials and private photographs remain intact. Connectors cannot independently alter authoritative inventory.

The composition is central inventory → research and listing drafts → approval → marketplace manager → universal connector contract → provider adapters. Orders and provider observations return through central services. Reusable kit atoms/components never import application services or provider code.

Owner clarification: stock should match across Merchants Square and live marketplace listings. Items awaiting review may remain unpublished; they are not a separate stock pool. Review is a workflow stage, not an intended permanent inventory destination. A product exists once, with multiple optional listings. Sellable availability must reflect sales and active holds across connected destinations.

Remote writes cannot be atomic across marketplaces. The system must expose pending, failed and conflicting updates instead of claiming immediate agreement. Unexplained differences must not silently overwrite a newer sale or reservation. The exact initial-stock reconciliation procedure still needs an implementation contract based on known mappings and observed quantities; this correction does not authorize an unreviewed bulk import or stock overwrite.

## Existing implementation audit

| Surface | Current implementation | Migration treatment |
| --- | --- | --- |
| `dist/core/connectors.js`, `server/connectors.mjs` | Provider-neutral definitions and trusted dispatcher with validation, grants, enablement, cancellation and deadlines | Retain the shared boundary; add marketplace domain services outside the reusable kit |
| `server/merchant/shopify-connector.mjs` | Catalog, snapshot refresh, product/variant/stock edits, preview and publication operations | Preserve stable operations/routes and current Shopify functionality during adaptation |
| `dist/merchant/publication-source.js` | Browser-owned approval preparation, saved edits, exact-plan/version preflight and Shopify dispatch; no automatic write retry | Preserve explicit approval/cancellation and stale-version checks; move accepted jobs to the backend |
| `supabase/functions/create-shopify-draft/index.ts` | Shopify API translation combined with approval checks, leases, mappings, audit and completion | Extract central responsibilities incrementally; do not add Etsy branches to this handler |
| `supabase/functions/_shared/sales_plan.mjs`, `sales_channels.ts` | Destinations resolve Shopify publications, including Whatnot channel prices/metadata | Preserve settings; distinguish a Shopify sales channel from a direct marketplace connection |
| `server/merchant/whatnot-connector.mjs`, `supabase/functions/whatnot-shows` | Direct connector reads bounded pages of existing Whatnot shows | Preserve reads; additional operations require provider documentation and actual credential permissions |
| `dist/merchant/connector-catalog.js`, `connections-view.js` | Supported-provider forms and saved metadata with reconnect/disconnect | Extend existing panels; adding a provider label alone does not implement an adapter |
| Inventory/Shows | Current contract gives Shopify ownership of live catalog/stock; show plans do not reserve inventory | Migrate ownership explicitly before claiming central stock or cross-marketplace protection |
| Etsy/eBay | No implementation found in audited connector paths | Etsy uses shared services; full eBay integration is outside scope |

Current Shopify leases and stock idempotency are useful recovery mechanisms, not a universal scheduled worker. Existing commercial/OAuth changes have their own local/deployed status in [STATUS.md](STATUS.md); this document does not activate them.

## Capability-based adapter contract

Use original JavaScript and the existing trusted dispatcher. No TypeScript rewrite, dependency or parallel integration framework is required. Plugins mean trusted, host-registered adapters with copied public metadata and private executable handlers; arbitrary customer-supplied executable plugins are outside this direction.

The conceptual operations are connection lifecycle, create/update/deactivate listing, update inventory, retrieve orders and retrieve listing status. Authentication may remain in the existing connection service. Capabilities include publishing, listing updates, images, inventory, orders, webhooks, price updates, deactivation, shipping, auctions and fulfillment. Distinguish implemented adapter capabilities from the scopes/configuration available to an individual connection.

Unsupported operations must return an explicit unsupported result without provider side effects. Authorization failures remain denied, and discovery must not expose another workspace's connection. UI, rules and workers use effective capabilities, not hardcoded marketplace-name assumptions. Validation errors, rate limits, provider failures and uncertain outcomes must remain distinguishable; HTTP success alone is not confirmation.

An Etsy adapter owns OAuth/authentication, payloads, taxonomy/attributes, shipping requirements, API requests, order/status translation and provider errors. Global classification, approval, stock calculations, reservations, pricing and event idempotency belong to central application services. The same boundary applies to future connectors.

## Publishing rules and marketplace listings

Rules are editable in Settings through existing panels/flyouts. Preserve merchant-specific settings and per-product overrides. Defaults apply only when the corresponding marketplace is connected, enabled and supports the operation.

| Classification | Default destinations |
| --- | --- |
| Handmade | Shopify + Etsy |
| Vintage | Shopify |
| Resale | Shopify |
| Other | Configurable |

An approved handmade product automatically selects Etsy without manual marketplace selection. Required provider fields and eligibility still need validation. Vintage eligibility alone does not select Etsy; a rule or product override must enable it. Defaults do not bypass approval or erase explicit exclusions. Preserve existing company/personal settings precedence where applicable; explicit product destinations override defaults. Shopify publication IDs remain channel choices, not universal connector IDs.

One product references multiple marketplace listing records. Each binds workspace/product/connection, external listing/variant IDs, marketplace price/currency, desired and observed publication/inventory states, provider metadata, synchronization version, last confirmation and errors. A listing or auction starting bid does not create another inventory quantity. Preserve exact Shopify mappings and history; never merge ambiguous SKU matches or infer a complete catalog from loaded pages.

Approval binds the saved product version, rule revision, destination plan and prices. Partial publication remains per destination; Shopify success cannot label Etsy published. Missing permissions, required fields or disconnected destinations need actionable results. Central pricing services produce marketplace values; connectors translate them.

## Central inventory and universal Auction Hold

Central services calculate availability from authoritative quantities, sales and active reservations with transactional concurrency checks. Orders and observations enter as identified events or reconciliation evidence; duplicate deliveries cannot deduct stock twice. Older remote stock observations cannot reverse a newer central decision.

Auction Hold applies to Whatnot, eBay, live shows, local sales and future events. A hold creates central reservation state and instructions for all applicable competing listings. The manager selects supported inventory/deactivation operations and records required channel confirmations against the current reservation version. It must not mark the auction ready until those confirmations arrive.

Unsupported operations, missing scopes, delays and unverifiable availability remain explicit limitations. Manual fallback provides instructions and separately labelled merchant verification; it cannot pretend an API confirmed availability. Existing show-plan preferences are not inventory reservations. Concurrent sales remain possible during propagation; preserve and surface conflicting sales rather than dropping events or fabricating stock.

Hold release/expiration, sale cancellation/refund stock effects and conflict resolution require explicit lifecycle contracts before implementation. Do not silently cancel/refund orders or restore inventory based on assumptions.

## Durable synchronization and hosting

Persist domain transitions and intended jobs atomically. Use stable event/operation IDs, product/connection/version bindings, recoverable claim leases, bounded attempts and safe synchronization history. Serialize conflicting listing work and reject obsolete quantities. Respect provider rate limits and retry instructions; surface terminal failures. Reconcile uncertain creates before retrying using supported idempotency or recoverable remote identity so timeouts do not create duplicate listings.

Workers process sales through central services, reconcile inventory, recover after restart and detect conflicts. They recheck connection enablement/revision and server authorization before dispatch. Disconnect stops subsequent work; already accepted remote writes may still need reconciliation. Jobs cannot depend on saved browser bearer tokens or the browser remaining open. Define authorization for approved durable work independently of UI session cleanup.

Owner preference: a low-cost backend; Cloudflare is a candidate, not a selected paid plan. Keep scheduling/execution adapters independent from connector/domain logic. Recommended deployment direction for evaluation is the existing Supabase database/accounts plus a Cloudflare worker option. Moving execution does not require migrating identities, photographs or central data, and does not eliminate existing database/storage costs. This is a recommendation, not deployed infrastructure.

Current public pricing checked 2026-11-16:

| Option | Published allowance/cost | Implication |
| --- | --- | --- |
| Cloudflare Queues | Free: 10,000 operations/day; 24-hour retention; a typical delivery uses three operations | Persist unfinished work in authoritative database records and recover/re-enqueue it after queue expiry; messages are not the only job ledger |
| Cloudflare Workers | Free tier available; paid subscription starts at $5/month plus applicable usage | Benchmark actual limits/workload before choosing a tier |
| Supabase | Free tier; Pro starts at $25/month. Free Edge Functions quota: 500,000 invocations | Existing backend is also a candidate; plan/usage must be evaluated before claiming incremental savings |

Sources: [Cloudflare Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Supabase pricing](https://supabase.com/pricing), [Edge Functions pricing](https://supabase.com/docs/guides/functions/pricing). These are public prices, not an account-specific bill estimate. No paid third-party synchronization app is required by this design; no new subscription or deployment is authorized by this document.

## Management UI, migration and acceptance

Extend **API & connectors** and Settings with connection/authentication status, enabled state, effective capabilities, editable publishing rules, inventory/price synchronization, last synchronization, errors, reconnect and disconnect. Use existing semantic controls and panels. Do not present unimplemented providers or unverified capabilities as working.

Sequence: audit → refine shared contract → central publishing rules → central inventory/reservations and durable work → adapt Shopify → Etsy adapter → automatic handmade approval flow → supported Whatnot/shared-hold operations with fallback → cross-marketplace recovery/reconciliation → management UI → full workflow verification and connector-development documentation. Preserve current Shopify functionality throughout; avoid rebuilding stable operations.

Acceptance requires one authoritative inventory record; Shopify regression coverage; Etsy through shared services; automatic approved handmade publication when connected/enabled; per-marketplace prices; propagated stock; holds awaiting required confirmations; safe recovery; and a new connector without central inventory/approval changes. Full eBay integration is excluded, but no new core assumptions may prevent it.

Verify pure rules/capability dispatch, authenticated server operations, transactional isolation/idempotency/concurrency, restart recovery and changed desktop/mobile interactions. Distinguish fixture results from real provider acceptance. Interface stubs, metadata registries and this document alone do not meet implementation acceptance. Before migration, resolve the initial-stock procedure, durable-job authorization and the lifecycle policies above under [AGENTS.md](../AGENTS.md).
