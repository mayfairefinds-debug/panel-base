# Multi-item action preview — UC-14 v1

Inherits [PANELBASE.md](../PANELBASE.md), [COLLECTION-BUILDER.md](COLLECTION-BUILDER.md), [SESSION-COLLECTIONS.md](SESSION-COLLECTIONS.md) and [CONNECTORS.md](CONNECTORS.md). **Owner-approved v1, implemented locally for independent candidate review, 2026-11-28.** Composition audit based on accepted revision `14484e5705a40652366780eb0ff6697431582552`. Observed results/candidate identity belong in SPINE/STATUS. This contract grants no provider-write authority.

## Trigger, result and invariants

The user chooses an existing collection draft and an explicitly supplied action, requests **Review action**, examines read-only per-item effects, then explicitly confirms that exact review. Execution is host-owned. Results report each selected identity separately, including partial success and uncertain dispatch. Retry requires fresh review, current validation and a new confirmation; successful operations are never silently repeated.

Existing builders remain the only owners of entries, quantities, order, constraints, invalid input, Undo/Redo and applied snapshots. The session manager remains the owner of collection identity/name/selection. This feature neither edits source records nor replaces a draft with a filtered, successful or failed subset. Names are display text, never identities. Housing remains independently chosen, with mounted content and user arrangement preserved.

This is a new requirement, not a defect in the existing boolean Apply contract. The builder's `onApply` still acknowledges a collection snapshot with exactly `true`; it must not be changed to interpret an action-result object as acceptance. **Apply collection** and **Confirm action** have distinct labels and meanings. The host may require a previously applied snapshot, but that is explicit host configuration, not a universal prerequisite.

## Composition audit and classification

| Existing owner | Observed reuse and limitation |
|---|---|
| `core/collection-builder.js:collectionBuilder/evaluateCollection`, `components/collection-builder.js` | Exact supplied identities/quantities, copied reports, constraints, unavailable references, snapshots, source revision, explicit Apply and abort/revision fences. Reuse these results; do not recalculate a second collection. Existing Apply has whole-snapshot acknowledgment, not per-item outcomes. |
| `components/collection-manager.js` | Stable collection IDs, independently mounted builders, copied configurations, per-collection pending requests and identity-bound callbacks. Its snapshot exposes each existing builder's state. Switching must not reroute review/results. |
| `core/conditional-calculation.js` | Independently callable exact arithmetic, eligibility and typed valid/unknown/invalid/ineligible results. Use only when the configured preview needs calculations. No new expression evaluator; numerical policies remain in supplied configurations. |
| Existing atoms/layout/value displays and panel housing | Native Review/Confirm/Cancel/Retry controls, accessible lists/reasons/status, optional existing modal and ordinary independent placement. No new atom or mandatory panel arrangement. |
| `core/connectors.js`, `server/connectors.mjs:ConnectorService.invoke` | Existing operation definitions, copied validation, trusted authorization before dispatch and output, deadlines/cancellation with no automatic retry. Host adapter may invoke this boundary; browser configuration cannot confer a grant. It does not provide a reviewed-batch identity or authoritative per-item delivery ledger. |
| `server/merchant/marketplace-manager.mjs` | Application-owned current product/connection/rules checks and exact expected-plan comparison are relevant conventions. Its multi-provider path deliberately refuses fan-out requiring durable work. Inspect, do not import/copy its publisher, registry or business rules. |
| `platform/shopify-storefront.js`, Mayfaire cart | Existing exact returned-line checks and current availability/price review; checkout supports distinct quantity-one variants and rejects partial carts/warnings. Those application/provider policies do not imply general quantities, transactional execution or retry safety. |

Discovery saved in `.local/uc14-contract/`: search `multi-item action preview` has no match; `collection builder` resolves `extension-collection-builder`; connector search resolves `extension-service-connectors`. Inspect/refs also cover `extension-conditional-calculation`. A no-match does not prove a reusable gap by itself.

**Classification:** compose the existing owners above, with a small additive composition-layer extension for review binding and bounded session outcomes. The optional action-preview export lives alongside the existing builder composition, under the same `extension-collection-builder` discovery identity. No pure collection/calculation engine, new action registry, provider executor, scheduler, queue or durable ledger. No current reusable primitive supplies this complete review/outcome/retry contract; the additive public export requires independent review of its actual candidate and revision-bound reuse evidence. Existing capability identities are retained; no parallel registry or new capability ID is introduced.

