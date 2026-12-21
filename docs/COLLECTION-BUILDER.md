# Ordered collection builder — UC-15

Inherits [PANELBASE.md](../PANELBASE.md) and [COLLECTIONS.md](COLLECTIONS.md). The specialized behavior below applies to this capability, not to every host or composition.

Owner-approved contract, 2026-11-27. Extends the existing kit and record/addon composition; no publication or provider/source mutation. Current observed receipts are in SPINE.md.

## Trigger, result and invariants

Build an ordered collection from explicitly supplied records using Add/Remove, quantities, order buttons or drag/drop. Each exact source ID occupies one row; repeated Add increases quantity without changing its first position. New IDs append. Quantities are positive safe whole numbers; zero is not removal. Edits remain local drafts until explicit Apply. Existing History supports Undo/Redo. Counts always show; optional mapped numeric totals remain separate by exact unit/currency. Unknown values stay unknown. Constraints are advisory by default, optionally blocking Apply without discarding edits. The owner explicitly approved these defaults and the host-owned saving/stale-revision boundary.

## Affected systems and reuse

| Layer / existing source | Reuse / smallest owning change |
|---|---|
| `components/item-collection.js` | Supplied source-ID catalog, explicit label fields, native Add actions and host drag callbacks. Catalog search/sort remains independent of draft order; do not rewrite collection internals |
| `atoms/inputs.js`, `atoms/ui.js`, `atoms/layout.js` | Native quantity input, buttons, labels, status and responsive layout. Native order buttons provide keyboard/touch alternatives to drag/drop; no new atom |
| `core/collections.js:History` | Existing copied commit/undo/redo snapshots for in-memory draft edits; no second history implementation |
| `core/collection-completion.js`, `core/list-matching.js` | Already-known exact-ID quantities/target coverage and confirmed pasted identities if later configured. Never accept ambiguous suggestions as builder identities; no new parser or matching engine |
| `components/profile-editor.js` | Inspected existing explicit Apply, pending lock, revision fence, abort/disposal and host-adapter conventions. Reuse the conventions; do not copy the profile implementation or alter its API |
| Existing panel/workspace/UC-18 housing | Keep draft controls mounted across movement, resize, dock, owner suspension and restoration; no new panel component |
| Existing record/addon composition | Optional public builder configuration through existing record validation/renderer, library examples and addon preview/JSON/API/package closure; no new editor/runtime/export system |
| Domain presets | All deck, craft/equipment terminology, constraints and fictional values stay in configuration and demonstrations |

Implemented gap: a pure validated ordered quantity draft/constraint evaluator and its native builder composition. Only extension `collection-builder` is registered; no separate registrations for its core model or controls. Existing 194 entries remain unchanged. No application-specific Shows/session/inventory rules or private handoff tickets may be imported into core/components.

## Public configuration and pure API

```js
const config = {
  label:'Parts draft', sourceRevision:'source-version-1',
  measures:[{key:'cost',label:'Supplied price'}, {key:'mass',label:'Mass'}],
  items:[
    {id:'source-1',label:'Example part',values:{
      cost:{value:2.5,currency:'USD'},mass:{value:20,unit:'g'}
    }},
    {id:'source-2',label:'Other part',values:{
      cost:{value:null,currency:'USD'},mass:{value:10,unit:'g'}
    }}
  ],
  entries:[{id:'source-1',quantity:2}],
  constraints:[
    {id:'size',label:'Example size limit',metric:'units',max:10,mode:'block'},
    {id:'budget',label:'Suggested budget',metric:'measure',key:'cost',
      currency:'USD',max:30}
  ]
};
```

