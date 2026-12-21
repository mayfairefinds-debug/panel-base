# Commercial release readiness — foundation cycle closed

Planning/evidence receipt, 2026-11-29. Inherits [PANELBASE.md](../PANELBASE.md), [DISTRIBUTION.md](DISTRIBUTION.md) and the existing [purchase/setup](PURCHASE-SETUP.md) and [paid-delivery](PAID-DOWNLOADS.md) contracts. Accepted foundation revision: `cddc957b2498fb5888f2e9cfc5b3d24e8ce39808`. UC-13 is implemented, independently reviewed with no confirmed defects, verified and owner-accepted. **UC-01–19 are complete to approved local v1 scope; UC-20 is explicitly deferred. The planned foundation development cycle is closed.** This is not a new capability queue or authorization to release.

Evidence is repository/local-artifact inspection, not a new live account check. Dated product/public-download paragraphs conflict across older documents; the latest buyer-only direction in PAID-DOWNLOADS and DOWNLOAD-LINK takes precedence. No implementation, external delivery, provider write, purchase, publication, deployment or spending was performed for this readiness assessment.

## Sellable scope supported by the implementation

The technically supportable initial offer is a **downloadable, self-hosted Panel Base starter and reusable browser toolkit with editable source**, for buyers comfortable uploading static files and making source/configuration changes. It includes the workspace/panel system, browser-local Notes/input tools, component library/examples, supplied-data capabilities and optional SEO utilities. The full starter is the deliverable; the website ZIP is its upload-ready public subset.

Describe UC-11 as session collection management, UC-13 as enabled session/source-event observation with host-supplied delivery, and UC-14 as reviewed host-owned actions. Synthetic examples demonstrate reusable contracts; they are not live inventory/marketplace integrations or an alert-delivery service. Preserve the distinction between local Notes/layout storage and session-only feature state.

Do not market the current package as a hosted SaaS, general visual website builder, managed deployment service, persistent multi-device workspace, automatic updater, background monitor, turnkey provider automation or guaranteed notification delivery. Those are not included. Owner-specific public Shopify offer/configuration remains in the example: CUSTOMIZE.md explains how to replace or remove it. It contains no private Admin tokens. A developer starter can ship with disclosed examples; a generic turnkey customer website would require different acceptance and content decisions.

