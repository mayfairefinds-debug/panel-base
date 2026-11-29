# Session collection management — UC-11

Inherits [PANELBASE.md](../PANELBASE.md) and [COLLECTION-BUILDER.md](COLLECTION-BUILDER.md). This is an extension of `extension-collection-builder`, composed independently of panel placement. It introduces no collection calculation engine, registry, storage provider or application-specific rules.

## Trigger and ownership

An explicit Create, Select, Rename, Duplicate or Remove manages session collections with opaque stable identities independent of names. Each collection retains its own mounted builder, including its draft, invalid controls, catalog state and Undo/Redo. Selection hides other builders without disposing or rebuilding them. Names and configuration are copied, never inferred from source IDs. Removing a collection disposes only that builder; underlying source records remain unchanged. Discarding a dirty or invalid draft requires explicit confirmation; pending host work is aborted on disposal.

The existing builder owns quantities, order, constraints, history, snapshots, Apply and source-version cancellation. The manager routes Apply with the exact collection ID to the supplied host adapter; rejection preserves the draft. Without an adapter, Apply remains an explicitly labelled session snapshot. Hosts own authorization scope changes and must dispose the manager rather than retain drafts across scopes.

Durable persistence is deferred until host, ownership scope, versions and conflicts are defined. Workspace geometry storage is not used. Configured panels, arrangement and user composition are not changed. Public addon exports remain initial configuration, not transient private session collections.

## Public composition API

Import `createCollectionManager` from `components/collection-manager.js`. Call `createCollectionManager(template, {collections: [{id, name, config}], selectedId, onApply})`; `template` and each `config` use the existing builder schema. Omit collections to start empty. Up to 50 collections, with nonblank names and opaque IDs up to 200 characters; duplicate names are valid, duplicate IDs reject. Configuration is validated and copied before mounting. Generated IDs use native `crypto.randomUUID()`.

The independently mountable section exposes `.create(name, config?)`, `.select(id)`, `.rename(id, name)`, `.duplicate(id, name?)`, `.removeCollection(id)`, `.refreshSource(id, {items, sourceRevision})`, copied `.snapshot()` and idempotent `.dispose()`. Unknown IDs reject; names never resolve identity. Create uses an empty copy of the template unless an explicit config is supplied, and selects the result. Duplicate selects its new identity and starts from the current valid draft/configuration with fresh History and its own applied baseline. Duplicate is disabled/rejected during invalid input or pending Apply. It does not copy invalid text or another builder's History.

Remove immediately disposes a clean collection; dirty, invalid or pending collections open the existing native modal with **Keep collection** and **Discard collection**. Escape cancels. Confirmation captures the exact collection ID, never a name/current-selection lookup. On removing the selected collection, selection moves to the first remaining collection or the empty state. The modal remains within owned DOM. Switching closes inactive catalog previews without unmounting content.

After the removal dialog closes, focus returns to the enabled Remove control when collections remain, including cancellation. Confirming removal of the last collection focuses the enabled Create control. A clean last removal initiated from the focused Remove control uses the same Create fallback. Background programmatic removal does not steal unrelated focus. These use the existing native controls and focus calls; no separate focus controller is introduced.

`onApply(snapshot, {collectionId, revision, sourceRevision, signal})` forwards the builder's copied evaluation with exact collection identity. Only `true` acknowledges acceptance. Switching does not reroute an in-flight request. Failure preserves that collection's draft; removal/disposal aborts pending work and fences late results. Snapshots return `{selectedId, collections:[{id,name,config,state}]}`. `config` is the builder configuration, `state` its existing draft/applied snapshot. This is inspection, not a durable serialization format or history export.

## Same-scope source refresh

`core/collection-builder.js:refreshCollectionSource(config, {items, sourceRevision})` validates the complete incoming catalog and retains previously supplied IDs absent from it as `available:false` with unknown numeric values. Retaining historical IDs allows existing History to undo/redo exact references without substitution. Existing 1,000-item bounds include retained IDs; exceeding bounds rejects atomically. Restoration requires the exact ID in a later explicit source update. Measures, constraints and selected quantities remain caller configuration.

The builder's `.refreshSource(...)` preserves the existing applied snapshot, History, controls and invalid quantity text, aborts pending Apply and advances the source revision. It displays unavailable records explicitly and blocks Apply while any selected record is unavailable. Such records can still be removed or reordered; Add cannot introduce/increment unavailable IDs. Totals remain unknown, never a stale known price or zero.

Source refresh requires explicit **Review source changes** before another Apply; review retains the draft/history and acknowledges only the displayed current revision. It cannot bypass unavailable records, invalid quantities or blocking constraints. Existing `.update(config)` retains its original replace/reset/stale semantics. Never use either API to cross authorization scopes.

The builder also exposes copied `.configuration()` and `.closePreview()`, and emits bubbling `collection-state` notifications after summary changes. The manager uses them to reflect pending/invalid duplication availability, including failed asynchronous Apply. Notifications carry no record payload and are not acceptance; `collection-apply` remains the acceptance event.

## Examples and checks

The existing `collection-builder` extension demo composes this manager with existing jewelry, equipment and card configurations. Existing ID/name and all 194 baseline identities remain unchanged. No separate manager registration, application root or required panel arrangement. The single-record/addon builder retains its existing configuration/export contract.

Pure refresh/unavailability tests extend `tests/collection-builder.test.mjs`. DOM tests in `dist/library-checks.js` cover independent drafts/history/invalid inputs, copied configuration, duplication, confirmation/cancel, host rejection, source refresh and disposal. The existing `scripts/merchant-browser-check.mjs` invokes `session-collection-scenarios.mjs` on the library fixture for native desktop keyboard/pointer and phone touch operations. Extracted distribution and addon checks retain prior regression paths. Exact results and remaining review gates belong in SPINE/STATUS.

Focus regressions assert confirmed last removal → Create, cancellation → Remove, removal with remaining collections → Remove, and clean last removal → Create. Capacity regressions admit collection 50 and atomically reject collection 51 through both Create and Duplicate, retaining selection, state and mounted builders; 51 supplied initial collections also reject. Native desktop/phone scenarios exercise the same focus paths (including Escape) and the Create/Duplicate boundary through the existing UI.

## Reuse evidence

Discovery: `node scripts/capabilities.mjs search "collection builder" --limit 5`, followed by `inspect` and `refs` for `extension-collection-builder`. Inspected `core/collection-builder.js`, `core/collections.js:History`, `components/collection-builder.js`, the record renderer, existing library scenarios and `platform/storage.js`. Builder snapshots contain evaluated draft/applied entries, flags and source revision; they do not contain replayable history or invalid text. Retaining each builder is therefore necessary to preserve those states. The geometry repository has a fixed workspace key and is not collection persistence.

Existing core rejects unknown referenced IDs. Explicit source unavailability requires a small extension in that owner, consumed by the same builder. Session identity/name/selection belongs to a component composition; no second quantity/history model is introduced. Library examples use existing jewelry/equipment configurations through the same manager. Revision-bound review evidence and observed checks are recorded with the implementation receipt; a passing local check does not independently approve architecture.
