# Hobby capability pre-audit — implementation handoff

Original PR #4 pre-audit inspected remote `7371d2b`; that historical inspection is preserved below. Reconciled locally at HEAD `8c8d059a14130cac7b10c480ba934f679adc3653` with completed uncommitted PB-EM-001–006 and the owner-authorized Phase 1. The original APIs were rechecked rather than rediscovered. Current implementation/verification: [SPINE.md](SPINE.md), [RECORD-DETAILS.md](RECORD-DETAILS.md). Square/site delivery acceptance is independent of capability development.

## Phase 1 routing

| ID | Decision from source inspection | Exact existing API | Remaining work |
|---|---|---|---|
| UC-01 attributes | Compose | display/values.js: keyValue(label,data,options); core/format.js: formatValue(value,options); display/collections.js: list(items,render) | Fixture with ordered typed fields, null shown as em dash. No new atom. |
| UC-03 reference values | Compose + candidate pure calculation | values.js: stat(data,{label,type,currency}), delta(change,{percent,label,favorable}); delta expects fractional percent | Audit core/statistics.js and existing pricing math for compatible generic calculation. Guard finite numbers, same currency/unit, zero reference and missing data. Display absolute difference separately; don't imply stale reference is current. |
| UC-04 history | Compose | display/series.js: sparkline(values,{width,height,label,fill}); charts/shell.js: chartShell(source,{type,view,state,onChange}); core/descriptor.js: dataDescriptor({id,title,rows,fields,x,y,state,error}) | Use dated rows for irregular intervals; use sparkline only for explicitly ordered uniform samples. Preserve missing data. Dispose chartShell on teardown. |
| UC-07 event timing | Compose static; candidate extension for live countdown | core/format.js: relativeTime(value,{now,locale}); values.js: keyValue | Existing relative time is approximate and not live. Start static; live timer only with explicit lifecycle and deadline contract. |
| UC-10 assessment | Compose | keyValue, status, list, atoms/ui.js: link(label,href,attributes) | Use labeled assessment records, not star rating for certification. Source supplied, unknown remains unknown. |
| UC-12 events | Compose | display/collections.js: timeline(items) takes date,label,detail; display/series.js: timelineBar(items,{min,max,label}) | Existing timeline renders date only; use explicit time/timezone label for events. No new calendar unless required. |
| UC-02 variant comparison | Compose preview; host handoff pending | item-collection, core/collection-query.js: collectionRows(rows,fields,{terms,sort,direction}); atoms/inputs.js | Inspect current native product options and exact variant binding before implementing selection. No duplicate commerce state. |

Existing registry already includes single values, delta, key-value, sparkline, chart shell, timeline, gallery, progress and data states. Existing library-demos.js exercises them. Do not register those again. The canonical registry is dist/checklist.js; additive capabilities use dist/extensions.js only when genuinely new.

## Minimal first implementation (proposed)

1. Add a domain-neutral composition example to the existing demo/recipe mechanism, using supplied fixtures. Inspect library-demos.js, extension-demos.js and docs/RECIPES.md for the smallest valid hook; do not create a parallel registry or standalone application.
2. Fixture A: card record (set, number, condition, seller price, reference value, dated samples). Fixture B: jewelry record (material, locality, condition, asking price, appraisal, dated samples). Both supply the same neutral field descriptors and comparison inputs; labels vary.
3. Compose keyValue/stat/delta/chartShell, avoiding new CSS unless existing classes cannot meet the contract. Do not use delta for missing values. Format values with explicit type/currency; the existing formatValue coerces some nonnumeric values, so validate numeric inputs before formatting.
4. Reference comparison contract candidate: signed difference = observed minus reference; ratio = difference / reference only for positive reference; invalid/incompatible values produce unavailable state. Favorability is caller-configured, never inferred from industry. Do not silently treat null as zero. Source/as-of displayed separately. Check existing generic functions before adding one.
5. Keep demo data distinct from actual merchant data. No provider calls, persistence, checkout or publication.
6. Add targeted pure tests only for new logic; use current library browser checks for composition plus explicit missing/zero/incompatible inputs and narrow viewport. Update relevant contract and status. If a new function is needed, place pure math in core, not a display or business preset.

## Next phase pointers

- UC-06: display/collections.js gallery(items) renders images/captions; atoms/ui.js image(src,{alt,fallback,...}) handles fallback; BasePreview is a popover. None of these observations proves zoom/pan is missing throughout repo. Search note-view and theme product-media first.
- UC-08: display/measures.js measure(value,{kind,min,max,target,label,segments,width}) already renders completion. Audit unique membership/missing-item calculation separately.
- UC-09: core/collection-query.js handles partial search/filter/sort, not demonstrated exact multi-line quantity matching. Audit completed; exact identity/quantity matching now implemented under LIST-MATCHING.md.
- UC-05/14: calculations and native host actions are separate. No fake mutation or quote. Existing pricing code may be business-specific; extract only proven reusable math.

## Verification commands

npm run check; node --test tests/core.test.mjs tests/layers.test.mjs plus targeted new tests; npm test; npm run test:browser (or relevant existing browser contract pages); npm run verify:package when distribution affected. Record actual results and compare to baseline. Shopify fixture checks only if theme files change.

## Stop condition

Once the first two fixtures render through the same generic composition and checks pass, update SPINE.md with exact changed paths, test outcomes and next smallest gap. Do not expand scope to connectors or entire industry apps.

