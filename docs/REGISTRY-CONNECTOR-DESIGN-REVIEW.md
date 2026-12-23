# Registry connectors, workspace commands and AI access: design review

December 21, 2026. **Proposal and code review; no runtime implementation or architecture admission.**

## Recommendation

Keep the owner's goal: connect a service once, discover its operations, select the useful subset and reuse them from panels, queries and AI. Improve the proposal by making the registry a **discovery view over existing authoritative definitions and host state**, with invocation routed to the owner that already performs the action.

CREG, WAPI and external connectors can share discovery conventions without becoming one execution engine. WAPI is an independent consumer, not a prerequisite for the eBay use case. A single MCP endpoint remains an option after host binding, permissions, error handling and recovery are demonstrated.

The first useful delivery is scoped operation discovery over the existing connectors, followed by one complete provider workflow. A table of endpoint names alone does not remove the work of connecting accounts or completing a listing safely.

## Claude's review supplied by the owner

The owner supplied a review of CREG, WAPI and the [original connector proposal](REGISTRY-DRIVEN-CONNECTORS.md). Its substantive conclusions are retained here:

> **They form three axes of the same idea.** CREG = read internal state (what tools/spaces exist). WAPI = write internal state (switch space, save layout). PROVIDER = read/write external state (discover and invoke API operations). Together they make Panel-Base fully programmable from one surface, and all three converge naturally at a single MCP server.
>
> **Where they fit well:** The existing `connectorDefinition` in `core/connectors.js` already creates frozen entries with stable IDs, operation schemas, and effect declarations — it's already registry-shaped. The generic `Registry` class can hold static operation catalogs the same way it holds tools. `connectorTools` already projects definitions into AI descriptors. The idea doc identified this correctly.
>
> **The biggest tension:** Registry entries are frozen at construction (tools exist statically), but connector operations have runtime-dependent state (is the account connected? is this operation enabled? are credentials valid?). The resolution is to separate the static *definition* (what it does, what it needs — registry) from the dynamic *status* (can you use it right now — host state), and combine them only at display time.
>
> **The main risks:**
>
> - Building all three as one big project instead of three small ones
> - The generic-request-handler temptation (keep small trusted handlers per provider, not a framework)
> - UI-editable definitions (that's a product, not a feature — stay developer-maintained for now)
> - WAPI has no code and an unfinished review against your other API plan
>
> **Recommended build order:** WAPI first (smallest, wraps existing code, no network), then connector discovery (static operation entries in the registry), then connector enablement (runtime state layer). MCP bridge last, once all three surfaces exist.
>
> The eBay use case scopes it right — 5-6 operations, one provider, one account. If adding the sixth operation is meaningfully easier than today, it worked.

### What holds up, and what needs changing

The static-definition/runtime-status split is correct. Reuse of connector definitions and their AI projection is supported by code. Keeping definitions developer-maintained initially is a sensible proposed scope, subject to owner agreement.

Three conclusions go too far:

- **CREG reads catalog metadata, not complete internal state.** Its query module imports shipped tool/space entries. Custom spaces, active selection, working layouts and mounted instances belong to the application host.
- **A small wrapper is not yet a reliable WAPI.** Existing handlers rely on closures, UI state and DOM feedback. Some swallow failures or return no result. Wrapping them does not supply a stable command contract.
- **One MCP server and WAPI-first are design choices, not dependencies.** A server cannot import a live browser session by importing a metadata module. Internal browser actions and external server actions have different owners and lifetimes. Neither is needed to finish the other's first vertical slice.

“5–6 operations” should describe a bounded set of user tasks. It is not evidence that five or six raw API endpoints cover account setup, listing requirements, publication and recovery.

## Scope and evidence

Reviewed branch: **development/consolidated** at **e0aad132bbac3984f9a7d0efd8ec9d939977bc8b**, matching the locally available origin/development/consolidated ref. Existing uncommitted documentation was included; no remote fetch or independent admission was performed.

Read the routed CREG/WAPI/PROVIDER work, registry/connector/connection/marketplace contracts, application handlers, both existing provider adapters, atom capability registry, router and relevant tests.

Fresh local verification:

- **46 tests passed, 0 failed** across connectors, registry queries, atom capabilities and marketplaces, including local fixture HTTP coverage.
- **10 local probes** recorded in [probes.json](reviews/registry-connectors-2026-12-21/probes.json), with source hashes and classifications.
- [Probe source](reviews/registry-connectors-2026-12-21/probes.mjs.txt) is retained as text for reproduction. Copy it to a temporary .mjs file and run with Node in this checkout; it uses this workspace's absolute path.
- No real provider calls, credential access, game/browser control or live publication occurred. Browser-specific findings below are source inspection, not reproduced UI failures.

Discovery searches for “connector operation discovery” and “workspace command” returned no catalog match. That does not establish a new capability gap: existing owners below already cover substantial behavior.

## Current implementation: what survives the review

Preserve these parts:

- [ConnectorService](../server/connectors.mjs) requires trusted authorization, denies providers/writes by default, snapshots inputs, rechecks grants, validates through injected handlers and bounds calls. Its existing tests cover isolation, revocation and no automatic retries.
- [Connector definitions](../dist/core/connectors.js) already provide immutable operation metadata and a projection for AI descriptors.
- [AtomCapabilityRegistry](../dist/core/atom-capabilities.js) already handles explicitly registered live instances and disposal. WAPI must compare against this before adding another invocation registry.
- [Marketplace manager](../server/merchant/marketplace-manager.mjs) already binds publication to product/plan changes and blocks unjournaled multi-provider fan-out. New discovery must preserve those domain checks.
- [Workspace connections](WORKSPACE-CONNECTIONS.md) already own account identity, credentials, revisions and disconnect behavior. The generic executor is intentionally not a credential store.
- Existing connector HTTP routes already dispatch by operation. Adding an operation should not require a new bespoke route where this dispatcher fits.

Passing these tests demonstrates those bounded contracts, not readiness for arbitrary provider methods or remote workspace commands.

## Plan stress test: where it breaks and why

### 1. “Everything in the registry” creates conflicting sources of truth

**Break:** Copy the same operation into a provider list, a generic registry entry, a UI form definition and an MCP definition. Change a required argument in only one.

**Evidence:** There are already distinct legitimate catalogs: tools/spaces, supported connection enrollment providers, connector operations and marketplace business capabilities. They describe different things. The [connection catalog](../dist/merchant/connector-catalog.js) is not an operation catalog.

**Better approach:** Keep one authoritative executable definition per operation and derive the discovery/form/AI projections from it. Reference existing enrollment and business owners by stable identity; do not duplicate their behavior or force their schemas into a universal object.

### 2. Catalog queries cannot read or control a live workspace

**Break:** Create a custom space in the UI, then ask the current CREG query API to find it or save its layout.

**Evidence:** [query.js](../dist/registry/query.js) creates registries from imported shipped entries. [app.js](../dist/app.js) separately owns customConfigurations, activeConfiguration, workingLayouts and savedLayouts.

**Better approach:** Distinguish catalog search from an explicitly bound workspace snapshot. The workspace host supplies live state and commands for a named instance. Return identity and freshness; do not pretend static queries are a live-state service.

### 3. WAPI wrappers can report success after failure

**Break:** Call saveLayout when storage fails, switch to an invalid space, or retry reset after the first call only armed confirmation.

**Evidence:** app.js save writes error status to the DOM without returning a typed result. switchConfiguration has no-op/error paths that return without an operation result. Reset uses a two-click UI state. The saved workspaceRevision/layoutRevision constants are format markers, not mutation counters.

**Better approach:** Extract the existing action bodies into host-owned functions used by both click handlers and commands. Return validated outcomes such as applied, unchanged, rejected, applied-but-not-persisted or outcome-unknown. Reset must have an explicit command approval/precondition contract rather than simulate repeated clicks.

### 4. “Ready” is not one durable boolean

**Break:** Show a green operation row; another actor disconnects the account; the user invokes it from cached AI metadata.

**Evidence:** A fixture Shopify tools call returned ten descriptors with zero provider requests. This is not a bug: tools authorizes membership while downstream account access remains separate.

**Better approach:** Join static descriptors with scoped runtime facts: implemented, host-enabled, permitted, connected, scope-known/unknown, setup-complete/unknown and last-checked time. Provide actionable reasons. Recheck at invocation. Do not contact every provider on table render or invent verification from saved metadata.

### 5. Adding metadata today can silently do nothing

**Break:** Add requiredScopes or providerVersion to a definition and assume discovery or dispatch will enforce it.

**Evidence:** connectorDefinition rebuilds a fixed set of keys. The probe confirms those extra fields are discarded. Constructor registration also rejects executable operations without validators and handlers.

**Better approach:** Review any metadata extension explicitly and define its owner and enforcement. Keep reference-only, unimplemented API documentation outside the executable registration set; label it clearly in the view. Preserve constructor rejection of missing implementations.

### 6. Aggregating AI tools introduces ambiguous targets

**Break:** Two providers each expose list, or two workspaces expose the same provider operation.

**Evidence:** connectorTools returns local operation IDs; the probe produces two tools named list. This is fine in today's documented single-connection scope, but insufficient for a merged list.

**Better approach:** Use stable qualified transport names and a host-verified target binding. A name identifies a capability; account/workspace/instance identity identifies where to run it. Display the target before writes. Do not silently use a model-supplied account name as authorization.

### 7. Displayed schemas do not enforce themselves

**Break:** Generate a form from JSON Schema or import a provider specification, then assume it matches hand-written validators and business rules.

**Evidence:** ConnectorService delegates validation to injected functions. Existing adapters use operation-specific checks and broad object output schemas. This is an explicit trusted-handler contract, not a general JSON Schema engine.

**Better approach:** Define the supported schema subset and test schema/validator agreement, including rejected cases and required outputs. A schema does not prove seller eligibility, current product revision or correct publication policy. Preserve those checks in the existing domain owner.

### 8. Direct endpoint access can bypass the user's workflow

**Break:** Expose publishOffer to AI as soon as a token can call it, bypassing saved product review, price and destination checks.

**Evidence:** The marketplace manager provides plan-bound publication precisely because raw connector authorization is not product approval. Some existing “get” operations also update local snapshots and are correctly declared writes.

**Better approach:** Distinguish lower-level provider operations from user-intent actions such as prepare listing and publish reviewed item. Route the latter through the existing marketplace/application service. Account grants and each workflow's approval are separate. Effect declarations must reflect actual local and remote effects, not HTTP method alone.

### 9. Timeouts and disconnects do not undo accepted writes

**Break:** A create succeeds remotely, the response is lost, and retry creates a duplicate. Or disconnect occurs after the provider accepted publication.

**Evidence:** The local timeout probe records one simulated accepted effect followed by TIMEOUT. The current connector contract already acknowledges this. Generic grant checks compare connector ID and permitted operations; arbitrary revision fields are not pinned by that service. Existing provider connection guards add checks downstream and must be retained.

**Better approach:** Before enabling remote creates, bind work to connection identity/revision and a stable command ID, record intent and known remote IDs durably, and reconcile uncertain outcomes. Reusing an ID only helps when the provider or host recovery contract actually enforces it. If the outcome cannot be established, block replay and report uncertainty. Never claim exactly-once behavior from a timeout or local log.

### 10. Local command targets and private state need boundaries

**Break:** Two tabs are open; AI saves the ambient active space in the wrong tab. Or getState returns the entire app snapshot, including note text irrelevant to the request.

**Evidence:** app.js actions reference mutable activeConfiguration and DOM instances; its full snapshot includes notes and custom panel text. No remote WAPI session routing exists.

**Better approach:** Bind each command to an explicit live host instance, workspace/space target and expected mutation revision. Use a scoped state projection. Reject stale/disposed targets; local trusted UI access does not automatically authorize a network caller. Reuse existing instance disposal concepts.

### 11. A table can look complete while its data is partial or stale

**Break:** Treat the first provider page as all inventory, endlessly enumerate a rate-limited API, or reuse cached permissions after sign-out.

**Evidence:** Existing provider reads are bounded/paged. CREG also has current contract drift: REGISTRY.md says query limits default to 20/cap at 100; query.js actually defaults/caps at 500. Probes show NaN, Infinity and fractional limits are accepted. These are local contract/input weaknesses, not evidence of a production compromise.

**Better approach:** Require finite positive integer limits at the intended boundary, document pagination/completeness and invalidate scoped caches on account/session changes. Choose metadata freshness separately from expensive provider reads. Resolve the existing limit discrepancy before promoting the API as a stable external contract.

### 12. A generic connector builder can become another framework to maintain

**Break:** Add URL templates, arbitrary headers, script transforms, retries, pagination, auth, uploads and workflows to registry entries. The “quick connector” becomes a programming language with its own errors and permissions.

**Better approach:** Start with developer-maintained operation modules and a few proven shared HTTP utilities. Consider offline OpenAPI-assisted scaffolding only when repeated adapter work justifies it. Imported metadata is a draft for review; it is not admitted executable code or a permission grant. UI-editable definitions remain an optional future product direction.

### 13. The eBay slice can hide prerequisites and recovery work

**Break:** Implement three happy-path listing calls, discover missing seller setup at publish time, then lose which offer was created when the browser closes.

**Evidence:** eBay documents the inventory-item → offer → publish sequence, seller business policies and inventory location requirements. Some fields become mandatory only at publication. [Listing flow](https://developer.ebay.com/api-docs/sell/static/inventory/inventory-item-to-offer.html), [publish requirements](https://developer.ebay.com/api-docs/sell/static/inventory/publishing-offers.html).

**Better approach:** Start with one seller, marketplace and single-variation computer listing, plus an explicit prerequisite checklist. Validate category/condition/aspect/image requirements for the actual selected category. Retain SKU, offer and listing references. Separate preparation from publication and prove interrupted-work recovery before live writes. Exact endpoint count follows the workflow audit; “read setup” may cover several provider methods.

## Established approaches worth reusing

| Approach | What it solves here | Deliberate limit |
|---|---|---|
| Separate query views from commands | Discovery can combine catalog and live state while commands remain with their authoritative host | Use the distinction without introducing event sourcing, separate databases or a universal bus |
| Ports/adapters and existing domain services | UI and AI call existing behavior through explicit boundaries | Keep browser lifecycle and server credentials in their respective hosts |
| Reviewed OpenAPI/schema scaffolding | Reduces repetitive descriptor/parameter work | Does not establish business policy, implementation coverage or safe retries |
| Conditional writes / expected revision | Rejects edits based on stale state | Use real mutation revisions; existing format-version constants do not qualify |
| Stable request identity and reconciliation | Handles retries and unknown outcomes without blind duplicate creates | No promise of provider idempotency without documented support or proven reconciliation |
| Thin MCP projection | Adds AI transport over admitted operations | Names, result mapping, caller authorization and session targeting still need design |

These are recommendations drawn from established patterns, not a recommendation to install a framework.

Fowler's [CQRS discussion](https://martinfowler.com/bliki/CQRS.html) describes distinct read/write models and cautions about added complexity. Apply the separation of responsibilities here without adopting its larger infrastructure.

[OpenAPI 3.1.1](https://spec.openapis.org/oas/v3.1.1.html#operation-object) provides operation IDs, parameters, schemas and declared access requirements. Use such specifications as reviewed input to descriptors/scaffolding; runtime authority remains with Panel-Base's hosts.

[HTTP Semantics, If-Match](https://www.rfc-editor.org/rfc/rfc9110.html#name-if-match) describes conditional updates that prevent lost changes. A corresponding local command precondition needs a real per-target revision.

AWS's [Making retries safe with idempotent APIs](https://d1.awsstatic.com/builderslibrary/pdfs/making-retries-safe-with-idempotent-apis-malcolm-featonby.pdf) explains explicit request identity and duplicate handling. It supports designing an intent/recovery contract, not assuming every eBay method accepts an idempotency key.

The [MCP tools specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) describes discoverable schemas, tool-name disambiguation and execution-error results. An eventual bridge must translate existing error envelopes and command outcomes rather than serialize every fulfilled promise as success.

## Revised solution

### One discoverable surface, existing execution owners

~~~mermaid
flowchart TD
  UI[Panels and forms] --> View[Scoped discovery projection]
  AI[AI transport] --> View
  Definitions[Authoritative descriptors] --> View
  State[Host status and live snapshots] --> View
  UI --> Dispatch[Explicit target and permitted operation]
  AI --> Dispatch
  Dispatch --> Workspace[Bound workspace host commands]
  Dispatch --> Service[Existing connector service]
  Workspace --> Mounted[Existing UI and workspace controllers]
  Service --> Domain[Existing application services and provider adapters]
~~~

The diagram describes proposed composition. Dispatch is a boundary responsibility, not a request for a new universal router class.

### Keep three kinds of data distinct

1. **Definition:** operation identity, title, schemas, effects and implementation contract. Developer-maintained initially is the recommendation.
2. **Binding and status:** selected host/account, verified caller grants, enablement, setup facts, connection/instance revision and checked time. Owned by the appropriate host.
3. **Invocation outcome:** command identity, target, validated result, persistence status and any uncertain remote outcome. Sensitive contents and retention remain scoped by the host.

The discovery view joins these when permitted. Executable descriptors are derived from the existing authoritative registrations. Optional reference-only catalog records are visibly non-callable and never weaken registration checks.

### Make extension predictable without promising zero code

For an additional operation within an already connected provider:

- Add its authoritative descriptor, validators and trusted implementation in the provider's existing ownership structure.
- Add contract and failure/recovery cases; register it through the existing operation dispatcher.
- Derive table/form/AI metadata automatically from that registration.
- Keep existing routes and consumers unchanged where the established interface fits.
- Explicitly account for any new scope, approval rule or persistence behavior instead of hiding that change in metadata.

Co-locate declarations and validation/handler references where practical, without importing server code or credentials into browser/core modules. Do not choose new file layout or registry types before reuse review.

Adding the first provider is different: identity verification, account enrollment, credential lifecycle and provider-specific setup remain real work. The registry makes that work discoverable and reusable; it does not eliminate it.

## Better delivery sequence and gates

| Step | Bounded work | Evidence before proceeding |
|---|---|---|
| 0. Agree the command/discovery boundaries | Reconcile this review with CREG, WAPI, connector and marketplace owners; resolve priority and editability decisions | One definition owner per executable operation; explicit status/target/outcome semantics; no conflicting public contracts |
| 1. Prove scoped connector discovery | Project existing Shopify/Whatnot registrations and current scoped metadata through one read-only view | UI/descriptors agree; disconnected/disabled/unknown states are honest; no credentials, provider probing on render or new writes |
| 2. Prove one eBay read path | Add the required first-account lifecycle through the existing connection owner; inspect actual seller/listing prerequisites | Real authorized account/required scopes and one bounded provider read verified; fixtures distinguished from live evidence |
| 3. Complete one listing workflow | Preparation, review-bound publication, saved remote IDs and restart/timeout reconciliation for one provider | Failure/restart/revocation scenarios pass before deliberate live publication acceptance; no background multi-provider sync required |
| 4. Measure the next operation | Add another needed operation through the same registration/dispatch path | Record touched files and duplicated metadata; table and caller integration derive automatically; behavior-specific validation remains explicit |
| WAPI track, independently prioritized | Scoped live snapshot plus one or two host commands extracted from existing UI actions | Browser parity, storage failures, stale target/revision, disposal and private-state boundaries verified |
| MCP, when an intended client needs it | Thin projection over the bounded surfaces that already work | Qualified identities, actual caller/target binding, schema/result/error parity and safe write outcomes demonstrated |

This is the recommended sequence for the owner's stated eBay goal, not a new authorization to connect accounts or publish. If the owner prioritizes WAPI instead, run its bounded track first; do not require all three surfaces before useful delivery.

WAPI's comparison against the connector idea is addressed here. If “the other API plan” in its existing work row refers to additional material beyond that idea, it still needs reconciliation before implementation.

### Acceptance cases that can falsify the revised design

- Two providers expose the same local operation name; the caller still reaches exactly the intended provider/account.
- A custom space exists only in the live host; catalog and live-state results identify their scope correctly.
- Storage fails or a layout switch rejects; UI and command results agree and do not claim durable success.
- A target changes between preview and Apply; the command rejects stale state.
- A connection or permission changes after discovery; invocation rechecks it.
- A provider accepts publication but the response is lost; recovery reconciles or reports unknown without blind replay.
- A listed operation is documented but unimplemented; it never becomes callable.
- Schema/form validation and executor validation reject the same invalid inputs.
- A user signs out or a workspace instance closes; private cached status and stale command bindings are unusable.
- A second needed operation is added without new custom routes or separately hand-written table/AI definitions.

## Decisions still owned by the user

The review recommends, but does not silently settle: developer-maintained versus user-editable definitions; the initial host/account ownership model for eBay; which WAPI commands may persist or reset saved state; who can enable operations; and the priority between WAPI and the eBay workflow.

Existing one-account-per-provider-per-workspace behavior remains the baseline. Supporting multiple accounts, arbitrary user scripts, a universal request language, workflow execution infrastructure or a single combined MCP server would each need its own justified scope.

Next concrete action: agree the bounded discovery/target/outcome contract, then implement the read-only existing-connector projection. Any reusable source or registry changes retain revision-bound reuse evidence and independent architecture review. This review is evidence for that discussion, not independent approval.