`core/collection-builder.js:collectionBuilder(config)` copies/validates/freezes this projection. `evaluateCollection(config, entries=config.entries)` returns frozen `entries`, `unique`, `units`, `totals`, `constraints`, `canApply`. `editCollection(config,entries,action)` returns an immutable next ordered draft for `{type:'add',id,quantity?:1}`, `{type:'quantity',id,quantity}`, `{type:'remove',id}` or `{type:'move',id,beforeId}`; `beforeId:null`/omitted appends. Only exact supplied IDs are eligible; unknown/stale targets reject. Repeated initial entries combine at first appearance using existing `collectionCompletion`, not a new matcher. No label/fuzzy/provider substitution.

Limits: 1,000 catalog items, 200 entries, 12 mapped measures, 40 constraints; identities/labels/source revisions up to 200 characters, measure keys 64, units 80. Duplicate catalog IDs or measure keys and unknown/private properties reject. Quantities and aggregate unit count require positive safe integers; overflow rejects atomically. IDs/units preserve exact spelling and case; currencies require explicit uppercase three-letter codes. Measures accept finite numbers or explicit null. Omitted mapped values become unknown. Raw item properties are never searched or exposed automatically.

Each supplied measure is a per-item value multiplied by quantity. Buckets group by mapped key and exact unit/currency pair; no conversion or incompatible sum. Unknowns produce `value:null`, independent `knownValue` subtotal and `missingIds`; overflow produces an unknown value, not infinity. Empty selected collections have zero unit/unique counts and empty-sum measure value zero. No arbitrary currency/unit is invented for that empty total. Existing `formatValue` formats display only; snapshots retain numeric precision. These are supplied calculations, not quotes, stock, financial transactions or inferred prices.

Constraints have unique `id`, `label`, `metric`, optional `min`/`max` (at least one), and `mode:'advisory'|'block'` (default advisory). Metrics: `units`, `unique`, `per-item` (every selected row), `item` (explicit `itemId`, absent means quantity zero), or `measure` (explicit mapped `key` and dimensions). Count bounds are nonnegative safe integers; numeric measure bounds are finite. Results are `pass`, `fail` or `unknown`. Measure constraints consider only their explicit dimensions; an unknown value with unspecified dimensions cannot establish compliance. A blocking failure/unknown disables Apply; no constraint discards or clamps a draft. Host services must independently validate authoritative writes.

## Native composition, Apply and lifecycle

`components/collection-builder.js:createCollectionBuilder(config,{onApply}={})` returns a native section. Existing `itemCollection` provides the supplied catalog/search/actions; catalog sorting never changes draft order. Existing quantity inputs, labels/buttons, list/keyValue displays and `History` supply draft editing, order, counts, totals and Undo/Redo. Controls/rows retain mounted identity through edits; moving a row restores focus on its retained control. An invalid quantity stays visible and blocks Apply without replacing the valid model. Correct it, use explicit history/reset, or Remove that invalid row. No new atom or general editor is introduced.

Drag/drop uses a per-gesture opaque ticket scoped to this instance and current edit epoch; it serializes no records or authorization claim. Catalog drops Add/append (or increment an existing ID). Draft-row drops reorder before the target; dropping on empty draft space appends. Cross-instance, stale, unrelated or ended tickets cannot mutate the draft. Native Up/Down/Add/Remove controls provide keyboard and touch alternatives. Catalog action popovers reuse the existing collection implementation and scope Escape to this builder; they close after Add.

`.snapshot()` returns independent copies of draft evaluation and applied entries plus `dirty`, `stale`, `pending`, `inputValid`, local `revision` and expected `sourceRevision`. Draft report `canApply` describes constraints; actual Apply also requires valid input, a current revision and no pending request. `.update(nextConfig)` validates before mutation, advances local revision and aborts pending Apply work. Clean drafts load the latest source; dirty/pending/invalid drafts remain intact and become stale. **Reset draft** explicitly adopts the latest source/applied state and resets its History/catalog search. Never use a retaining update to change authorization scope; the host owns scope cleanup/disposal.

