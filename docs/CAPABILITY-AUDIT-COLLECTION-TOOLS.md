# UC-15–17 reuse audit

Source inspection, 2026-11-27. UC-15 is now implemented under COLLECTION-BUILDER.md after owner approval; UC-16 is now implemented under RECORD-COMPARISON.md after its owner-approved equality/view decisions; UC-17 is now implemented under RELATED-RECORDS.md; actual observed verification remains in SPINE.md. UC-18 housing is implemented separately under PANEL-OWNERSHIP.md. No source/provider writes, copied application code or new registry placeholders.

## UC-15 interactive collection builder

Trigger: add supplied records, adjust quantity/order by native controls or drag/drop, inspect totals and optional constraints. Host owns source records and durable writes.

| Existing source | Actual behavior | Reuse decision |
|---|---|---|
| `components/item-collection.js` | Exact row IDs, explicit fields, native actions, card/table/search/sort/paging, host `onDragStart`/`onDragEnd`, scoped previews/disposal | Reuse supplied catalog selection/actions. It is not an ordered quantity draft model; table sort must not silently become saved source order |
| `core/collections.js:History` | Copied bounded commit/undo/redo snapshots | Reuse local history if the builder contract calls for undo; do not introduce another history store |
| `core/collection-completion.js` | Exact known-ID quantity aggregation, target deficits/surplus | Reuse target coverage, not an ordered editable collection or arbitrary price total engine |
| `core/list-matching.js` | Exact-ID/configured-field pasted requests, ambiguity/unmatched diagnostics, confirmed quantities | Optional import preview can feed already-confirmed identities only; unresolved suggestions must not enter a builder silently |
| `merchant/shows-view.js` and `legacy/src/show-preparations.mjs` callers | Application-specific session preparation/reordering and inventory handoff | Useful evidence of drag/drop needs; preserve application ownership. Do not import/copy Merchant preparation or stock/session rules into the kit |
| `merchant/item-handoff.js` | Account/workspace-scoped opaque drag ticket with explicit connect/clear | Not a generic public catalog transport or authorization claim. Reuse the boundary principle; no private serialized item records in public drag payloads |
| Native inputs/buttons and existing panel housing | Quantities/actions, keyboard alternatives, resize/dock lifecycle | Compose these; no new editor/runtime/panel needed |

Proven gap: a source-ID ordered quantity draft and explicit optional constraint evaluation, plus native builder composition. Before API implementation decide duplicate-line versus combined-ID identity, permitted quantities, total measures/units, hard versus advisory constraints, and Apply/snapshot semantics. Existing behavior must not be relabeled as a finished builder. Demonstrations: supplied deck configuration and an unrelated equipment/craft list, using one implementation.

## UC-16 generic mapped record comparison

`core/reference-comparison.js` compares two compatible numeric quantities and returns signed difference/ratio; it has no record-field mapping or equality model. `core/record-details.js` validates explicit typed public projections; `components/record-details.js` renders attributes/reference/chart/list/evidence from existing display primitives. `core/descriptor.js` supplies explicit field schema and defensive data descriptors, but chart-role validation and automatic type inference are not a mapped comparison contract. `display/values.js`, `display/collections.js` and `components/image-inspector.js` already provide values, table/list and source-bound single/side-by-side image inspection.

Reuse those renderers and the inspector. The proven gap is mapped-field comparison/difference classification and a differences-only selection state, not another image viewer or record renderer. Decide missing/null versus empty, text/case/numeric/date equality, incompatible units/types and image mapping before exposing that API. No inferred equivalence, conversions, fuzzy identity or source changes. At least two independent-domain examples must share the same configuration contract.

## UC-17 supplied related records

`itemCollection` already accepts supplied source IDs, projected rows, native actions and host activation/preview callbacks. `core/collection-query.js` filters explicitly supplied fields; it does not discover recommendations. `core/geometry.js:flowLayout` validates weighted acyclic chart flow and lays out chart nodes; it is not a general relationship or recommendation source. `core/note-structure.js` validates Notebook version-bound regions/links/sheets; it is tied to note ownership and must remain so. `merchant/item-context.js` has account/workspace selection and stale-scope guards for application tools, not a portable related-record store.

Prefer a supplied relationship projection feeding the existing collection/record views, with explicit source IDs and supplied order/reasons. No evidence yet requires a new display atom or recommendation engine. Decide unknown/self/duplicate relationship handling, ranking/order preservation, empty/partial results and host activation/selection contract before implementing. Optional relationship cycles are a different domain question from forbidden panel-ownership cycles; do not reuse a chart DAG constraint to invent business rules. Provider lookup, private discovery, relevance scoring, tracking, stock/cart writes and durable storage are outside this capability.

## Next task

UC-15, UC-16 and UC-17 have local implementations; see their owning contracts and SPINE.md for actual verification. UC-17 and prioritized UC-19 public sharing have completed local checks; see PUBLIC-SHARING.md. UC-20 remains an independent provider workstream; delivery/Square acceptance remains parallel. Nothing published.
