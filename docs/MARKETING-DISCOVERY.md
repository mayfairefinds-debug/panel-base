# Marketing discovery — reviewed development checkpoint

This is the shareable UC-20 checkpoint for `checkpoint/panel-base-2026-11-28`. The complete original local document and raw evidence remain unchanged on the owner's machine. Account identifiers, campaign/product IDs, traffic/sales/Pin metrics, private listing observations and browser-session details are intentionally excluded from this committed copy.

## Direction and scope

The owner-directed process remains Connect → Explore → Use → Evaluate → Document → Integrate. Business operations use existing authorized tools; another application, dashboard, executor, MCP service or autonomous worker is not justified merely by a proposed provider capability.

UC-17 and UC-19 implementation/verification are preserved in SPINE.md. UC-20's available-source/reuse audit is complete; direct paid Pinterest account inspection and Stage A integration remain incomplete. This checkpoint task does not resume them. ChatGPT is handling architecture reconciliation directly through GitHub.

## Preserved UC-20 checkpoint

- Existing connected Metricool account/Pin analytics and Shopify reports were read successfully; exact inputs and returned data remain in ignored local evidence.
- Pinterest metric discovery exposed evolution and posts data, not paid spend/campaign reporting. Existing social connection metadata does not prove Ads API scopes, app approval or ad-account roles.
- Returned reports have omitted/null dates, revised historical values and different cohorts. Preserve every retrieval snapshot and its requested interval. Do not treat revisions as newly dated traffic, silently replace unknowns with zero, or combine incompatible account/Pin/session reports.
- Source currency, period, reporting time basis, attribution and freshness must stay attached to facts. A UTM label is not verified campaign identity; a checkout-session event is not proof of a paid order. Cost/return ratios remain unavailable without compatible inputs.
- Listing-readiness checks do not change products or establish physical stock/checkout acceptance. Inventory policy/tracking matters when interpreting reported counts. Per-item findings remain local.
- Direct paid-account identity, roles, app approval, scopes, exact campaign state, spend, catalog/domain/tag/targeting facts and account-specific budget minimums remain unverified. Missing access metadata is not an observed permission denial.
- Both previously discussed spend envelopes are unapproved proposals. No budget is selected, no remote draft is created, and no post, campaign/product change, publication or spend is authorized.

## Existing implementation reuse

| Owner | Reuse decision |
|---|---|
| `dist/core/connectors.js` | Existing bounded definitions, copied JSON and scoped tool descriptors; no credentials or speculative live operation registration |
| `server/connectors.mjs:ConnectorService` | Existing single UI/AI execution boundary, trusted authorizer, default-disabled providers/writes, repeat authorization, cancellation and safe failure |
| Existing workspace connections / marketplace manager | Preserve server-owned identity, private credentials, connection ownership and exact preview/approval rules; a connected ChatGPT app is not automatically an application-side credential |
| `dist/presets/business.js`, canonical Ads and growth entries | Existing campaign status, pacing, efficiency, audience, creative and chart/date configurations; no new marketing atom/dashboard framework |
| `dist/core/format.js`, `dist/display/values.js`, `dist/display/renderer.js` | Existing typed missing-value/table/card/data-state composition; validate/retain unknown inputs rather than manufacturing zero or success |
| UC-19 public sharing | Visitor public-link handoffs remain independent of authenticated owner publishing and paid provider operations |

This source audit defines no new universal report API. Before implementation, observe the actual authorized report shape and establish a reusable need; resolve material data/ownership/lifecycle decisions with the owner.

## Stage boundaries

Stage A is read-only authorized account/campaign/report retrieval with source, currency, period, attribution, freshness and coverage. Stage B is a local nonspending preview. Stage C requires separate exact-account/revision/payload/budget/schedule approval and the existing trusted dispatcher; even a provider-side draft is a remote write. No automatic budget increases, retries, launch or unattended spending.

Current documentation distinguishes access tiers/roles/scopes, advertiser-currency microunits, omitted metric fields and attribution/time basis. Lifetime, flexible average-daily and fixed-daily budgets are different controls; proposed audience allocations are not necessarily equal provider allocations. Actual minimums must be verified rather than inferred from illustrative budgets.

References: [Pinterest access tiers](https://developers.pinterest.com/docs/key-concepts/access-tiers/), [campaign analytics](https://developer.pinterest.com/docs/api/v5/campaigns-analytics/), [campaign budget guide](https://developers.pinterest.com/docs/work-with-ads/create-campaigns-and-ad-groups/), [budget behavior](https://help.pinterest.com/en/business/article/set-up-campaign-budgets), [Shopify sessions](https://shopify.dev/docs/api/shopifyql/2026-10/schemas/sessions_and_behavior/sessions), [sales](https://shopify.dev/docs/api/shopifyql/2026-10/schemas/sales_revenue/sales).

## Verification retained

The read-only audit passed 12 existing connector/layer tests, validated the 11-entry discovery inventory and null-aware arithmetic, and confirmed 79 implementation hashes unchanged against UC-19. No runtime/UI/package source changed in that audit. Full UC-17/19 implementation/browser/package receipts remain in SPINE.md; no new certification is implied here.

Local-only evidence: `.local/marketing/pinterest-2026-11-24.json`, `.local/uc20-2026-11-28/`, and `.local/checkpoint-2026-11-28/`. They are excluded from Git and this checkpoint. No secrets, browser handoff URLs or raw report payloads belong in the discovery registry.