## Public boundary

The optional export `createCollectionActionPreview(action, adapters)` from `components/collection-builder.js`. It returns independently mountable native content with `.review()`, `.confirm(previewId)`, `.retry(ids)`, `.cancel()`, `.reconcile()` (only with host support), `.snapshot()` and idempotent `.dispose()`. Programmatic confirmation obeys exactly the same checks as the native control. No panel, manager, connector, network or persistence is required. `.refresh()` observes the current selection and invalidates a changed review; `.updateAction(nextAction)` validates/copies a replacement action and invalidates the review without erasing prior success/unknown fences. Both retain mounted controls. A changed action after execution cannot reuse the prior action lineage for retry; an intentional new action workflow belongs to the host.

Action configuration is copied, frozen, data-only and has exactly these fields:

```js
{
  version: 1,
  id: 'allocate-parts',             // exact host action identity
  revision: 'policy-1',              // action/configuration revision
  label: 'Allocate selected parts',
  confirmLabel: 'Confirm allocation',
  operation: { connectionId: 'fixture', operation: 'allocate_parts' }, // or null
  parameters: {},                   // explicit bounded plain JSON, no credentials
  timeoutMs: 15000
}
```

All fields are required, including explicit `operation:null` for a local host action. A connector reference names an existing host-enabled operation; it does not register, discover or enable one. Parameters belong to that operation's input contract; the host rejects unknown fields/values and binds their complete semantics into its plan. No source path, callback, code string, URL resolver or expression is executed from configuration. Calculation configurations, if needed, are supplied to the existing evaluator by the host preview adapter, not a second expression field here.

`adapters` is trusted injected code, separate from serializable configuration:

```js
{
  getSelection(),                       // synchronous copied projection below
  prepare(request, { signal }),          // read-only; fresh source/authorization validation
  onApply(confirmation, { signal }),     // host validates again, then owns dispatch/results
  reconcile(attempt, { signal })         // optional read-only host outcome lookup
}
```

`getSelection()` projects `{scopeId, collectionId, revision, sourceRevision, entries, inputValid, canApply}` directly from an existing builder/manager snapshot. `entries` is its evaluated `{id,quantity}` array, in builder order; `canApply` is its existing constraint/unavailability result. `collectionId` is the exact stable manager identity, or `null` for a standalone builder. `scopeId` is an opaque host lifecycle key, not authentication. `revision` is the builder's nonnegative safe integer revision; `sourceRevision` is its string or `null`. No collection copying into another mutable draft model. The host must call `.refresh()` on every relevant selection/source/input change (for example from existing `collection-state` notifications), and dispose immediately on authorization-scope teardown. This ensures even an observed change reverted before confirmation cannot revive a preview. `.confirm()` and `.snapshot()` also synchronously reread the complete selection, so unannounced current differences cannot dispatch. The component does not poll, infer authorization changes or read unrelated sources. Without a builder, a host can supply the same validated immutable projection; it must reuse the existing collection validator/evaluator.

`prepare` receives exactly `{action, selection, entryIds, retryOf}`. `selection` always retains the complete builder projection for change detection. On initial review, `entryIds` is every selected ID in builder order and `retryOf:null`; on retry it is only the eligible retry subset in that same order, with `retryOf` naming the previous attempt. The subset is a read-only request projection, never a second editable collection. On retry, all requested subset rows must be ready and the complete builder selection must still be valid/applicable; original successes need not be reexecuted or appear in that retry preview. It returns:

```js
{
  previewId: 'host-opaque-review-id',
  sourceRevision: 'current-source-7',
  mode: 'independent',                 // 'independent' or 'atomic'; actual host guarantee
  rows: [
    { id:'part-1', quantity:2, sourceVersion:'record-4', state:'ready',
      reasons:[], fields:[
        {label:'Requested units', type:'decimal', value:'2', unit:null, currency:null}
      ] }
  ]
}
```

