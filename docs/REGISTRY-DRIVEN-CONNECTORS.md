# Registry-driven connectors for Panel-Base

## Original conversation

### Owner’s original prompt — verbatim

> for panel base im like redesigning it, well like just the registry, but like its all registry, idk can you get quick notes on it to get the idea. the idea I just had was like, why are connectors gay to build. cuz im doing it again. but im like but i just solved all this shit with registry for something slightly different. and I thought. apis are just a list of functions basically. use some not the others, might need to one day but then thats like go into code and add it.. where in the specific spot for the one thing? now thats a specifically gay connector. so. with this registry shit its like kinda based around registry. but I was thinking for panel-base, we have connectors and were building them as we went. I can keep doing this but then it like slows down what i am doing during the time and usually i have to come back to add something. But then I thought, what if connectors were like a registry based thing. like right now I want to  post ebay products(computers). checked for mcp to post but can publish. 3rd party can but prob money or bad. souse panel-base you said and im like yea, it is all there.(because otherwise im setting up a bnch of ebay stuff so might as well do this). but there was a weird hoop where it was like do this to use mcp to api. and im like this is so dumb it always wants X connector to X site to get access to X which is always an api. so tell me what you think of this: you just build the specific connector you need in panel base with registry and can add or remove from it when needed and thats like show a list in a table set it up quick, easy queries, ai can see it all. and its not like idk maybe the weirdness can come out of that

### Assistant’s original response — verbatim

