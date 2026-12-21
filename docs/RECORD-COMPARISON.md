# Mapped record comparison — UC-16

Inherits [PANELBASE.md](../PANELBASE.md) and [RECORD-DETAILS.md](RECORD-DETAILS.md). The specialized behavior below applies to this capability, not to every host or composition.

Owner-approved equality/view contract, 2026-11-27. Reuses existing record/value/table displays, reference math, image inspection and housing. Current observed verification and next task are in SPINE.md. No source write, conversion, provider discovery, storage or publication.

## Trigger and result

Select two supplied source IDs and compare explicitly mapped fields. The same source may be selected on both sides. Results distinguish `equal`, `different`, `missing` and `incompatible`. Differences-only hides confirmed equal fields; missing/incompatible rows remain eligible. Images are independent inspection of supplied references, never image similarity or evidence of field equality.

The owner approved exact typed comparisons: text is exact by default, optional explicit case-insensitivity; no trimming/coercion; exact finite numbers/booleans; valid explicit-offset dates compare by instant. Missing/null remain unknown even on both sides. Empty text is a present value. Incompatible types/dimensions stay separate with no numeric delta.

## Reuse audit and owning layers

| Existing source | Behavior / decision |
|---|---|
| `core/reference-comparison.js` | Strict compatible numeric difference/ratio, no missing coercion or inferred dimensions. Reuse without changing its contract |
| `core/record-details.js:recordDate` | Existing strict explicit-offset timestamp validator. Moved unchanged into shared `core/record-date.js`; original export remains available |
| `core/descriptor.js`, `display/collections.js:table` | Explicit schema, existing native table/search/sort/scrolling; reuse for formatted comparison results, not inferred field mapping/equality |
| `display/values.js`, `core/format.js`, native atoms | Counts, typed display, source selects, differences checkbox and Reset; no new atom |
| `core/image-inspection.js`, `components/image-inspector.js` | Existing HTTPS/source-ID validation and single/compare image selection/Fit/Zoom/pan/disposal. Reuse rather than a second viewer |
| Record/addon/housing | Same record validation/renderer, preview/export/runtime/package and mounted panels/flyouts. No new editor, registry or packaging system |

New gap: explicit typed field mapping/classification and a read-only comparison composition. Only extension `record-comparison` is registered; original 194 entries remain unchanged. Names, source keys, units/currencies and industry examples stay in supplied configuration.

## Public configuration

```js
const config = {
  label:'Supplied records',
  fields:[{id:'name',label:'Name'}, {id:'amount',label:'Amount'}],
  records:[
    {id:'source-A',label:'First record',
      mapping:{name:'displayName',amount:'unitAmount'},
      values:{displayName:{type:'text',value:'Example'},
        unitAmount:{type:'number',value:10,currency:'USD'}}},
    {id:'source-B',label:'Other record',
      mapping:{name:'caption',amount:'listedAmount'},
      values:{caption:{type:'text',value:'Example'},
        listedAmount:{type:'number',value:12,currency:'USD'}}}
  ],
  selectedIds:['source-A','source-B'],differencesOnly:false,
  images:[]
};
```

`core/record-comparison.js:recordComparison(config)` copies/validates/freezes data. `compareRecords(config,selectedIds=config.selectedIds)` returns frozen `selectedIds`, ordered `rows` and counts by state. Row sides retain the actual mapped `sourceKey` and typed `sample`, plus missing-side diagnostics and existing numeric-reference result where applicable. No arbitrary source property discovery, nested path evaluation, prototype lookup or business inference. Unmapped values and unknown canonical mapping keys reject; a mapped source key with no supplied value remains unknown.

Limits: 40 canonical fields, 24 records, 24 public image references; IDs/labels/source keys 200 characters, canonical field IDs 64, text values 2,000 and units 80. Canonical IDs use letters/digits/underscore/hyphen starting with a letter. Source IDs/keys remain exact opaque strings; punctuation/dots in source keys are literal keys, not selectors. Duplicate source IDs/field IDs reject. Field `caseSensitive:false` enables JavaScript lowercase equality for text only; no locale/accent/whitespace normalization.

Typed cells have `type:'text'|'number'|'boolean'|'date'`, `value`, and numeric-only optional `unit`/`currency`. Values must match their declared type or be explicit null; no numeric/boolean/date string coercion. Empty text, whitespace, zero and false are preserved. Dates use the shared original validator and compare epoch instants. Invalid dates/nonfinite numbers/malformed cells reject the configuration instead of silently becoming equal/unknown. Numeric units match exactly and currencies require uppercase three-letter codes. Missing/null classification precedes compatibility: neither side can establish equality without a value.

