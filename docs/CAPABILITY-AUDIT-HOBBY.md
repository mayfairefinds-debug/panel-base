# Hobby capability pre-audit — implementation handoff

Remote source inspected at 7371d2b. Not an executed test receipt. Recheck changed files after package work; do not repeat unchanged API discovery.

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
- UC-09: core/collection-query.js handles partial search/filter/sort, not demonstrated exact multi-line quantity matching. Inspect before creating pure matching logic.
- UC-05/14: calculations and native host actions are separate. No fake mutation or quote. Existing pricing code may be business-specific; extract only proven reusable math.

## Verification commands

npm run check; node --test tests/core.test.mjs tests/layers.test.mjs plus targeted new tests; npm test; npm run test:browser (or relevant existing browser contract pages); npm run verify:package when distribution affected. Record actual results and compare to baseline. Shopify fixture checks only if theme files change.

## Stop condition

Once the first two fixtures render through the same generic composition and checks pass, update SPINE.md with exact changed paths, test outcomes and next smallest gap. Do not expand scope to connectors or entire industry apps.
