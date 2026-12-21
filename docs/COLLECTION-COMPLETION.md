# Exact target collection completion — UC-08

Inherits [PANELBASE.md](../PANELBASE.md) and [COLLECTIONS.md](COLLECTIONS.md). The specialized behavior below applies to this capability, not to every host or composition.

Local capability, 2026-11-27. Owner-approved contract: one universal function supports both modes; default to unique IDs, optionally count quantities, use exact source IDs, report missing/unrelated items separately, cap coverage at 100%, and return no percentage when no target is defined. Delivery/Square acceptance proceeds independently.

## Audit and ownership

`core/collections.js:queryRows` filters/sorts/pages supplied records; `core/collection-query.js:collectionRows` performs explicit-field partial matching. Neither calculates exact target coverage, missing/unrelated IDs, duplicate diagnostics or per-ID quantity caps. `display/measures.js:measure` already renders progress given a finite count and increasing range; it should not acquire source membership rules, and cannot render an empty zero-to-zero range. Existing item-collection requires unique row IDs for rendering; it is not a multiset calculation.

The proven gap is implemented once in `dist/core/collection-completion.js:collectionCompletion`. It is registered once as foundation extension `collection-completion`, alongside the existing comparison function; the 194 baseline catalog IDs remain unchanged. The existing supplied-record recipe composes the result with `measure`, keyValue, list, status and native disclosures. No new progress atom, registry, runtime, editor, preview, export, packager, store application or provider adapter is created.

Trigger: a caller supplies target/present lists and optional mode. Result: a defensive, deeply frozen data snapshot of coverage and diagnostics. Inputs remain unchanged. This operates only on supplied lists; it does not query stock, ownership, permissions, unloaded pages or personal collections. All durable data and source completeness belong to the host. Source IDs must be scoped to the same source/namespace by the caller; the function neither merges providers nor guesses identity from labels.

## API

```js
import { collectionCompletion } from './core/collection-completion.js';

const unique = collectionCompletion({
  targets: ['a', 'b', 'b'],
  present: ['a', 'a', 'unrelated']
});
// mode:'unique', total:2, completed:1, ratio:0.5
// missing:[{id:'b',quantity:1}], unrelated:[{id:'unrelated',quantity:1}]
// duplicates:{targets:['b'],present:['a']}

const quantities = collectionCompletion({
  mode: 'quantity',
  targets: [{id:'a',quantity:1},{id:'b',quantity:1}],
  present: [{id:'a',quantity:100},{id:'extra',quantity:2}]
});
// total:2, completed:1, ratio:0.5; missing b:1, surplus a:99, unrelated extra:2
```

| Input | Contract |
|---|---|
| `mode` | Optional `unique` (default) or `quantity`; unknown modes throw. |
| `targets` / `present` | Arrays, default empty if omitted; at most 10,000 entries each. |
| Unique mode entries | Nonblank source-ID strings, up to 200 characters. Exact identity: no coercion, case folding, trimming, label matching or fuzzy search. Duplicate IDs count once. IDs such as `__proto__` remain ordinary strings because indexing uses Map. |
| Quantity mode entries | Plain `{id,quantity}` records with no extra fields. IDs follow the same rule. Quantities must be explicitly supplied nonnegative safe integers; no inferred one, numeric strings, fractional unit conversions, negative amounts or nonfinite numbers. Duplicate quantities sum per exact ID. |

Zero quantities do not contribute to membership or requirements. If all target quantities are zero, the result has no target and no percentage; any positive present entries remain unrelated. Empty/invalid IDs, wrong entry shapes, unsupported modes and unsafe arithmetic throw. Per-ID aggregation and the total target count must remain safe integers. Arrays and records are copied into the result, not retained by reference.

## Result

`{mode,state,total,completed,ratio,matched,missing,unrelated,surplus,duplicates}` is deeply frozen. `state` is `ready` for a positive target total, otherwise `empty`. `total` and `completed` count IDs in unique mode and units in quantity mode. `ratio` is a fractional value for existing percent formatting; it is null for an empty target, zero for a defined but uncovered target, and never exceeds 1.

Each target contributes `min(required quantity, supplied quantity)`. Excess for one target never fills another ID's requirement. Unrelated present items never increase coverage. `matched`, `missing`, `surplus` contain `{id,quantity}` in first target-occurrence order. `unrelated` uses first present-occurrence order. Duplicate diagnostics contain each repeated ID once in order of its first repeat; they identify repeated source IDs, not an invented count of copies. All lists are available even when no percentage is defined.

This is item/count completion, not weights, money, a quote, trade-in valuation, inventory reservation or a mutation. Hosts needing fractional physical quantities must first define a separate unit contract rather than silently round or coerce values here.

## Existing recipe / addon integration

The existing optional `feature.record` accepts one additional optional section:

```json
{
  "completion": {
    "label": "Parts requirements",
    "mode": "quantity",
    "targets": [{"id":"part-a","quantity":4}],
    "present": [{"id":"part-a","quantity":3}]
  }
}
```

`core/record-details.js` validates it through the same pure function and copies the lists. Unknown recipe fields fail; the existing 32 KiB public manifest limit remains. `components/record-details.js` uses the existing native progress control for positive targets and formats the ratio with existing percent formatting. An empty target displays **No target defined** with no progress bar or percentage. Separate keyboard-accessible disclosures show missing, unrelated, surplus and repeated IDs. No targets or source records are edited by this display.

The same existing native installer selector provides fictional card (unique membership), jewelry (quantity requirements) and equipment (empty target) samples in `presets/record-examples.js`. All domain labels/data stay in that configuration. Existing preview, JSON download, installation code, runtime update/disposal, panel placement and dependency-closure packaging are reused unchanged. Invalid updates preserve the current mounted instance. Original addon and Phase 1 receipts/artifacts remain preserved; current local preparation uses `releases/embed-uc08-preview/`.

## Verification and next task

`tests/collection-completion.test.mjs` covers exact identity, default unique behavior, both-mode duplicates, per-target caps, missing/unrelated/surplus, empty/zero targets, strict quantity validation, bounds/overflow, stable ordering, immutability and existing recipe/addon roundtrip. The existing library harness composes native progress/empty states in all three domains. The original addon browser runner is extended for exported completion data, native disclosures, per-ID surplus isolation and stale/invalid update retention, preserving earlier checks. Exact commands/results and affected files are recorded in SPINE.md and STATUS.md. No real store or provider data is used.

UC-06 has since completed its reuse audit and owner-approved [read-only inspection contract](IMAGE-INSPECTION.md), reusing the same record/addon mechanisms. Next narrow work is the UC-09 multi-line matching/ambiguity audit recorded in SPINE.md. Do not create a matcher, persistence layer or commerce connector without its own audit and public behavior contract.
