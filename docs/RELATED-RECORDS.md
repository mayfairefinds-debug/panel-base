# Supplied related records — UC-17

Inherits [PANELBASE.md](../PANELBASE.md) and [RECORD-DETAILS.md](RECORD-DETAILS.md). The specialized behavior below applies to this capability, not to every host or composition.

Recovered from the interrupted local implementation and its existing fixtures, 2026-11-27. Select an exact supplied source ID, inspect its directed one-hop relationships, then explicitly Open a supplied target. This is a public projection, not recommendation discovery. See SPINE.md for observed checks.

## Reuse and ownership

The prior audit in CAPABILITY-AUDIT-COLLECTION-TOOLS.md identified existing itemCollection source IDs/actions, native selects/buttons, list/keyValue displays and record/addon housing. Those systems are reused. core/related-records.js adds bounded relationship validation/projection; components/related-records.js composes the existing controls and owns transient selection/activation. Terminology and fictional card, jewelry and equipment examples stay in presets/related-record-examples.js. Only extension related-records is added; baseline 194 entries remain intact.

## Public data contract

`relatedRecords({label?,records,relationships?,sourceId?})` copies and deeply freezes the configuration. Records are unique exact `{id,label,summary?}` public projections, never arbitrary source objects. Relationships are `{sourceId,targetId,reason?,rank?}`. IDs/labels are nonblank strings up to 200 characters and remain opaque and unnormalized; summaries/reasons allow empty text or null, up to 2,000 characters. Rank is a supplied finite number or null; it is not a calculated score or sort instruction. At most 1,000 records and 2,000 relationships; unknown fields, duplicate record IDs and malformed values reject.

`projectRelated(config,sourceId=config.sourceId)` returns a frozen source, rows, state, counts and diagnostics. Omitted/null source means unselected; no first-record selection is inferred. Unknown selected source IDs reject. Relationships are directed, business cycles are permitted and no transitive traversal occurs. Targets retain first appearance order; repeated directed pairs produce one target row retaining every reason/rank and original zero-based entry index. Duplicate diagnostics identify the first entry. No rank-based reorder, name matching or inferred relevance.

Unknown endpoints and self-links remain in separate diagnostics and never become clickable targets. Diagnostics cover the whole supplied relationship list, including entries unrelated to the selected source; each entry identifies its source. Partial state is scoped to excluded unknown/self entries originating at the selected source. Empty means no valid targets and no excluded entries for that source. Counts expose target/retained relationship counts, selected-source duplicate count, and global unknown/self counts. Originals stay unchanged.

## Interaction and lifecycle

`createRelatedRecords(config,{onOpen?})` returns a native section with `.selectSource(idOrNull)`, independent copied `.snapshot()` and idempotent `.dispose()`. Existing itemCollection search/sort is transient view state; source order above is the initial projection. Reset restores configured source and clears selection/query/order. Existing table/card adaptation and row actions provide narrow-screen access; no new atom or housing.

Open selects only a currently projected target. With no adapter it sets session selection and emits bubbling `related-record-open` with a copied `{sourceId,targetId,target,relationships}` detail. It does not navigate, fetch or save. An optional host `onOpen(context,{signal,isCurrent})` replaces event dispatch; pending and failure feedback remain visible. Success selects the target; failure clears selection and stays retryable. Source changes, Reset, a newer Open and disposal abort prior activation and fence late feedback. Hosts must use the supplied signal/current guard for their own asynchronous updates; this cannot undo a dispatched external action.

Host source replacement uses the existing record/addon validation-before-update path. The component does not mutate a catalog or own persistence. Optional `record.related` follows the same manifest, preview, configured JSON/code export, runtime and dependency-closure package; transient selections do not silently enter exports. Panels retain the same mounted view across dock/close/minimize/restore. Removal/update disposes listeners, previews and pending activation.

## Verification

tests/related-records.test.mjs covers identity/order, duplicate evidence, unknown/self/cyclic relationships, bounds, frozen copies and record/addon roundtrip. Existing library-checks.html covers independent instances, event/adapter behavior, errors and stale cancellation; scripts/embed-browser-check.mjs exercises native keyboard/touch, configured export/recreation, update rejection, housing identity and disposal at desktop/phone widths using an extracted package. No provider, account, durable data, stock/cart write, network discovery or publication.