## Executed local audit / reuse decisions

| ID | Current decision | Owning paths and remaining boundary |
|---|---|---|
| UC-01 | Existing composition, implemented | `components/record-details.js` uses `display/values.js:keyValue` and `display/collections.js:list`; ordered fields, strict primitive normalization, zero/false/missing states. No new atom. |
| UC-02 | Existing read-only composition, implemented | Supplied option IDs, typed values and true/false/unknown availability use lists/keyValue. Inspected `themes/panel-base-shopify/snippets/product-options.liquid` option-value URLs and `product-buy.liquid` hidden `name="id"`/availability checks. Native variant selection remains authoritative; no addon mutation or selection handoff invented. |
| UC-03 | One proven new pure function + existing displays, implemented | `core/statistics.js:compareRates` concerns independent binomial samples; Merchant `legacy/src/pricing-records.mjs` concerns approved-price snapshots, not generic dimensional comparison. New `core/reference-comparison.js:compareReference`, only new extension ID `reference-comparison`. Existing stat/delta/keyValue render result/provenance; strict dimensions, zero/negative reference, missing/overflow tests. |
| UC-04 | Existing renderer/table composition, implemented | `charts/render.js:renderChart`, `core/descriptor.js:dataDescriptor`, `display/collections.js:table`; irregular timestamps, null gaps and exact sample timestamps. `chartShell` excluded from this addon recipe because its context menu may portal to body and its share URL assumes the host has layers.html. No chart engine fork or new chart registration. |
| UC-05 | Owner-approved new additive pure capability, local candidate pending independent review | Existing controls/displays/formatting compose the demo; collection constraints, reference comparisons and application auction policies do not supply the approved declarative evaluator. One bounded exact rational implementation, canonical decimal strings, typed references/eligibility/rounding, shared retail/material/education configurations. [Contract](CONDITIONAL-CALCULATION.md). No binding quote or commerce action. |
| UC-06 | Audited extension; implementation after owner approval | Existing image/gallery/preview, note regions, workspace zoom, Merchant photo selection, shop thumbnails and native product media were inspected. None exposes an independent source-bound read-only inspector; only that composition is newly registered as `image-inspector`. The owner approved single/compare views, explicit selection, Fit/Zoom/Reset and native scrolling with memory-only state/public HTTPS references. [Audit/contract](IMAGE-INSPECTION.md), verification receipt in SPINE.md. |
| UC-07 | Existing static composition, implemented | `core/format.js:relativeTime` against explicit snapshot plus full date/time/zone; no live countdown or timer registration. Missing, started and cancelled states visible. |
| UC-08 | Proven pure calculation + existing displays, implemented | Existing query/search APIs do not calculate exact target membership or quantities. Owner approved default unique-ID plus optional quantity mode, exact source IDs, capped progress, separate missing/unrelated and no percentage without a target. New `core/collection-completion.js:collectionCompletion` is registered once; existing record recipe/measure/list and addon mechanisms render both modes. [Contract](COLLECTION-COMPLETION.md), current receipt in SPINE.md. |
| UC-09 | Implemented after audit/owner decision | `core/collection-query.js` partial field matching is not assumed to be exact quantity-aware multiline matching. Owner approved exact IDs/configured fields and quantities; implemented by core/list-matching.js and native review in the existing record/addon flow. See LIST-MATCHING.md. |
| UC-10 | Existing evidence composition, implemented | keyValue/list/status and safe link, explicit issuer/method/result/date/reference/verification. Unknown stays unknown; no fake certification lookup or star rating. |
| UC-11 | Session extension of existing collection builder, implemented locally; independent review pending | Explicit Create/Select/Rename/Duplicate/Remove with stable IDs and independent mounted drafts/History. Same builder owns calculations and host Apply; missing references remain unavailable and block Apply. [Contract](SESSION-COLLECTIONS.md). Durable ownership/version/conflict binding remains deferred; no addon store. |
| UC-12 | Existing native list/time composition, implemented | list/keyValue and Intl with supplied timezone, status and nullable start/end; timeline's date-only formatting is insufficient by itself. No new calendar. |
| UC-13 | Deferred authorized host service | Existing connector boundaries; no consent/subscription/delivery service introduced. |
| UC-14 | Deferred host action contract | Native host IDs/options remain authoritative; no fake bulk cart, reservation, order or price/stock mutation. |

All Phase 1 rows use `presets/record-examples.js` card, jewelry and equipment samples through the same renderer and existing addon preview/export/runtime. The baseline 194 catalog IDs are unchanged. `core/record-details.js` is bounded recipe validation, not a duplicate registry or industry model. Pure and browser receipts are recorded in SPINE.md; no external data access or live store acceptance is claimed.

UC-15–18 development queue and the UC-18 docking/grouping/geometry/ownership source audit: [CAPABILITY-QUEUE.md](CAPABILITY-QUEUE.md). Housing work extends BasePanel/PanelWorkspace; no second panel implementation.

UC-18 is implemented after the source audit and owner-approved geometry/lifecycle decisions; [PANEL-OWNERSHIP.md](PANEL-OWNERSHIP.md). UC-15–17 source reuse audit: [CAPABILITY-AUDIT-COLLECTION-TOOLS.md](CAPABILITY-AUDIT-COLLECTION-TOOLS.md); no builder/comparison/relationship implementation or placeholder registration claimed.