The composition retains the request binding; callbacks cannot change it in their response. `rows` must contain exactly one row per `entryIds` ID, using its quantity from `selection.entries`, in the same order, without omissions, extras, aggregation or substitution. `sourceVersion` is a nonempty opaque string or `null`; a ready row requires a version. The preview's `sourceRevision` is required/nonempty even when the builder's revision is `null`. The host must be able to validate that complete source snapshot again. Each field has exactly `{label,type,value,unit,currency}`: `type` is `text`, `decimal` or `boolean`; values are respectively string, canonical plain decimal string or boolean, with explicit `null` for unavailable data. Only decimal fields may have unit/currency; both remain explicit string-or-null, currency uppercase three letters. Fields are display-only; formatted text is never parsed back as execution input. Calculation output strings remain authoritative; builder floating totals are not silently converted into exact authoritative quotes.

Validation bounds: existing builder limit of 200 unique entries, positive safe integer quantities and safe aggregate units; existing source IDs up to 200 characters; action ID, revisions, scope/collection/preview/attempt IDs up to 200 characters; labels up to 200; at most 12 fields and 8 reasons per row, reason text up to 500; unit up to 80, currency three letters; text/decimal display value up to 500 characters. Each reason is exactly `{code,message}` with nonempty code up to 64 and nonempty message up to 500. Decimal syntax is `-?(0|[1-9][0-9]*)(\.[0-9]+)?`, with no exponent, `-0` or all-zero negative fraction. Display decimal width is not a new arithmetic bound; calculation values still obey UC-05 bounds. Execution/request data must obey its owning operation's tighter schema.

Each action, selection, preview, confirmation or result envelope is at most 32 KiB UTF-8, 8,192 data nodes and depth 64; tighter host limits win. No truncation to fit limits. Dense own-index arrays only; plain own data properties only; accessors, symbols, custom properties, nonfinite/executable/exotic values, cycles and unknown schema fields reject. Timeout is a safe integer 1–120,000 ms, default illustrated explicitly above; it bounds waiting, not effect lifetime. Do not silently borrow a copier whose array/field semantics are weaker. Validate whole envelopes before mutating UI state. Invalid host envelopes produce a visible protocol error; after possible dispatch they cannot establish no effect.

Method results: `.review()` and `.retry(ids)` resolve to copied previews; `.confirm(previewId)` and `.reconcile()` resolve to copied attempt results. Validation/stale/pending/unsupported calls reject with safe errors and retain prior state. Rejection is never proof of no external effect. `.cancel()` synchronously requests cancellation and returns no execution claim. `.snapshot()` returns copied `{phase, actionId, scopeId, collectionId, preview, result}`, with `preview`/`result` null before they exist; `result` is `{attempt,cumulativeRows}`: `attempt` is the latest exact host result envelope (or null when outcome is unresolved), and `cumulativeRows` retains the authoritative/unknown outcome per original lineage item. Unresolved invocation failures retain the exact attempt/preview IDs in the retained preview binding for reconciliation, even without a host result envelope. Phases are `idle`, `preparing`, `reviewed`, `stale`, `executing`, `cancelling`, `settled`. A post-dispatch error/timeout settles unresolved rows as unknown, not idle. `.dispose()` clears session references and makes subsequent methods reject; repeated disposal is a no-op. Result schema plus binding/lineage metadata is retained in the snapshot, not a replayable queue.

## Preview states and confirmation binding

Each row has exactly one state:

| State | Meaning |
|---|---|
| `ready` | Required inputs, source version, configured constraints and current host checks allow this preview. It is not an authorization grant or reservation. Reasons must be empty. |
| `blocked` | A known rule/permission/availability condition prevents the action. At least one safe reason required. |
| `unknown` | Required facts/version/eligibility are unavailable; never substitute zero, false, permission or stock. At least one reason required. |
| `invalid` | Supplied data/calculation is malformed or inconsistent. At least one reason required. |

UC-05 maps eligible valid required calculations to ready, ineligible to blocked, unknown to unknown, invalid to invalid. A valid decimal zero or boolean false remains a valid value, not automatically a block; only explicitly configured eligibility determines that. Missing/unavailable selected records retain their IDs and cannot be ready. Aggregate presentation precedence is invalid, blocked, unknown, ready; all row reasons remain visible.

