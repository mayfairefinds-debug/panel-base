# Conditional subscriptions — UC-13 v1

Inherits [PANELBASE.md](../PANELBASE.md), [CONDITIONAL-CALCULATION.md](CONDITIONAL-CALCULATION.md), [CONNECTORS.md](CONNECTORS.md) and the [existing DataChannel contract](COMPONENTS.md#data-and-storage). **Owner-approved v1, implemented locally for isolated independent review.** Observed results/candidate identity belong in SPINE/STATUS. Composition audit revision: `0178d4f47448cc66fce1bd22c4e47816c7f7b240`, 2026-11-29.

## Trigger, ownership and scope

An explicit Subscribe enables a configured condition over an explicitly supplied source in this session. Accepted source events evaluate that condition through the existing UC-05 evaluator. A configured transition or repeated match may request a notification through an explicitly authorized host adapter. The view reports condition state separately from delivery evidence. Unsubscribe, Disable and disposal stop local observation and request cancellation; they cannot reverse already dispatched notifications.

V1 is **session-only and source-event-driven**. It observes supplied DataChannel snapshots while its owning JavaScript context is alive. No polling, interval, autonomous clock, background monitoring, service worker, delivery service, durable subscription, persistent queue or guaranteed delivery. Hidden/minimized panels retain the same mounted subscription unless explicitly disabled/disposed; closing a host document ends its session. An existing host may provide external services, but must label their actual capabilities separately. This component neither implements nor assumes them.

Owner context is immutable per view: `{type:'session'|'user'|'workspace', id:string}`. User/workspace types do not imply durable state or supply authentication. The trusted host binds actual principal/source/destination authorization to this context. JSON ownership fields are correlation, never proof of access. Changing owner or signing out requires disposal and explicit new subscription consent in the new scope; no retaining cross-owner update.

Subscription `id` is stable and independent of its label during its subscribed lifetime. Internal lifetime and enable-generation identities distinguish re-subscription, re-enable and late callbacks. Active and pending IDs are unique per view. Unsubscribe followed by Subscribe is a new explicit lifetime, even if a caller reuses the label or ID; it cannot inherit old callbacks, authority or a delivery-success claim. Cross-session/cross-client deduplication belongs to the host.

## Composition audit and classification

| Existing contract/implementation | Reuse and observed boundary |
|---|---|
| `core/data.js:DataChannel` | Existing shallow-frozen snapshot, synchronous change subscription, immediate initial callback, returned unsubscribe and AbortSignal cleanup. Caller already owns fetching/authentication/scheduling. Capture/validate a defensive projection at each event: nested objects are not deep-frozen. Do not change its merge, event or subscriber semantics. |
| `core/conditional-calculation.js` | Validate one existing calculation configuration and invoke the same pure exact evaluator per accepted event. Reuse typed inputs, fixed AST, logical/comparison/arithmetic operations, dimensions, canonical decimal strings and unknown/invalid/ineligible reasons. No alternative predicate language or rule engine. |
| `components/conditional-calculation.js`, native input/select/toggle/button/field, `display/values.js`, `atoms/overlays.js` | Reuse explicit native controls, status/reasons, independent mounting/disposal and toast feedback. Toast insertion proves only local presentation; it is not evidence of user reading or remote delivery. |
| `core/format.js:EventBus`, `platform/foundation.js:useDataDescriptor` | Existing bus and source subscription hook were inspected. V1 uses DataChannel directly because descriptors are not this typed scalar envelope. No new event bus or transport. |
| `core/connectors.js`, `server/connectors.mjs:ConnectorService` | Host-enabled operation definitions/validators, trusted authorization before dispatch/output, bounded deadlines/cancellation and no automatic retry. Reuse where an existing host operation is needed. No credentials, operation registration, delivery backend or scheduler belongs in the component. |
| Existing action and session lifecycle patterns | Reuse generation/request binding, guards held through full settlement, AbortController cleanup, copied snapshots and conservative uncertainty after possible dispatch. Do not import the collection engine or duplicate its UI/state model. |

Discovery found no direct `subscription` or `data channel` catalog match; source inspection established DataChannel's actual contract. Canonical existing IDs include `extension-conditional-calculation`, `extension-service-connectors`, `foundation-hooks-7` (`useDataDescriptor`), `foundation-utilities-4` (Event bus), `ui-inputs-2` and `ui-overlays-and-feedback-7` (Toast). Search absence is not evidence of whole-repository absence. Discovery receipts: `.local/uc13-contract/`.

**Classification: compose existing primitives with one narrow, additive composition-layer extension** for subscription identity, observed-condition transitions, bounded deduplication and delivery receipts. Owner/export: `components/conditional-calculation.js:createConditionalSubscriptions`, independently mountable under the existing conditional-calculation capability. Keep the pure evaluator unchanged. No new rule engine, bus, global subscription/action registry, scheduler or notification service. The owner approved the methods/interaction rules below. Actual candidate admission still needs revision-bound reuse evidence and unchanged protected review. No new capability ID is introduced.

## Configuration and source boundary

```js
const view = createConditionalSubscriptions(
  {owner:{type:'session',id:'demo-session'}},
  {sources, authorize, deliver}
);
await view.subscribe({
  version:1, id:'equipment-availability', revision:'definition-1',
  label:'Equipment available', sourceId:'equipment-source',
  predicate: calculationConfig, // complete existing UC-05 configuration
  bindings:[{inputId:'available',fieldId:'available'},
            {inputId:'required',fieldId:'required'}],
  trigger:{mode:'transition',initial:'baseline',minimumSequenceGap:1,maxPerEpisode:1},
  notification:{targetId:'local-status',title:'Equipment available',body:'Review the current source.',operation:null}
});
```

All illustrated object fields are required and unknown fields reject. `sources` is an injected, trusted `Map<sourceId,DataChannel>` supplied by the host, not configuration that opens URLs or enrolls providers. The source map and owner binding are fixed for the view lifetime. Each subscription references exactly one supplied channel; multiple fields share one atomic snapshot. Multiple subscriptions may use different channels. There is no inferred join or claim of consistency across sources.

`predicate` is accepted by `conditionalCalculation` without weakening its existing bounds or schemas. Require exactly one boolean output with ID `matches`; named definitions, eligibility and existing rounding semantics remain UC-05's contract. Every input has exactly one binding; unknown input IDs, duplicate input bindings and missing bindings reject before attachment. `fieldId` is an exact own top-level key, never a dotted path, selector, executable function or template. Multiple inputs may explicitly reference the same field. Unreferenced source fields are not passed to the evaluator or delivery adapter.

Each DataChannel snapshot must be a complete envelope:

```js
{
  sourceId:'equipment-source', owner:{type:'session',id:'demo-session'},
  revision:'source-version-7', sequence:7,
  values:{available:'2',required:'1'}
}
```

`sourceId` and owner must match the bound source/context. `sequence` is a nonnegative safe integer, strictly increasing for newer events across this channel's entire view lifetime, including revision changes. `revision` is a nonempty opaque content-version string, not a sortable number or permission. The host owns complete immutable source publication and its freshness claim; DataChannel's shallow merge cannot establish that. The producer must supply complete `values` snapshots, not rely on the subscriber to reconstruct patches.

`values` contains only plain own primitive fields: canonical decimal strings, booleans, choice-ID strings as required by configured UC-05 inputs, or explicit null. A missing mapped field becomes unknown through null, never zero/false. A wrong supplied type, exponent, incompatible dimension or invalid decimal remains invalid under UC-05. Extra source fields are ignored by explicit projection, not searched, serialized or inferred as inputs. Formatted display values are never converted back to source inputs.

`notification` is static text plus a reference to a host destination. `operation` is either null (e.g. an explicitly supplied local presentation adapter) or exactly `{connectionId,operation}` naming an existing authorized host operation. Connection IDs and operation IDs must satisfy their existing connector contracts, including the existing 64-character operation identifier syntax. It cannot enable writes or register a connector. No executable expressions, callbacks, source URLs, credentials or interpolation language in configuration. Trusted adapters are injected code, separate from data.

## Public methods, consent and lifecycle

Methods: `.subscribe(config)` and `.enable(id)` return promises resolving to copied subscription state after exact-true host authorization; `.disable(id)` and `.unsubscribe(id)` synchronously stop local observation/request abort and return no reversal claim; `.snapshot()` returns copied session state; `.dispose()` is idempotent and makes further calls reject. No delivery retry, force-send, persistence export/import, arbitrary evaluate or timer API in v1. Configuration is immutable for a subscribed lifetime; changed predicate/source/target configuration requires explicit unsubscribe and new Subscribe consent.

Subscribe is an explicit host/UI action, never a side effect of mounting a panel or loading a preset. The host must present owner/source/predicate/destination, trigger/initial/repeat behavior and session-only limits before invoking it. Subscribe attaches only after host authorization; pending subscriptions count toward capacity and can be disabled/unsubscribed while authorization is outstanding. Late grants cannot reattach a cancelled lifetime. Rejected Subscribe releases its reserved record; rejected Enable leaves the existing record disabled with no source listener. An explicit Disable during pending Subscribe retains the disabled configuration, consistent with Disable semantics, while rejecting the cancelled activation promise. Successful Subscribe starts enabled. Native Enable/Disable/Unsubscribe operate on the exact stable ID, not a label/current-selection lookup. Duplicate Subscribe IDs reject, including pending IDs. Enable on an already enabled record and Disable on an already disabled record are no-ops; neither resets its generation/deduplication state. An additional Enable while authorization is pending rejects as busy. Unknown-ID control operations reject without changing other records.

Disable detaches source listeners, stops new evaluations and aborts pending notification work; subscription configuration, latest status and lifetime counters remain. Enable requires fresh authorization and a new generation, then applies configured initial behavior to the current snapshot. Time spent disabled is not replayed. Enable does not reset lifetime request budgets. Unsubscribe removes that lifetime's session state and disposes owned feedback; show that receipts are session-only and already-dispatched effects remain host-owned. In-flight work remains fenced/cancelled, not reassigned to a reused ID. Owner/scope teardown clears private references immediately; the host handles remote reconciliation through its existing operation contract.

The view owns its channel unsubscribe functions, abort controllers, feedback disposers and request state, not the host channels. Dispose detaches all listeners, aborts waiting, clears references and ignores late host callbacks without removing another view's feedback. Keep content mounted through panel moves/hide/minimize; no required panel arrangement or global toast host. Host must call dispose before discarding content or changing authorization scope; visibility is not authorization or an enable switch.

The `.snapshot()` shape is `{owner,cadence:'source-event',requestCount,subscriptions}`. Each subscription state is exactly `{id,revision,label,lifetimeId,generationId,state,source,condition,delivery,counts}`. `state` is `subscribing`, `enabling`, `enabled` or `disabled`; budget exhaustion is a visible condition diagnostic, never a silent state change. `source` is `{id,revision,sequence}`, with revision/sequence null before an accepted observation. `condition` is `{status,evaluation,diagnostic}`; status adds `unevaluated` before the first observation, evaluation is null or the copied UC-05 result, diagnostic is null or one safe `{code,message}`. `delivery` is null before a request, otherwise `{request,status,dispatch,reason,receipt}` using the schemas below. `counts` has nonnegative safe integer `requested`, `dispatched`, `delivered`, `failed`, `unknown`, `suppressed`; delivery counters increment at most once per request per evidenced category. A delivered request also counts confirmed dispatch, not a second request. Counters report session observations, not a durable audit. The latest source protocol/capacity/saturation diagnostic remains visible as a labeled last diagnostic alongside the latest delivery receipt; a later valid predicate result does not silently erase it. Suppression counts remain visible. Aggregate snapshots are bounded by the record count and per-record bounds; the 32 KiB limit below applies to each configuration/source/request/result envelope, not the combined view snapshot.

## Predicate state, initial behavior and trigger rules

Keep condition state separate from delivery status: `match` (valid true), `nonmatch` (valid false), `unknown`, `invalid`, and `blocked` (UC-05 ineligible), with original bounded reasons. False and zero are valid data. A failed eligibility gate is blocked, not a false predicate; an unknown/invalid required value never silently becomes a match or nonmatch.

Each enabled generation starts without a last definite match value. Initial behavior applies to the **first definite** result, including when earlier snapshots were unknown/invalid/blocked:

| Choice | First definite false | First definite true |
|---|---|---|
| `initial:'baseline'` | Record false; request nothing | Record true; request nothing |
| `initial:'notify'` | Record false; request nothing | Request once, subject to bounds/authorization |

`mode:'transition'` requests only on an observed last-definite false → true, plus the configured initial-true case. Require `maxPerEpisode:1` and `minimumSequenceGap:1`. Unknown/invalid/blocked neither rearm nor clear the last definite state: false → unknown → true can notify as a newly observed match; true → unknown → true does not invent a second transition. A definite false rearms the next observed match episode. This is observed-state behavior, not proof of when an external condition changed.

`mode:'matching'` may request for each accepted definite-true source event with a fresh source revision, including unchanged values explicitly published under a fresh revision, subject to `minimumSequenceGap` since the last request and `maxPerEpisode`. The owner's additional lifecycle requirement makes an already-requested source revision ineligible for a duplicate request throughout that subscribed lifetime, even with a newer sequence or Enable generation. First true still follows `initial`. A definite false rearms the next match episode; unknown/invalid/blocked do not reset episode counters. `minimumSequenceGap` measures **source sequence increments, not elapsed time**; no duration-based repeat or cooldown timer in v1. Its range is 1–1,000,000; `maxPerEpisode` is 1–100. Before any request exists, the sequence-gap check imposes no additional delay; a baseline-only observation is not a request. After a request, its sequence anchors the gap even if delivery failed or a later false rearms the condition. A host wanting time-based observations must explicitly publish them through its existing cadence and label that behavior.

Assign one request identity when a trigger is accepted, before awaiting authorization, and consume its deduplication/repeat allowance then. Failed/unknown deliveries do not silently rearm or automatically retry that trigger. Matching mode can request a **different** notification on a newer eligible event with a fresh source revision because the user explicitly chose repeats; this is not retry of the earlier uncertain notification. An explicit false → true after a previous notification is likewise a new episode, not evidence that the previous delivery failed.

Deduplication identity binds subscription ID + subscribed lifetime + enable generation + definition revision + source identity/revision/sequence + observed episode. Local ordering and consumed-trigger state suppress duplicates; only bounded current state and at most 100 already-requested revision IDs per lifetime are retained, not an unbounded event log. Enable/Disable preserves this bounded revision fence. Unsubscribe/new explicit Subscribe begins a new lifetime. The host independently enforces any cross-client/server idempotency. Remounting, reloading or a new subscription lifetime cannot promise persistent deduplication.

## Source revision, ordering, cadence and saturation

The existing DataChannel callback captures and validates a copied projection synchronously, evaluates via UC-05 synchronously, and records transition/deduplication state **before** starting asynchronous host work. Process subscriptions deterministically in creation order; inputs are from that event's single snapshot. No async predicate evaluation or second event transport. One source may fan out to at most 32 evaluations, each with unchanged UC-05 limits (at most 8,192 evaluated operations across that fan-out).

An exact duplicate sequence/envelope is ignored. A lower sequence is ignored with an out-of-order diagnostic. A higher sequence with unchanged revision/values does not create a duplicate notification request. Same sequence with changed revision/data, or same revision with changed `values`, is invalid protocol data: do not trigger, do not overwrite the accepted baseline, and require a later valid higher-sequence envelope. Compare equal revisions to the most recently accepted envelope; opaque revisions cannot establish global freshness. Reject malformed envelopes without invoking accessors. Report diagnostics even if a prior valid state remains retained internally.

A normal content `revision` change with a higher sequence **does not reset** last-definite/episode history; otherwise ordinary versioned updates could never produce transitions. It supplies new evaluation evidence and invalidates any nondispatched request bound to the previous snapshot. Before host invocation, verify the generation/configuration and exact accepted source sequence/revision still match the request; reject stale work. Notify the host signal when source changes during an entered delivery call; any possible dispatch remains potentially completed, never rolled back. The host authoritatively validates source relevance and authorization again immediately before real dispatch.

Cadence is exactly `source-event`: the immediate subscribe snapshot plus subsequent change events while enabled. No events means no evaluation, no freshness check and no claim of continuing surveillance. Source timestamps/clock/heartbeat production belong to the host. Reentrant source publication while this view is synchronously processing an event is rejected with a visible ordering-gap diagnostic, not recursively evaluated or queued; establish a fresh baseline on the next valid higher-sequence event using configured initial behavior. This explicitly avoids an unbounded recursive update chain or hidden backlog.

At most one request may be authorizing/delivering per subscription. A new eligible trigger while that slot or global capacity is busy is **suppressed with a visible reason/count**, not queued, delivered or automatically retried later. Consume that trigger opportunity: transition mode needs a new false → true episode; matching mode needs a later independently eligible source event. A sequence-gap suppression consumes no request budget; later matching events can satisfy the gap. Preserve current predicate observations while delivery is pending. Saturation may lose notification opportunities; the UI must say so rather than promise every transition was delivered.

## Host authorization and honest delivery evidence

Trusted adapters:

```js
authorize({purpose,owner,subscription,sourceId,request}, {signal}) // exactly true required
deliver(request, {signal,onDispatched})                       // bounded host result
```

`purpose` is `subscribe`, `enable` or `deliver`; `request` is null for subscribe/enable. Authorization before source attachment must cover source access and destination enrollment for that actual owner. Hosts own revocation and must dispose affected views/source grants promptly; the component does not invent an authentication watcher. Each notification is authorized again. `deliver` must independently revalidate current authorization and operation/source policy immediately before actual dispatch; an earlier callback or configuration flag is not a grant. Existing ConnectorService is the operation boundary when appropriate, without a second executor. No provider password/token, browser Notification permission, service worker, account discovery or destination enrollment is introduced.

Each copied/frozen delivery request contains exactly `{requestId,dedupeId,subscriptionId,lifetimeId,generationId,definitionRevision,owner,source:{id,revision,sequence},episode,notification,inputs,evaluation}`. `inputs` is only the configured typed projection. `evaluation` is the existing single-output UC-05 result; no hidden source fields, private records or unrequested provider payload. Host may apply a stricter public-output projection. Request/deduplication IDs are bounded opaque identities bound to the tuple above, not an unbounded concatenation or persistent key store. They are correlation/idempotency hints, not proof of authorization or exactly-once delivery.

The host result is exactly `{requestId,status,reason,receipt}`. `status` is `dispatched`, `delivered`, `failed` or `unknown`; reason is null or `{code,message}` (required for failed/unknown); receipt is null or a safe opaque host string. All outcomes bind the exact request ID and owner/lifetime/generation. Missing/wrong/malformed results never imply success. `onDispatched({requestId,receipt})` may report positive evidence that dispatch occurred; it is request-bound, monotonic and cannot be used to report delivery.

| Visible delivery status | Evidence and limits |
|---|---|
| `requested` | Local trigger/request exists; authorization/host invocation may still be pending. No dispatch or delivery claim. |
| `dispatched` | Host positively confirms handoff/dispatch. Delivery remains unconfirmed. A host resolving with this status leaves it as dispatched, not delivered. |
| `delivered` | Host positively confirms the promised delivery contract. A local adapter may mean “inserted into this owned status/toast surface,” explicitly labeled; it never proves the user read it. |
| `failed` | A definitive authorization/validation/pre-dispatch cancellation rejection, or host-confirmed delivery failure. Retain separate dispatch evidence; failed does not mean an earlier dispatch was reversed. |
| `unknown` | Dispatch/delivery cannot be established: possible dispatch followed by timeout, transport error, malformed response or lost acknowledgment. Not silently converted to failed/delivered and not automatically retried. |

Each record additionally retains `dispatch:'not-started'|'confirmed'|'unknown'`, a safe reason/receipt and the request binding. Before entering `deliver`, cancellation can prove not-started. Once entered, absence of `onDispatched` does **not** prove no dispatch: timeout/cancellation/error becomes unknown unless authoritative host evidence proves otherwise. Previously confirmed dispatch remains confirmed even if final delivery becomes unknown/failed. A host may return delivered without an earlier callback; that confirms dispatch as well. Raw adapter exceptions are masked. After request settlement, timeout, disable or unsubscribe, fence subsequent callbacks from that request; they cannot overwrite a newer request or revive disposed/unsubscribed content. A later real-world result remains host-owned rather than being invented by this session view. There is no “cancelled therefore undone” status.

No automatic retry, retry queue or client-side reconciliation executor in v1. An existing host may reconcile its receipts through its own authorized contract; that support is not advertised as implemented here. UI retains latest request/outcome, condition diagnostics, suppression counts and aggregate unknown/failure/request counts per current subscription; it does not claim a durable delivery audit trail. Repeated policy intentionally creates distinct notifications; those counters do not reclassify old uncertain deliveries as successful.

## Implementation bounds

Keep safety limits centrally in the composition implementation; configuration can tighten behavior, never raise limits. At most **32 pending/active subscription records**, **32 distinct supplied sources**, **128 primitive fields per source envelope**, **32 input bindings per subscription**, **one in-flight notification per subscription / 32 per view**, **100 notification requests per subscribed lifetime / 1,000 per view lifetime**. Subscribe/Enable authorization and each notification's authorization+delivery share a **15-second deadline** per operation. No waiting beyond that deadline or automatic retry. A cancelled uncooperative host may still finish remotely; host-side rate limits remain authoritative.

Validate complete envelopes before state mutation. IDs/revisions/labels up to 200 characters, reason codes 64, reason/body text 500, notification title 200 and receipt 200. Configuration (including UC-05 AST), source/request/result envelopes are each at most **32 KiB UTF-8 / depth 64 / 8,192 data nodes**; source values remain primitive and UC-05 retains its own tighter scalar/expression limits. Owner and notification/operation objects have the exact fields above. Dense own-index arrays only; plain own data properties only; symbols/accessors/custom array properties/cycles/executable/exotic/nonfinite values reject without normalization. Existing copiers may be reused only where these contracts align; DataChannel's shallow freeze alone is insufficient.

Capacity violations reject before changing existing records/listeners. Exhausted request budgets visibly suppress further requests and cannot be reset by Enable/Disable. Unsubscribe frees the record slot, not the view's cumulative budget. Counts, pending guards and deduplication updates settle atomically with their request outcomes; no UC-14-style unlock-before-recording interval. No unbounded event/attempt log, deferred-delivery list or work scheduler. Disposal releases all owned session memory/resources, including feedback timers, and fences outstanding host callbacks.

## Synthetic reuse demonstration and verification boundary

Three unrelated supplied configurations in `presets/conditional-subscription-examples.js` use the **same composition**, existing DataChannel and UC-05 evaluator; adapters are explicitly labeled in-memory fixtures, never live providers:

| Domain/configuration | Predicate and expected trace |
|---|---|
| Equipment availability | `available >= required`, canonical count decimals. Transition/baseline: false → true requests once; duplicate event and true → unknown → true do not repeat; known false → true rearms. Local owned status insertion can report delivered-as-local-presentation. |
| Environmental threshold | `temperature >= limit`, exact supplied unit `C`. Transition/notify can notify on initial true. Invalid decimal or absent value is invalid/unknown, never zero. A source change during authorization invalidates the older request; after possible dispatch, cancellation reports uncertainty. Synthetic host can report dispatched without delivered. |
| Document review | `not reviewed`, explicit boolean source field. Matching/baseline with minimum sequence gap 2 and max 2 requests per episode: baseline true is quiet, later eligible true events can repeat within limits; false is a valid nonmatch and rearms; synthetic host responses demonstrate definitive failure and unknown outcomes without retries. |

The original `.local/uc13-contract/` probe remains evidence of primitive reuse. Implementation verification in `tests/conditional-subscriptions.test.mjs` uses DOM plumbing for asynchronous contract/lifecycle/budget/deadline checks, not a browser claim. Existing library tests exercise real native content, toast ownership and replacement lifetimes; the existing browser runner invokes `conditional-subscription-scenarios.mjs` for native desktop keyboard/pointer and phone touch. `createConditionalSubscriptionDemo` keeps the existing manual/automatic calculation demo and adds independently selected synthetic subscription configurations with explicit consent, typed source controls, source-event publication and identical-revision replay. No external delivery, notification service or production authentication is claimed by fixtures.

Verification covers: all initial/mode combinations; duplicate/out-of-order/conflicting envelopes; immutable typed projection and malformed arrays/accessors; normal content revisions and stale pre-dispatch requests; unknown/invalid/blocked rearm rules; limits/reentrancy/saturation with explicit suppression; source changes and Enable/Disable/Unsubscribe during authorization/delivery; rapid operations and full-settlement guards; exact receipt identities and all dispatch/delivery outcomes; timeout/lost acknowledgment; independent owners/views and no late callback resurrection; feedback cleanup and mounted housing continuity. Reuse existing Node, library and desktop/phone browser runners, then submit an isolated candidate and revision-bound evidence to the unchanged protected reviewer. Do not repeat arithmetic probes absent arithmetic changes.

Exact audit references: `core/data.js:2–20`, `tests/core.test.mjs:8–31`; `core/format.js:21–24`, `tests/foundation.test.mjs:34–37`; `platform/foundation.js:51`; `core/conditional-calculation.js:237–253`, `tests/conditional-calculation.test.mjs:34–60`; `components/conditional-calculation.js:9–52`; `atoms/overlays.js:40–45`; `server/connectors.mjs:50–72,84–121`, `tests/connectors.test.mjs:93–123`. These are reuse evidence, not newly claimed implementation tests.

The owner approved this contract, bounds and narrow implementation, including the added repeated-revision fence. Pure UC-05 execution and the original `createConditionalCalculation` function body remain unchanged. No background monitoring, external delivery, persistent subscription or new service is implemented. After exact UC-13 candidate acceptance, the next workstream is commercial release readiness, not expansion of the numbered capability backlog or UC-20. Full observed verification, limitations, exact candidate and protected review are recorded in SPINE/STATUS.