Numeric deltas reuse `compareReference`: left minus right, only when that existing contract accepts the explicit compatible dimensions/values. Unitless/unspecified or overflowing reference calculations yield an unavailable numeric result even though strict field equality/difference can still be known. No conversion, ratio-based equality, percentage score or favorable/unfavorable classification is introduced. UI shows the signed difference only; no derived image score.

Default selection is first/second supplied source, or the only source on both sides. An empty record list uses `[null,null]` and unknown mapped rows; unknown selected IDs reject. Identical source labels are disambiguated by exact IDs in native selectors. Public snapshots are independent copies.

## Views and image mapping

`components/record-comparison.js:createRecordComparison(config)` returns a read-only native section with `.snapshot()` and idempotent `.dispose()`. Snapshot contains selected IDs, differences-only state, copied result, `includedFieldIds` (comparison filter only), existing table state and optional image inspection state. There is no new editing/Apply API; host source replacement uses existing record/addon update mechanisms.

The existing table renders declared types, source keys, exact text/number representations, dimensions and result reasons. Quoted text and pre-wrapped cells preserve empty/whitespace distinctions. Numeric values are not rounded to imply equality. A readable minimum table width uses the existing bounded native scroll region; a visible instruction and keyboard/touch scrolling provide access at narrow panel widths. Existing table search/sort remain independent user controls; they can further narrow/reorder rows included by differences-only. Reset comparison restores configured pair/filter, clears table query/order and resets images. Field counts always describe all configured mappings, not only searched rows.

Global `images` use the existing `{id,label,alt?,url:https|null}` image-reference schema. Each record optionally supplies `imageIds` referencing that pool. Only references belonging to the selected pair reach the inspector; unused record images are not prefetched. Both sides with supplied references use the existing compare view, initially selecting each record's first mapped image. Same image ID can be explicitly associated with both records. Subsequent image selection/zoom/pan follows the existing inspector contract and does not affect field equality.

If only one record supplies references, a clearly labeled single inspector shows that record's images and identifies the other side as unavailable; it does not substitute an image into a missing side. Neither side supplied means no inspector/request. A null URL remains an unavailable source, never another original. HTTPS/CORS/CSP/rights and decoding/caching behavior remain governed by IMAGE-INSPECTION.md; no provider discovery, byte comparison, recognition, similarity scoring or original edits.

Changing only field filters retains the same inspector/images/zoom. Changing the selected record pair disposes the previous inspector and creates the appropriate selected-source view. Existing panel move/dock/minimize/close/restore retains mounted comparison and image controls. Dispose aborts component handlers and releases the owned inspector/resources; snapshots reject afterward. No persistent preferences or source data store.

## Existing addon and examples

Optional `record.recordComparison` carries this configuration alongside existing `record.comparison` numeric-reference data; that earlier field/API remains unchanged. Same loader/runtime/preview/configured JSON export/code snippet/update/dispose and dependency-closure packager. Export captures configured initial view, not silently persisted transient selections. Invalid configuration updates preserve the previous mounted addon. Existing 32 KiB manifest and 8-feature limits still apply.

`presets/record-comparison-examples.js` holds fictional card, jewelry and unrelated equipment mappings. Default examples have no image URLs; existing explicitly supplied/intercepted fixtures demonstrate images in browser checks. No new image/provider integration or specialized card/jewelry component.

## Verification

`tests/record-comparison.test.mjs`: mapping/order/immutability, all four states, exact primitive/case/whitespace semantics, date instants/original validator export, null/self/empty comparisons, dimension/overflow behavior, prototype-safe projections/bounds, invalid input and three-domain record/addon roundtrip. Existing library contracts cover actual selects/filter/Reset/table display/state, image-node retention, missing-side handling, source immutability and disposal.

Existing extracted-addon runner covers native desktop click/keyboard and phone touch, exact-ID/self-selection, uncertainty retained by differences-only, HTTPS image decoding/source IDs, zoom/node retention, pair-change cleanup, Reset, housing continuity, keyboard table scrolling, malformed-update retention and disposal. `EMBED_COMPARISON_ONLY=1 npm run verify:embed` selects this development slice in the same runner; full verification remains required. Source/provider data and original images remain unchanged. Actual results/artifacts and unavailable checks are recorded in SPINE.md.