V1 fail-closed rule: **every requested row must be ready** (all selected rows initially; only the explicit failed-only subset on retry), the selection must be nonempty, `inputValid` and `canApply` must both be true, and no review/execution may be pending. Mixed-state selections remain fully visible but cannot confirm. To exclude records, edit the existing builder and request a new review; do not add a second subset editor or silently skip blocked rows. Partial execution refers to actual execution outcomes, not an implicit choice to omit selected items.

`previewId` binds host-side to the complete action/config revision/parameters, scope, collection ID, builder revision, ordered IDs/quantities, requested and current source revisions, per-record versions, actual operation mode and complete effect/quote plan. The host retains/reconstructs the exact plan; a browser token or client comparison alone is never trusted proof. It must ensure preview identities cannot be replayed across scopes or changed plans. Preview itself has no side effects or reservations.

`confirm(previewId)` rereads `getSelection()` and compares the full retained selection, not merely its revision number. Changed action, collection, scope, source, entries, quantities, invalid input or constraint report invalidates confirmation. A new review supersedes the old one. Confirmation sends exactly `{previewId, attemptId, retryOf, actionId, actionRevision, scopeId, collectionId, revision, sourceRevision, entries}`; `sourceRevision` here is the reviewed current source revision. `attemptId` is a fresh opaque invocation identity, not a guarantee of provider idempotency. `retryOf` is `null` on first execution. The host retrieves the bound plan and, immediately before dispatch, checks current source/versions, authorization, action policy and exact reviewed effects again. It must use provider/host compare-and-swap or transactional checks where required; UI validation cannot close a race. Any changed effect/version/permission requires new review/confirmation, never silent recomputation and dispatch.

## Execution and outcomes

`mode` is asserted by the actual host operation, never chosen as a UI promise. `atomic` requires a real host/provider contract covering the whole selected operation; do not emulate it with sequential calls or compensating writes. `independent` permits per-item effects and partial success. V1 accepts one host batch invocation and renders its outcomes; no universal fan-out, concurrency manager, scheduling, automatic retry or durable worker. Unsupported guarantees must block during prepare.

`onApply` returns exactly `{previewId,attemptId,mode,rows}`. Rows cover the exact confirmed request IDs/quantities once each, in order; confirmation `entries` contains exactly that requested subset, while the retained full selection is separately compared before confirmation. Each row is exactly `{id,quantity,status,retryable,reason,receipt}`. `reason` is one `{code,message}` or `null`; `receipt` is an opaque safe host reference string up to 200 or `null`, never a credential or unfiltered provider payload.

| `status` | Required evidence and retry meaning |
|---|---|
| `succeeded` | Host authoritatively confirms the complete requested effect for this row. `retryable:false`; reason may be null. Never put this ID into a retry request for this attempt lineage. |
| `failed` | Host authoritatively confirms the row had no committed effect. Reason required; `retryable` is an explicit host boolean. A generic exception does not establish this status. |
| `not-dispatched` | Host proves dispatch never began for this row, including validation rejection or pre-dispatch cancellation. Reason required; explicit host retryability. |
| `unknown` | Dispatch/effect cannot be established, including possible dispatch followed by timeout, lost response, invalid output or access revocation. Reason required; `retryable:false`. |

V1 treats each selected row's requested quantity as indivisible. A host that can partially fulfill a single row must either guarantee all-or-none for that row, supply suitable finer-grained source identities before preview, or block as unsupported. It cannot classify partially applied quantity as `failed` and retry the full quantity. This restriction is separate from multi-row `independent` partial success.

An atomic completed result must be all succeeded or all confirmed no-effect; a confirmed mix of success and failure is a host-contract violation. Report a protocol error, preserve any trustworthy success evidence, and conservatively fence unresolved items as unknown; do not relabel, roll back or retry the batch. Lost atomic outcome is unknown until the host reconciles it. No successful effect is inferred from an HTTP status, resolved promise, collection Apply event or checkout URL.

Results are separate from the builder's applied snapshot and History. Execution does not automatically clear/remove entries, accept the draft, replace source records or update constraints. Current-source refresh must follow the existing builder contract. Existing `onApply` callers and `collection-apply` event meanings remain unchanged.

