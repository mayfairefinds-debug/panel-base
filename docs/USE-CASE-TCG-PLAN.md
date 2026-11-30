# Hobby and trading-card retail: universal capability plan

Updated PR #4 follow-on requirements reconciled locally at head `6fd9a5699ff6ba43a8e0d37fad5b2a04fae3f176`. Earlier remote proposed/testing status does not supersede the newer local completion receipts in SPINE.md. UC-19 follows completion of current UC-17; UC-20 is a separate staged provider workstream.

Status: Phase 1 implemented locally under the owner’s explicit instruction, 2026-11-27; [current receipts](SPINE.md), [record contract](RECORD-DETAILS.md). Documentation PR #4 is integrated locally. The completed PB-EM-001–006 addon baseline is preserved. Delivery and universal capability development are parallel workstreams: Square pilot acceptance does not block capability work. No publication is authorized.

## Goal and research

Mantis Gaming Studios (Shopify) and Maine Vintage Toys (apparently Square Online; confirm with owner) are prospective local pilot stores, not committed customers. Build useful optional displays for their existing sites without replacing their inventory, POS, cart, or checkout. The use-case principle is defined in [USE-CASE-DEVELOPMENT.md](USE-CASE-DEVELOPMENT.md).

Research starting points: [TCGplayer seller tools](https://seller.tcgplayer.com/pro), [TCGplayer developer documentation](https://docs.tcgplayer.com/), [Scryfall API](https://scryfall.com/docs/api), [Square Snippets](https://developer.squareup.com/docs/snippets-api/overview). Verify current terms and access before any integration. Seller workflows include catalog/condition selection, reference pricing, buying and trading, deck/set completion, item inspection and events. These are workflow hypotheses for the pilot; neither store's internal tools or requirements have been verified. Do not require TCGplayer or any other external provider; new API access and redistribution rights may be restricted.

## Capability matrix

All classifications are initial audit hypotheses, not implementation claims. Use supplied fixtures first.

| ID | TCG example | Universal capability | Existing reuse candidates | Second example / missing behavior to audit |
|---|---|---|---|---|
| UC-01 | Set, rarity, printing, number | Attribute display | display/values.js, display/renderer.js, core/descriptor.js | Mineral, locality, dimensions; ordered typed fields, missing values |
| UC-02 | NM/LP/foil/language stock and price | Attribute/variant comparison | item-collection, collection-query, atoms/inputs.js | Used electronics grades; variant identity, unavailable options, native selection handoff |
| UC-03 | Market vs store price | Reference comparison | display/values.js, core/format.js, core/statistics.js | Appraisal vs asking price; units, currency, provenance, timestamp, zero denominator |
| UC-04 | Price history | Historical series | charts/, display/series.js | Sales history; sparse series, timestamps, no fabricated points |
| UC-05 | Cash vs credit trade-in | Conditional calculation | atoms/inputs.js, display/values.js | Resale purchase budget or commission; pure bounded rule evaluation, rounding, clear estimate |
| UC-06 | Card front/back and defects | Multi-image inspection/comparison | atoms/ui.js, components/preview.js, hover-panel, note-view | Jewelry hallmark or artwork; zoom/pan, keyboard/touch, image identity and cleanup |
| UC-07 | Set release or preorder date | Time-to-event display | core/format.js, display/values.js | Auction deadline; timezone, expired/missing date, timer cleanup |
| UC-08 | Set completion | Target collection membership/progress | core/collections.js, display/measures.js, item-collection | Parts acquired or project checklist; unique IDs, duplicate counts, missing entries |
| UC-09 | Paste deck list | Multi-item list matching | core/collection-query.js, item-collection, inputs | Parts list or craft supplies; quantities, ambiguity, unmatched lines, explicit resolution |
| UC-10 | PSA/CGC grade and certificate | Assessment/evidence record | display/values.js, information-row, preview | Gem appraisal or inspection report; issuer, method, date, reference, unknown/unverified state |
| UC-11 | Card wishlists | Saved collections | core/collections.js, platform/storage.js | Research shortlist; persistence ownership, removal, no unsolicited account dependency |
| UC-12 | Tournament schedule | Event display | display/collections.js, timeline, format | Shows and appointments; start/end/timezone, cancellation, accessible list |
| UC-13 | Restock or target price alerts | Condition-triggered subscription | connector definitions, host services | Deadline or stock threshold; consent, unsubscribe, server evaluation, deduplication |
| UC-14 | Add matched deck to cart | Multi-item action preview | existing collection and host action contracts | Parts order; explicit review, current price/stock, partial failures, native host cart |

## Implementation sequence

### Gate 0 — reconcile current work
- Read AGENTS.md, README, ARCHITECTURE, SYSTEMS, STATUS, KIT-API, LAYERED-KIT, SHOPIFY-THEME, and applicable universal embed work.
- Gate 0 complete locally: HEAD `8c8d059a14130cac7b10c480ba934f679adc3653`, branch `feature/atom-capability-bridge`, addon changes remain in the working tree. Preserve their receipts/source/archive baseline and unrelated changes. Baseline: 332 tests passed, one platform skip; the old 18 sandbox failures were loopback EPERM, not unresolved application failures. No fabricated addon commit is recorded.
- Inspect checklist.js, extensions.js, library demos, relevant implementation and tests. Produce a per-ID reuse/extend/new decision with file paths, missing contracts, and test evidence. No new registry by default.

### Phase 1 — low-cost displays (UC-01 through UC-04, UC-07, UC-10, UC-12)
- Completed locally: shared supplied-record recipe composes existing value/attribute, chart, list and time components. Only strict `compareReference` is newly registered. UC-02 is read-only source-option comparison; native host selection/handoff stays authoritative and unimplemented by the addon.
- Add card, jewelry and one unrelated fixture where relevant. Use neutral keys/labels; no Pokémon logic in reusable code.
- Acceptance: missing, zero, stale and unknown inputs render honestly; comparison only between compatible units/currencies; native variant selection remains authoritative; accessible on keyboard/touch and narrow screens.
- First demo: selectable product attributes, reference price comparison, optional series, event/release information. Merchant chooses placement. No APIs.

### Phase 2 — inspection and collection tools (UC-06, UC-08, UC-09, UC-11)
- UC-08 completed locally after audit and owner decision: one exact-ID completion function defaults to unique membership with optional explicit quantities, capped coverage and empty-target null percentage. The existing progress/list recipe and addon display it; see COLLECTION-COMPLETION.md.
- UC-06 was audited across image/gallery/preview, note view, canvas and application/native media; the owner approved a source-bound read-only single/compare inspector. It reuses existing image and native controls, with no new gesture engine or storage. See IMAGE-INSPECTION.md.
- Audit remaining collection implementation before extending. Support multi-image inspection, completion from explicit target membership, and deterministic list matching with quantities and manual ambiguity resolution.
- Saved collections require explicit host persistence; default session-only if no existing authorized storage.
- UC-11 now implements session-only management as an extension of the existing collection builder, with independent mounted drafts, stable collection identities, copied valid-draft duplication, explicit discard confirmation and unavailable-source handling. Durable persistence remains deferred. See SESSION-COLLECTIONS.md and the newest SPINE receipt for verification and independent review status.
- Acceptance: duplicate names/IDs and missing images handled, unmatched list entries visible, no silent substitution, no leaked state across instances; resources disposed.

### Phase 3 — conditional calculations and actions (UC-05, UC-14)
- UC-14 owner-approved v1 is implemented locally for independent review: [MULTI-ITEM-ACTIONS.md](MULTI-ITEM-ACTIONS.md) owns exact review/confirmation bindings, actual host execution modes, per-item outcomes and fresh failed-only retry. The existing builder is extended through an independent composition; boolean collection Apply stays unchanged. No provider-write authorization. UC-05 is accepted at `14484e5705a40652366780eb0ff6697431582552`; newer receipts in SPINE/STATUS supersede earlier pending-review wording.
- UC-05 has an owner-approved v1 contract and local additive implementation under [CONDITIONAL-CALCULATION.md](CONDITIONAL-CALCULATION.md): one independently callable exact evaluator with shared three-domain native composition. Current observed verification and independent review gate belong in SPINE/STATUS. Auction policies stay application-owned; UC-14 host-owned actions remain separate from the evaluator.
- Start with pure, bounded calculations; reuse existing inputs and measures. No eval or arbitrary executable configuration. Define currency rounding, invalid rates, eligibility and missing inputs.
- Estimate is not a binding offer. Multi-item action must preview exact variant IDs and quantities; host validates current price/stock and reports partial failures. No automatic purchase, payment or inventory mutation.
- Acceptance: tests for bounds, rounding, stale quotes, unmatched items, disabled actions and host failures. Confirm unspecified business rules before implementation.

### Phase 4 — delivery adapters
- Shopify: inspect themes/panel-base-shopify existing sections, blocks, product media/options and theme schema. Add optional native blocks or extend current blocks where appropriate; use merchant-supplied product metafields/metaobjects or existing product data; do not replace native cart/checkout. No forced external script dependency.
- Universal embed: reuse the completed host/installation/runtime/preview/export/package layers; Phase 1 already adds optional neutral record payloads to the existing panel/flyout factory. Broader delivery adapters remain independent. Do not start a second embed architecture. Square manual install only after owner permission and actual platform capability confirmation.
- Test plain HTML and Shopify fixture; then owner-approved unpublished Shopify theme / isolated Square test site. No production publication. Confirm compatibility with existing store apps, mobile, focus, host CSS and removal.

### Phase 5 — optional data connectors and subscriptions (UC-13 and advanced sources)
- UC-13 owner-approved v1 is implemented locally for isolated review under [CONDITIONAL-SUBSCRIPTIONS.md](CONDITIONAL-SUBSCRIPTIONS.md): existing DataChannel and UC-05 with explicit consent, initial/transition/repeat/unknown/source ordering, revision deduplication, bounded session lifecycle and host-owned delivery evidence. No polling service, background monitoring, persistent queue, external delivery or UC-20 continuation. After acceptance, transition to commercial release readiness rather than extending this numbered backlog.
- Only after actual demand and permission. Inspect core/connectors.js, server/connectors.mjs and current marketplace architecture. Prefer authorized merchant data; verify provider API access, commercial redistribution, caching and licensing. No scraping as a substitute for authorization.
- Provider credentials stay server-side, explicit scopes, tenant isolation and revocation. Never expose private inventory/cost data in public displays.
- Alerts are separate opt-in host services with dedupe/unsubscribe, no delivery promises from a display component. No new backend or provider contract without an approved requirement.

## Verification and completion
Run npm run check, npm test, relevant browser scenarios and package checks; Shopify changes require npm run check:shopify and npm run verify:shopify. Compare with baseline; document actual failures and unavailable environments. Preserve original registry IDs/count; register genuinely new capabilities in extensions.js with demos and meaningful checks. Update applicable contracts and STATUS.md. Do not deploy or change paid package delivery.

## Pilot success
An owner can independently select and configure a useful display, preview it using real authorized or clearly labeled sample data, place/remove it without affecting existing commerce, and see the same capability demonstrated outside TCG. A pilot is a validation opportunity, not a reason to build a specialized application.

## Handoff
Gate 0 and Phase 1 have been executed locally; exact implementation and verification receipts are in SPINE.md. UC-08 is now complete under the approved two-mode contract. UC-06 is implemented after its reuse audit and owner-approved interaction contract. UC-09 now implements supplied exact-ID/configured-field quantity matching and explicit review; see LIST-MATCHING.md and SPINE.md. UC-18 housing is implemented after its source audit and approved placement/lifecycle decisions. UC-15 now implements the owner-approved ordered draft/Apply/constraints contract; UC-16 now implements approved mapped comparison; next: UC-17 supplied relationships from the reuse audit. Continue capability development independently of external delivery acceptance. Stop before providers, persistence, live installations or publication unless separately authorized. Sample workflows remain demonstrations, not evidence of merchant demand.

## Additional development queue (UC-15–18)

| ID | Demonstration | Universal capability |
|---|---|---|
| UC-15 | Interactive deck builder | Ordered collection builder: drag/drop, quantities, totals, optional constraints |
| UC-16 | Compare card records | Generic mapped-field/image record comparison, differences-only view |
| UC-17 | Supplied recommended cards | Related-record display consuming supplied relationships/recommendations |
| UC-18 | Recommendations flyout attached to builder | Existing housing extended for recursive panel-owned flyouts, four edges and bounded inward/outward placement |

Requirements, reuse targets and pre-implementation UC-18 source audit: [CAPABILITY-QUEUE.md](CAPABILITY-QUEUE.md). UC-18 housing is implemented under PANEL-OWNERSHIP.md; UC-15 is implemented under COLLECTION-BUILDER.md; UC-16 is implemented under RECORD-COMPARISON.md; UC-17 remains queued after CAPABILITY-AUDIT-COLLECTION-TOOLS.md. The housing demonstration does not claim a completed deck builder.

The UC-15 deck fixture is a configuration of the same builder as a jewelry shopping list and equipment parts list. Exact-ID quantities, History, separate totals and explicit Apply are universal; sample size/copy/budget constraints live only in presets. No specialized runtime, stock/cart operation or provider source.

UC-16 card records, jewelry and equipment use the same strict mapped comparison. Images are explicitly supplied inspection references, not image similarity, grading or provider recommendations. No field data or original image is edited.

## Follow-on capabilities — UC-19 and UC-20

Queued 2026-11-27, independent of the current UC-15–18 implementation. IDs proposed in conversation; reconcile with local spine before assigning if already occupied. Do not interrupt or restart an unfinished task.

### UC-19 — Public item sharing (priority: next small storefront capability)

Remote overlap audit (main 7371d2b): components/communication-methods.js and core/personal.js already implement communication shortcuts and safe external handoffs; platform/export.js already encodes chart/view share links; Shopify snippets/social-links.liquid links to merchant social profiles, not individual products. Reuse these patterns and existing buttons, menus and overlays. Do not introduce another communication editor, generic export system, or social-profile links widget. Audit the newer local addon and Shopify product snippets before any implementation.

- Accept host-supplied explicitly public canonical URL, optional title/text and public image. Never serialize internal records, credentials, private inventory or private view snapshots into a public share URL.
- Native device share when supported and explicitly invoked; copy URL fallback; configurable allowlisted sharing destinations including Pinterest, Facebook, email and other relevant providers. Pinterest Save is a visitor handoff, not an authenticated Create Pin operation. Verify provider URL contracts at implementation time. Encode inputs, validate URL schemes, reject credentials and untrusted executable URLs. No automatic posts, provider discovery, tracking or third-party script loads by default.
- Reuse existing component/action registration and popup lifecycle; no separate housing. Provide keyboard/touch access and honest success/cancel/failure feedback.
- Integrate as optional public item action in Panel-Base collections/panels, existing universal addon manifest/preview/export, native Shopify product blocks/cards, and MayFaire Fire public storefront (dist/mayfaire-fire). Audit each host; no private Merchant inventory sharing unless a public listing URL is explicitly supplied. Native commerce and canonical product URLs stay authoritative.
- Tests: URL validation/encoding, public-data boundary, copy/native fallback/cancel, provider handoff only on click, multiple instances, focus/cleanup, mobile and Shopify fixture, package regression. Example card, handmade jewelry and article. No live publication without owner request.

### UC-20 — Marketing operations and reporting (provider integration workstream)

Remote overlap audit: core/connectors.js and server/connectors.mjs already own neutral operation definitions, authorization and dispatch; Merchant marketplace-manager and workspace connections already own provider registration, connection ownership and preview/approval patterns. Existing ads/growth registry entries include campaign status, budget pacing, ROAS/CTR/CPC/CPA, audiences and creative previews; reuse these displays, charts, collection filters and event scheduling. Do not build a second connector executor, authentication system, ad dashboard atom set or separate campaign UI framework. UC-19 visitor sharing is independent; owner-authorized organic publishing belongs to provider operations, not public share actions.

- Initial provider research: Pinterest API v5, verify app approval, scopes, ad-account access, current budget minima, attribution and supported operations before coding. Metricool may supply existing organic analytics; avoid duplicate data retrieval when an authorized connector suffices. Future Google/Meta/Amazon are optional adapters.
- Stage A: read-only provider account/campaign/report retrieval, normalized metrics with source, currency, reporting period, attribution window and freshness; missing metrics remain unknown. Map to existing displays. No secrets client-side.
- Stage B: local campaign draft and nonspending preview. Neutral contract for objective, targeting, budget (currency and lifetime/daily distinction), schedule/timezone, creative, destination/product references and provider capabilities; preserve provider-specific fields in adapters. Explicitly surface unsupported fields. No invented targeting or estimates.
- Stage C: only after separate owner approval of execution rules and verified provider access, implement create/activate/pause/change through existing authorized dispatch. Bind approval to exact account, campaign revision, spend limit, start/end and payload; revalidate at execution, use idempotency/reconciliation and honest failure states. Default writes disabled. No automatic budget increases, unattended spend or production launch.
- Initial use case: small MayFaire Fire campaign with proposed $21 total / seven days, subject to actual provider minimum and owner's approval. Track spend, outbound clicks, attributed purchases and cost per purchase; distinguish revenue from profit and organic from paid. This is an illustrative draft, not a live campaign or standing authorization.
- Tests: permissions/tenant isolation, revocation, missing metrics, currencies, stale drafts, unsupported operations, budget bounds, duplicate retries and simulated partial failures. Fixtures first; read-only live acceptance only when authorized. No provider integration is claimed complete.


Local UC-17 verification is complete; UC-19 is implemented and verified locally under PUBLIC-SHARING.md. Exact observed outcomes belong to SPINE.md. UC-20 remains separate and unimplemented; no campaign or spending authorization.

UC-20 access/reuse audit (2026-11-28): available Metricool/Shopify reads and existing connector/display paths were verified in MARKETING-DISCOVERY.md. Direct paid Pinterest account inspection remains pending sign-in; no new adapter or campaign draft/write. The $21 and earlier $30 envelopes both remain unapproved; no budget selected.