Apply produces a copied evaluation snapshot. Without an adapter, it confirms an in-memory session snapshot and emits `collection-apply`; it does not claim durable saving. With `onApply(snapshot,{revision,sourceRevision,signal})`, the host must return/resolve **true** to acknowledge acceptance, or reject/throw; any other result keeps the draft and previous applied snapshot. The host owns saving, source authorization and authoritative stale-version checks. Controls lock while pending. Source updates/disposal abort the request signal; late results cannot overwrite a changed source or update a disposed component. Successful Apply unlocks controls and clears pending state before emitting a copied event detail `{snapshot,revision,sourceRevision}`. The acceptance event can immediately trigger an authoritative host `.update()` without creating a false stale conflict. Undo/Redo can still produce a new draft after Apply; saving it requires another Apply.

`.dispose()` is idempotent: abort host work/listeners, dispose the reused catalog/previews, clear owned DOM, History and source references. Snapshots/updates reject after disposal. No storage, network, credentials, hardware, cart or backend is part of this component.

## Existing record, addon and examples

Optional `record.builder` uses this same configuration. Existing record validation/renderer owns creation/disposal; library selectors, addon loader/runtime/preview/update/JSON/code export and dependency-closure packaging are reused. Configured initial inputs are exported; transient drafts/applied session state do not silently rewrite the public manifest. A host may explicitly use `collection-apply`/`.snapshot()` with its saving adapter or supply a revised manifest. The existing single-feature form still authors sample/record configuration, not a new collection editor. The addon retains its 32 KiB manifest/8-feature bounds; invalid configuration updates retain the mounted draft.

`presets/collection-builder-examples.js` holds fictional deck, jewelry shopping-list and equipment configurations. Unit/copy limits are example configuration, not universal deck rules. Shopping budgets are advisory. Equipment demonstrates separate USD/EUR totals; jewelry demonstrates unknown values. No application/Show/session/inventory code is copied into the kit. Existing UC-18 panel/flyout housing can contain this same builder and retain controls/drafts through docking, minimize/restore and owner lifecycle. Native testing also found/fixed an invisible owned-host pointer interception in existing panel styles; closed child flyouts now leave owner controls clickable while their tabs remain active.

## Verification

UC-14 adds optional `createCollectionActionPreview` from this same component owner. It consumes existing snapshots and constraints without changing the builder's boolean `onApply`, applied entries, History or `collection-apply` event. Reviews and per-item host outcomes are separate session state, with explicit fresh failed-only retry and no repetition of successful/uncertain effects. [Action/configuration/identity bindings and lifecycle](MULTI-ITEM-ACTIONS.md). No new collection engine, action registry or host executor.

UC-11 adds optional [session collection management](SESSION-COLLECTIONS.md) around this same builder. `items[].available:false` represents supplied-but-unavailable identities; evaluation exposes `unavailableIds`, unknown totals and blocks Apply until selected references are removed or restored. `refreshCollectionSource`, component `.refreshSource()`, `.configuration()`, `.closePreview()` and `collection-state` extend this existing contract; original `.update()` and Apply acknowledgment contracts remain. Session management reuses each mounted builder and its History; no second draft engine or durable persistence.

`tests/collection-builder.test.mjs` covers pure operations/order, frozen source/snapshots, counts and capacity, prototype-safe explicit projection, numeric bounds/overflow/unknown dimensions, advisory/blocking constraints, existing History and three-domain record/addon roundtrip. `library-checks.html` adds actual DOM draft/history/invalid input/Remove/Apply, scoped drag, host rejection, revision/abort fencing, invalid update and pending disposal. Existing extracted-addon Chrome checks use native pointer catalog drag and draft reorder, native quantity entry, Undo/Redo/order/Apply, phone touch ordering, constraints, unknown/separate totals, panel continuity and invalid-update/disposal. All original checks remain. `EMBED_BUILDER_ONLY=1 npm run verify:embed` is a focused development selection of that same runner; full verification remains required. Exact results, artifacts and environment limits are recorded in SPINE.md.