> **Yes—I think you’ve identified a useful next step for Panel-Base: make connectors something you assemble and inspect through the registry.** Then adding a capability has a predictable place, instead of becoming another hunt through integration code.
>
> I checked the current redesign. Your [registry loader](/home/finds/Projects/merchants-square/panel-base/dist/registry/loader.js) already supports entries, IDs, search, tags and filtering. Tools and spaces use it. The existing [connector system](/home/finds/Projects/merchants-square/panel-base/docs/CONNECTORS.md) already defines operations and shares execution between UI and AI. Those are two pieces of this idea already present.
>
> What you’re proposing connects them into a usable workflow:
>
> **Connect account → browse available operations → enable what you need → use them in tables, panels, queries or AI.**
>
> For example, the registry could show:
>
> | Operation | Inputs | Effect | Availability |
> |---|---|---|---|
> | Get inventory | Filters, page | Read | Ready |
> | Create offer | Product, price, policies | Write | Ready |
> | Publish offer | Offer ID | Write | Needs setup |
> | Update quantity | SKU, quantity | Write | Disabled |
>
> Each entry would describe its inputs, outputs, account requirements and implementation. The table, generated input form and AI tool description could all come from that same definition.
>
> **The biggest payoff is making the operation the reusable unit.** You connect eBay once, then add or enable operations as needed. A computer-listing panel uses those operations; another panel can use the same ones later. You don’t build a separate integration for every task.
>
> There is still some provider-specific work. Ordinary API requests could use shared request handling plus registry configuration. Unusual uploads, pagination or multi-step actions may need a small handler referenced by the entry. Adding an entirely unsupported operation can still require code—but it gets one obvious home.
>
> And the registry should distinguish **documented, implemented, connected, enabled and verified**. Otherwise it becomes a convincing list of things that don’t actually work.
>
> For your eBay example, publishing involves inventory items, offers, and required location/policy information. The registry could expose those operations individually and also offer a reusable “prepare listing” workflow over them. That sequence is documented in [eBay’s listing flow](https://developer.ebay.com/api-docs/sell/static/inventory/inventory-item-to-offer.html).
>
> MCP can then be an optional way for an AI to access those registered operations. Panel-Base can call the provider API directly through its existing server executor.
>
> **My take: extend the current registry and connector boundary in this direction.** The useful promise is: *one place to discover, configure, extend and invoke capabilities—and every consumer uses the same definition.*

## Idea brief

Recorded December 21, 2026. Status: **idea, documentation only**. The conversation above is preserved as originally written; examples there describe a possible interface, not verified operation availability.

### Revised direction after code and design review

The [design review and revised solution](REGISTRY-CONNECTOR-DESIGN-REVIEW.md) records the owner's supplied Claude review, current-code findings, ten local probes, established approaches and delivery gates. It refines the initial brief below:

- Build a scoped discovery projection over authoritative definitions and host state; avoid duplicate operation definitions or a universal execution engine.
- Distinguish shipped catalog entries from live custom spaces, mounted instances and account eligibility. Recheck permissions at invocation.
- Keep workspace commands and external connector execution with their existing host owners. WAPI is independent of the eBay workflow; a combined MCP server is optional.
- Prove discovery using existing connectors, then one eBay read and a complete review/publication/recovery path. Exact endpoint count follows actual listing requirements.
- Require typed command outcomes, explicit targets and real mutation revisions; remote writes also need stable identity and reconciliation of unknown outcomes.

These are design recommendations, not new runtime behavior or settled user-data/permission decisions. The original conversation remains unchanged.

### The problem

Building a connector interrupts the task that required it. You need one API function now, wire it into a specific integration, then return later to find the right place to add the next function. UI, AI and different applications can end up needing separate wiring for the same underlying operation.

Panel-Base is already organizing tools and spaces as discoverable registry entries. Apply that approach to service capabilities: make a connector an account connection plus a discoverable set of operations that can be selected and reused.

### The proposed experience

**Choose a service → connect an account → search its operations → enable the needed subset → use those operations in a tool, table, query or AI task.**

The connector view should make it easy to answer:

- What can this service do, and what is actually implemented here?
- Which account will the operation use?
- What inputs does it need, and what will it return?
- Can I use it now? If not, what setup is missing?
- Where do I add the next operation when I need it?

An operation should have one predictable definition and implementation location. Adding another operation should extend the connector without requiring changes throughout every panel or AI integration that consumes it.

### What belongs in an operation entry

These are proposed information needs, not an approved schema.

| Information | Purpose |
|---|---|
| Stable operation ID, provider, title and description | Find and reference the operation consistently |
| Input and output schemas | Describe arguments, validate calls and render suitable controls/results |
| Read/write effect and required scopes | Explain what a call does and what access it needs |
| Trusted handler reference or supported request configuration | Connect the definition to execution |
| Provider API version and documentation | Keep implementation and reference material traceable |
| Implementation and verification evidence | Distinguish a documented API method from a working integration |

Account connection, granted permissions and enabled operations are separate host-owned state. The registry view can combine those facts for the current user without putting credentials in public metadata.

The table and AI discovery should derive from the same definitions. AI can search a broader catalog, then load details for the relevant operations; every callable result must still respect the account’s actual permissions.

### How this fits the existing system

| Existing owner | Role in the proposal |
|---|---|
| [Registry and query API](REGISTRY.md) | Reuse discovery patterns, stable entries, search and filtering |
| [Connector definitions](../dist/core/connectors.js) | Retain operation schemas and read/write descriptions as authoritative operation definitions |
| [ConnectorService](../server/connectors.mjs) | Retain the trusted execution boundary, authorization, validation and bounded calls |
| Provider adapters | Implement provider-specific behavior and obtain credentials privately |
| [Marketplace manager](MARKETPLACE-ARCHITECTURE.md) | Retain Merchant publication policy, approval and provider routing |
| Panels and future AI transport | Consume the permitted definitions and invoke the same execution path |

The generic registry is currently read-only discovery metadata. It does not execute operations or automatically create an editable connector builder. Extending its discovery surface should avoid duplicating connector definitions or moving network execution into core.

Tools and spaces retain their own contracts. A service operation does not need to become a panel or replace the tool/space schemas to be discoverable through the same approach.

### Configuration and code

Routine requests may be expressible through shared request handling and validated configuration: method, provider path, parameter mapping and result mapping. Provider-specific pagination, uploads, asynchronous jobs and unusual workflows may still need small trusted handlers.

Registering metadata alone does not implement a new API capability. The improvement is a consistent place to add it, shared request machinery where useful, and immediate reuse by consumers once admitted.

“Add or remove” also needs a precise meaning before implementation. Selecting operations for a workspace, disabling their execution, disconnecting an account and deleting an implementation are different actions. Hiding a row must not be treated as revoking permission.

### Concrete first use case: list computers on eBay

Use the owner’s immediate computer-listing task to prove the approach. A proposed initial set could cover reading required setup, creating/updating an inventory item, creating an offer, publishing an offer and checking the resulting listing.

eBay’s [inventory-item-to-offer guide](https://developer.ebay.com/api-docs/sell/static/inventory/inventory-item-to-offer.html) describes the inventory item → offer → publication sequence and required seller setup. Actual account access and live publishing have not been verified by this document.

A “prepare listing” action could compose the required operations while showing missing fields and setup. Publication remains a deliberate action through existing host approval rules. Later inventory or price tools could reuse those same operations.

MCP is an optional transport for exposing admitted operations to an AI client. Direct API execution can serve Panel-Base’s own UI without requiring an MCP intermediary.

### What success would look like

The first implementation should demonstrate that:

1. A person can find an operation, understand its inputs and see whether the selected account can use it.
2. A UI action and an AI-facing descriptor reference the same operation definition and execution path.
3. A second operation can be added in its owning location and discovered without bespoke changes to every consumer.
4. Unsupported, disconnected, disabled and unverified capabilities are visibly distinct.
5. Existing connector callers and marketplace approval behavior continue to work.

### Open decisions and next step

Before implementation, resolve whether operation definitions remain developer-maintained or can be edited in a UI; which request shapes shared configuration should support; how definitions and connection settings are persisted/versioned; and what disabling an operation means for existing tools and pending work.

The next step is a bounded design/reuse review of one provider and a small operation set, using the existing registry and connector owners. Any reusable source or registry changes follow the existing independent architecture review process. This document records the idea; it does not select a final schema or authorize account changes, publication or a new execution engine.