## Retry, cancellation and isolation

`retry(ids)` accepts only a nonempty exact subset of the latest lineage's host-confirmed `failed` or `not-dispatched` rows with `retryable:true`. No duplicates, unknown IDs, success rows, changed quantities or uncertain outcomes. It **only requests a fresh prepare** for those same identities/quantities, with `retryOf` naming the preceding attempt. The new preview gets a new identity and current versions/policies, must be reviewed and separately confirmed, and carries an attempt ID generated only at confirmation. Host must independently enforce the lineage and exclusion of successes. A new collection or renamed ID is not a workaround for an uncertain effect; host operation policies still apply. Intentionally repeating a successful business action is a new explicit host workflow, outside retry.

Cancellation before dispatch must cause no dispatch. Cancel during execution requests abort and stops any not-yet-dispatched work only when the host supports that; it is not rollback or proof of failure. V1 may conservatively mark every unresolved row unknown once `onApply` was invoked, until a host result/reconciliation proves otherwise. Generic ConnectorService cancellation/timeout/error lacks per-row dispatch proof, so map it conservatively to unknown. Known success stays success. No **Cancel** label may promise “undo” or “not sent” for already-dispatched work.

Optional host adapter `reconcile(attempt,{signal})` performs read-only authorized outcome lookup by the exact retained originating attempt identity and returns the same result schema. The view’s `.reconcile()` visits each distinct unresolved originating attempt and the latest attempt once, under one pending guard and shared deadline. Older responses can update only rows still bound to that origin; they cannot overwrite newer retry outcomes. The returned envelope and snapshot `result.attempt` continue to describe the latest attempt, while cumulative rows include reconciled older outcomes. Originating request metadata is retained only while needed for unresolved rows and is pruned after resolution, bounded by the existing 200-row limit. It cannot repeat execution. Unknown becomes retryable only after authoritative reconciliation proves no effect and marks retryability explicitly; there is no force-retry toggle. Without reconciliation support, show “Outcome unknown; check with the host” and block retry. Host-specific idempotency tokens are used only if that existing operation guarantees them; an attempt ID is correlation, not invented exactly-once delivery.

One pending review/confirmation per action-view instance; the guard remains held until validation, outcome recording and phase updates finish, including failures/cancellation. Double confirmations and new reviews during settlement reject. Retry eligibility and the full selection/action binding are checked again immediately before host invocation. Session-only retain the latest review and cumulative latest outcome per item in one retry lineage, capped at 200 rows, plus the latest attempt and bounded originating identities for unresolved outcomes; no unbounded attempt log. New review after an already-started lineage cannot erase its success/unknown exclusion fence. Action/scope/selection changes invalidate pending review and require fresh confirmation. Collection switching only hides that collection's independently mounted view and must not retarget it or cancel already-dispatched effects. Results bind to the original scope/collection/action/attempt, never whichever collection is currently selected. Collection duplication copies the existing builder configuration/draft only, never preview tokens, confirmations, results or retry authorization.

Disposal/removal aborts pending work, detaches listeners and fences late callbacks from changing mounted UI or another collection. Host work already dispatched may still complete. Unknown/result history is not silently claimed durable: without an existing host persistence/reconciliation contract, reload/removal can lose session receipts. Display that limitation alongside confirmation and results, including that removing a collection does not cancel or undo dispatched effects. Preserve the existing manager removal confirmation/focus behavior; do not introduce an additional removal system or globally change clean-collection semantics. Scope/authorization teardown clears private state immediately; it cannot promise remote cancellation. The host remains responsible for durable safety across reload, removal, scope changes or another client.

## Native interaction and synthetic demonstrations

Review, Confirm, Cancel, Check outcome and Retry use existing native controls, visible textual states/reasons and a status announcement. Confirmation displays the action, exact quantities/IDs, versions, effects and actual mode. Confirmation is disabled when stale/blocked/pending; focus returns to the invoking enabled control after dismissal, using existing patterns. No click on a row, selection change, automatic calculation, disclosure opening or panel movement executes an action. No required dialog, flyout or panel layout; host can mount the same view inline or in existing housing.