Commercial permission, license/distribution rights, price, support scope, update entitlement and refund/delivery terms are owner decisions. Existing records describe a $19 Shopify starter; that is evidence of prior setup, not a fresh live price/availability verification or approval of new terms. [Product scope](PRODUCT-DIRECTION.md), [existing listing evidence](SHOPIFY-PRODUCT.md), and [distribution limits](DISTRIBUTION.md#preserved-behavior-and-limits).

## Already packaged and verified

Local release: **0.7.0 / `471f5259e8e11925b25effa4da16f7cc5b271d651bec6057947678ee3aa64015`**. No new package was built during acceptance. Both existing ZIPs were CRC-checked, hashed and inspected; the packaged calculation/subscription module matches accepted source and the four private files are absent.

| Artifact | Existing file | Bytes / SHA-256 |
|---|---|---|
| Full starter | [starter ZIP](../releases/panel-base-0.7.0-471f5259e8e1-starter.zip) | 457,869 / `f891218148f30cbe1a7f14be587d452aa4f32d1550c325fbc023dc90e1a91735` |
| Static upload | [website ZIP](../releases/panel-base-0.7.0-471f5259e8e1-website.zip) | 424,253 / `95086b7fb450422d42f6c66b4c2c6bb772f835537896c8b4607f5ed5f147bb1a` |

The release records **220 verified payload files / 207 public files**. Starter root includes README.md, START-HERE.html, CUSTOMIZE.md, manifest.json, verify.mjs, serve.mjs, package.json and optional SEO tools. Uploading public/ requires no package install/build. Optional local preview/verification uses **Node 22+** without npm dependencies. Source is editable; this is not a signed updater or grant of commercial rights.

Carried exact-source evidence: **471 Node passed / 1 platform skip**, **423 syntax files**, full extracted-package regression **exit 0**, library **242/242 at desktop and phone sizes**, native consent/source/lifecycle and existing product/Notes/input/panel/root/subdirectory/independent-server checks. UC-13 final read-only review passed its 20 existing targeted tests plus 2 narrow probes and established no defects. No full suite/audit was repeated for the unchanged integration. [Implementation receipt](SPINE.md), `.local/uc13/verification.json`, `.local/uc13-accept/package-inventory.json`.

## Actual customer blockers and installation limits

- **Offer/terms:** packaged software exists, but commercial scope/license/support/update/refund/delivery promises still require an explicit decision and accurate listing. Do not advertise future services as included.
- **Customer installation acceptance:** existing extraction/CDP checks establish package portability, not an independent buyer's first-run experience. A controlled recipient must receive the exact starter, follow README/START-HERE, upload public/ or the website ZIP, and demonstrate the offered workflow on the chosen supported environment. Check examples/configuration, Notes backup/origin behavior and recovery/support instructions.
- **Hosting facts:** file:// is unsupported; use a static server with correct JS-module MIME types and relative paths. HTTPS is required for relevant browser device APIs. Hosting/account/domain costs are separate; a custom domain is not inherently required. Node is optional for local preview, not a runtime requirement for static hosting. The buyer must understand editable source versus a hosted page editor.
- **Access/fulfillment:** current local `storefront-config.js` has `deliveryReady:false` and deployment configuration has `deliveryEnabled:false`. Paid-delivery documentation records a missing Shopify webhook signing secret, unverified customer-recipient email readiness, required merchant webhook setup and incomplete paid starter delivery/refund/reissue acceptance. Other-product checkout/test-order evidence does not prove starter delivery. These are dated recorded blockers, not freshly queried live state.
- **Version distribution:** the local accepted ZIP is newer than the download-pointer release recorded in PAID-DOWNLOADS. Approving/merging source or building a ZIP does not upload it, advance private R2 latest.json, update the storefront, or deliver it to customers.

Square installation/CSP/commerce/removal acceptance is required only if the offer claims support for that integration. It is not a prerequisite to selling a self-hosted starter for an independently accepted static-host route. Current strict-inline-CSP exclusions and physical-device/screen-reader/other-engine limits must remain honest. Existing Shopify theme/cart/test-order work is a separate product's evidence, not a foundation feature to restart. [Embed acceptance](UNIVERSAL-EMBED.md#square-pilot-gate), [standalone distribution](DISTRIBUTION.md), [paid delivery](PAID-DOWNLOADS.md).

## Prioritized minimum release checklist

| Priority | Required for the initial offer | Completion evidence / remaining decision |
|---|---|---|
| 1 | **Approve the narrow offer and terms.** Sell the editable self-hosted starter; state supported environment, hosting responsibilities, local/session limits, price, license, support and update/refund/delivery promises. | Source/package scope is established above. Owner approval of commercial wording/terms remains; no new feature work is necessary to make that decision. |
| 2 | **Designate the exact buyer bundle.** Use the verified starter + website subset and their manifest/hashes. Reconcile the release identity/version with the listing and customer instructions. | Existing ZIPs and verification already available. Do not silently overwrite a published immutable version or claim an older hosted download contains this code. |
| 3 | **Run one controlled recipient-install dry run.** Receive the chosen ZIP through the intended fulfillment route, verify/extract it, follow instructions and complete the advertised Notes/workspace/library workflow on the selected supported host/browser. | Local extracted root/subdirectory/independent-server evidence is complete. Actual recipient handoff/installation and clear support/recovery instructions are the remaining acceptance evidence. Later real host/account actions need explicit authorization. |
| 4 | **Approve and verify one fulfillment route.** Manual fulfillment is a possible first route; automation is required only if promised. Verify actual paid/non-refunded order and intended recipient through the existing authoritative commerce process, hand off the exact private bundle, and record fulfillment/outcome using the existing order workflow. | Choose/approve the manual operating policy below, or complete the existing automated prerequisites and paid-delivery/refund/reissue test. No new notification service, entitlement store or public ZIP endpoint is needed merely to plan a manual route. |
| 5 | **Align purchase presentation and obtain release authorization.** Listing, delivery timeframe, readiness flags and customer instructions must match the tested route before taking orders under that promise. Then obtain separate explicit authorization for any publication, deployment or buyer-download-pointer change. | Existing purchase panel remains disabled for delivery readiness; no switches were changed here. No immediate-download claim before verification, and no public/shared ZIP workaround. |

This is the whole minimum checklist. Improve implementation only when one of these acceptance steps demonstrates a concrete defect or missing promised behavior. Do not reopen foundation architecture or add numbered capabilities as a substitute for release decisions.

## Manual delivery as an initial alternative

**Technically viable for a small, explicitly manual launch, but not yet an approved/tested operational path.** The verified ZIP can be handed to an individually verified paid buyer through an owner-approved private attachment/transfer channel. The seller must approve the actual channel, fulfillment timeframe, recipient/payment checks, support/replacement/refund handling and proof of receipt/installation. State manual fulfillment honestly rather than promising instant download. This can defer webhook automation and transactional-email onboarding without requiring new code, hosting automation or a new database.

Two important boundaries remain:

1. Existing accepted policy uses buyer-only seven-day signed links with replacement and refund revocation. Sending a ZIP attachment or another private-transfer mechanism is a **policy alternative needing explicit owner approval**, not an automatic exception. A downloaded copy/attachment cannot be recalled; do not promise link expiry/revocation for a delivery mechanism that cannot provide it. The same limitation applies to copies already downloaded through expiring links.
2. The current operator `/reissue` endpoint is **not** a way to manually enroll new paid orders: it requires an existing paid grant. It still depends on configured signing/database/email prerequisites. Do not assume the disabled automated service already offers a working manual signed-link route. Preserve the closed public download and private R2 access; an unlisted shared URL or checkout redirect is not buyer authorization.

If the owner retains the existing signed-link policy unchanged, the documented automated configuration/acceptance path remains necessary unless an already supported compliant manual mechanism is established. No attachment, link, grant, email, order update or policy change was performed here.

## Optional work, not initial starter requirements

- Automated delivery, guided deployment/domain setup, accounts, hosted editing/synchronization and automatic updates, unless specifically included in the approved initial offer.
- Durable session collections/templates, UC-20 marketing/provider operations, additional numbered capabilities, broader marketplace adapters and Merchant commercial services.
- Square or other-platform certification beyond the chosen supported route, broader device/browser certification and storefront/theme editions beyond the starter's promised support scope.

**Future practical-use scenario:** a game-design notebook and a reusable, user-created workspace template. Use the existing Notes/content, panel arrangement and configuration families as the starting point; do not assume geometry storage serializes content or permissions. Template ownership/content scope/versioning/sharing must be defined if this scenario is later authorized. It is a product-use experiment, not a numbered capability, release requirement or implementation task now.

Readiness assessment/acceptance receipts: `.local/uc13-accept/`. Full prior private SPINE/STATUS evidence is retained; this document supersedes their historical capability-next-task routing for the now-closed foundation cycle.
