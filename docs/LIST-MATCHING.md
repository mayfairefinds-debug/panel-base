# Quantity-aware list matching — UC-09

Inherits [PANELBASE.md](../PANELBASE.md) and [COLLECTIONS.md](COLLECTIONS.md). The specialized behavior below applies to this capability, not to every host or composition.

Source audit, 2026-11-27. Existing addon, display, collection-completion and image-inspection baselines are preserved. No source/provider mutation or publication is part of this work.

## Reuse findings

| Existing implementation | Verified source behavior | Missing part of UC-09 |
|---|---|---|
| `core/collection-query.js:collectionTerm/matchesTerm/collectionRows` | Explicit-field case-insensitive partial-value search, AND terms and sorting | No multiline quantity grammar, exact ID/name classification, per-line ambiguity/unmatched states or explicit resolution |
| `core/collections.js:queryRows` | Filtering, sorting, pagination over supplied records | Not a quantity-aware request parser or identity resolver |
| `core/collection-completion.js:collectionCompletion` | Exact IDs, duplicate aggregation, capped coverage and missing/unrelated diagnostics | Consumes identities that are already known; it must not guess which product/name a line represents |
| `components/item-collection.js` | Identity-bearing rows, host-controlled renderers/actions, query/sort/page UI and cleanup | Does not parse pasted requests or own product/variant identity decisions; its existing behavior should remain unchanged |
| `atoms/inputs.js`, `display/values.js`, `display/collections.js` | Native textarea/select/button/field and read-only result/list/table primitives | Suitable for composition around a new pure parser/matcher, rather than a new editor, registry or app |
| Existing parsing callers | Date parsing, note formatting, branding/camera decoding and collection tag parsing were inspected | None supplies this exact multiline quantity/ambiguity contract; no provider lookup/importer should be repurposed as one |

The proven candidate gap is one bounded pure parser/matcher in core, with an optional native review composition using the existing record/addon mechanisms. Names/IDs must remain explicit supplied data; no stock/cart action, price/availability assumption, fuzzy product substitution, account or persistence is implied.

## Approved behavior and public API

The owner authorized exact source IDs, explicitly configured field matching and quantities, separate ambiguous/unmatched reporting, and no silent ambiguous selection. Partial/fuzzy matches can only be suggestions. Implementation uses exact matches and partial suggestions; it adds no fuzzy identity engine.

`core/list-matching.js:listMatching(config)` copies, validates and deeply freezes configuration. `matchList(config)` returns deeply frozen `confirmed`, `ambiguous`, `unmatched`, `invalid`, `totals` and `ready`. No I/O, storage, source mutation, availability inference or cart action.

```js
const config = {
  fields: [{key:'name', caseSensitive:false}, {key:'version'}],
  items: [
    {id:'source-1', values:{name:'Example', version:'First'}},
    {id:'source-2', values:{name:'Example', version:'Second'}}
  ],
  entries: [{values:{name:'example', version:'Second'}, quantity:2}]
};
// matchList(config).totals => [{id:'source-2', quantity:2}]
```

Supply `entries` or `text`, never both. Structured entries have exactly one selector: `sourceId`, `query`, or a nonempty `values` map of configured fields. Explicit source IDs are opaque, case-sensitive and authoritative; missing explicit IDs never fall back. For `query`, an exact source ID takes priority; otherwise an exact value in any explicitly configured field is eligible. Structured field tuples require every supplied field to match. Unconfigured/private properties are rejected, never searched. Fields default to case-sensitive; `false` uses JavaScript Unicode lowercase comparison, without accents, whitespace, transliteration or locale inference. Duplicate source IDs reject the catalog.

Text uses one query per line, default quantity 1. Optional **positive integer, Tab, query** supplies quantity. Numeric names remain intact. This explicit delimiter is a parser choice, not an inferred industry syntax: `2x Example` is a literal query, not an implicit quantity. Blank lines are ignored while physical line numbers are preserved. Text query boundary whitespace is trimmed; structured selectors preserve exact strings (including whitespace-bearing source IDs). Invalid quantity/syntax lines are reported separately. Zero, fractional, negative and unsafe integer quantities do not confirm. Structured invalid configuration rejects atomically.

Exactly one candidate confirms. Multiple exact candidates are ambiguous, with all candidate IDs; none is selected. Zero candidates are unmatched, with separate partial-substring suggestion IDs from the same configured fields. Suggestions do not enter totals, readiness or confirmed results. Repeated confirmed IDs aggregate quantities; unsafe aggregate overflow rejects. `ready` means no unresolved/invalid entries, including an empty list; it does not imply stock, completeness or commerce acceptance. All lists retain source/request order. Limits: 1,000 items, 12 fields, 200 characters per identity/value, 200 entries/physical lines, 16,000 text characters. Existing addon manifest stays bounded to 32 KiB.

## Existing composition and lifecycle

`components/list-matcher.js:createListMatcher(config)` composes native textarea, button, field and existing list/text displays. `.snapshot()` returns an independent result copy; `.dispose()` aborts listeners and clears owned DOM/state. Text drafts invalidate the displayed result and snapshot immediately; explicit **Match list** recomputes. To resolve ambiguity, replace a query with the chosen exact source ID and match again; no suggestion auto-accept or first-candidate default exists. Structured entries render read-only results; hosts submit a revised configuration through existing update APIs. No external callback writes source data.

Optional `record.matching` uses this same schema in the existing record renderer, library selector, addon preview, JSON export, update/dispose and dependency-closure package. Export retains configured input, not unsaved review drafts. Card, jewelry and equipment examples live in `presets/list-matching-examples.js`; no domain rules in core/components. Only extension `list-matching` is newly registered; original 194 entries remain unchanged. No new atom/runtime/registry/editor/packager or backend.

## Verification

`tests/list-matching.test.mjs` covers identity precedence, exact field tuples/case configuration, ambiguity, suggestions, quantities/overflow, malformed text, immutability, bounds and addon roundtrip. Existing extracted-addon browser scenarios verify three domains at desktop/phone sizes, stale-draft clearing and native Match activation, retaining previous addon/image/completion checks. `library-checks.html` covers review/disposal. Actual results and limitations are recorded in SPINE.md.