The fixtures in `presets/collection-action-examples.js` use **one composition and injected in-memory host**, with the same schemas. They are executed in Node/library/native browser checks; they are not provider acceptance. The existing collection-builder extension demo retains its original session examples and adds separately selectable equipment/document/workshop session collections, each with its own independently mounted action view. Exclusion uses existing builder Remove/quantity controls and fresh Review, with no second editable selection model. Mutation is limited to clearly labeled synthetic memory records; no network/storage/provider writes.

| Unrelated configuration | Review and outcome trace |
|---|---|
| Equipment allocation | Exact part IDs/quantities, required available counts and optional UC-05 material estimate. `independent`: A succeeds, B fails with proven no effect, C not dispatched. Explicit Retry B/C generates a fresh preview and confirmation; A is never called twice. Unknown count blocks preview, rather than becoming zero. |
| Document label assignment | Exact document IDs with supplied version and explicit label parameter. `atomic` fixture uses one actual in-memory transaction: all succeed or all remain unchanged on version conflict. Never describe a per-document loop as atomic. |
| Workshop seat requests | Exact session IDs/quantities, current capacity/eligibility; optional same UC-05 evaluator for configured allowance. A succeeds; response for dispatched B is lost; C is proven not dispatched after cancellation. B remains unknown and nonretryable until read-only fixture reconciliation proves its effect; C requires fresh eligibility/review/confirmation before retry. |

Verification scenarios: schema/bounds and malformed arrays; exact ID/version/config/quote binding; four preview states and zero/false; all-ready/empty/constraints guards; changed authorization before dispatch; hostile response shapes and omitted/duplicate rows; repeat-click and cross-instance isolation; per-item partial result and cumulative success fencing; same-row partial-effect refusal; atomic mixed-result protocol failure; fresh failed-only retry; cancellation before/after dispatch; malformed/timeout response as unknown; reconciliation without execution; source refresh, invalid quantity, Undo/Redo and collection switch/remove/duplicate/disposal; mounted node/layout continuity; native desktop keyboard/pointer and phone touch. Reuse existing Node, library and browser runners. Do not run completed arithmetic probes unless arithmetic actually changes.

## Existing evidence and approval boundary

Exact inspected references: `components/collection-builder.js:97–129` (Apply/snapshots/source/disposal), `components/collection-manager.js:40–88` (identity-bound forwarding, management and refresh), `core/collection-builder.js:53–91` (existing evaluation); `core/conditional-calculation.js:237–253` (eligibility/output states); `server/connectors.mjs:86–121` (revalidation/dispatch/output); `server/merchant/marketplace-manager.mjs:14–48` (preview/expected-plan guard); `platform/shopify-storefront.js:88–101` (existing bounded checkout verification).

Existing test evidence: `tests/collection-builder.test.mjs:9,30,41,51,65` (refresh/identities/unknowns/constraints/bounds); `dist/library-checks.js:302–350` (session Apply isolation/refresh/removal/accepted events); `tests/connectors.test.mjs:93–123` (copied inputs/revocation/errors/cancellation/no retry); `tests/marketplaces.test.mjs:57–76` (exact-plan/current-version guard and refusal of unsupported fan-out); `tests/shopify-storefront.test.mjs:30–66` (exact lines/partial rejection/cancellation); UC-05 tests already cover its independent arithmetic/state contract. These are inspected source assertions, not proof that UC-14 is implemented or newly tested.

The owner approved all-requested-ready gating, explicit exclusion through the existing builder followed by fresh review, indivisible row quantities, host-guaranteed atomic mode and no retry of uncertain outcomes until authoritative no-effect reconciliation. Readiness never guarantees execution success; post-dispatch cancellation never implies reversal. Existing boolean collection Apply remains unchanged. `tests/collection-actions.test.mjs` uses minimal DOM plumbing for asynchronous contract checks; existing library tests use actual builders/managers and native DOM. `scripts/collection-action-scenarios.mjs` runs through the existing merchant browser runner on desktop/phone. No arithmetic probes are repeated. The exact candidate must undergo the unchanged protected review with revision-bound reuse evidence; implementation or a passing check is not independent admission. No provider capability or durable persistence guarantee is claimed.
