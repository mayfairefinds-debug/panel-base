# Service connectors

Inherits [PANELBASE.md](../PANELBASE.md) and [ARCHITECTURE.md](ARCHITECTURE.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

Registry-driven connector idea (December 21, 2026): [original conversation and idea brief](REGISTRY-DRIVEN-CONNECTORS.md) records the owner's proposal to discover, select and reuse API operations through registry-backed tables, queries, UI and AI. This is a documentation-only proposal under PROVIDER, reusing the existing registry and connector boundaries; operation editing, persistence and enable/disable semantics remain open. It adds no runtime operation or account access.

The [code-grounded design review](REGISTRY-CONNECTOR-DESIGN-REVIEW.md) refines that proposal: derive scoped discovery from authoritative definitions and host state, retain existing execution/domain owners, keep WAPI independently scoped, and prove write recovery before publication. It records findings and proposed gates, not a changed connector contract or architecture admission.

Connector discovery projection (Step 1 implemented): [`dist/core/connector-discovery.js`](../dist/core/connector-discovery.js) provides `projectConnectors`, `searchOperations` and `projectedTools` — pure read-only functions that join authoritative definitions with host status. `projectedTools` derives AI descriptors through the same `connectorTools` path the executor uses, ensuring UI/descriptor agreement. No credentials, provider probing or writes. See [verification](STATUS.md#connector-discovery-projection-step-01--2026-12-21).

Business-first discovery (initial 2026-11-24, refreshed UC-20 audit 2026-11-28): [Pinterest access, baseline and experiment](MARKETING-DISCOVERY.md) and [capability findings](marketing-capabilities.json) record existing connected-tool observations and untested provider documentation. They add no runtime operations or permissions to this connector registry. Explore actual accounts before implementing marketing adapters; no paid connector or new MCP server is authorized.

Merchant marketplace direction: [Universal marketplace architecture](MARKETPLACE-ARCHITECTURE.md) supersedes Etsy-specific plans. Build capability-based adapters on this boundary; central application services own inventory, approval, pricing, reservations and durable synchronization. This target is not yet implemented; current behavior below remains the migration baseline.

The first Merchant manager is now implemented in `server/merchant/marketplace-manager.mjs`. Browser approval uses `/api/merchant/marketplaces/publication-preview` and `/publish`; the existing Shopify connector routes remain available for catalog/editor callers. `/api/merchant/marketplaces` returns scoped metadata and effective personal publishing rules. Server-owned Auth/workspace bindings and current membership checks apply to each route. Preview and publish bind product version, classification/rules, connection identity/revision and the original provider plan; changed plans fail before a write. The Shopify wrapper forwards the original exact plan/version through its existing dispatcher and Edge publisher. Unsupported manager operations return `UNSUPPORTED`. Existing Shopify channel selections remain inside the Shopify plan, distinct from central connector choices.

The application registry currently wraps Shopify `createListing` and Whatnot `getShows`; it does not advertise unimplemented operations just because a provider's API might support them. Other existing Shopify catalog/edit operations retain their original endpoints. A new adapter can be registered without changing the manager's classification or approval logic, as verified with fixture adapters. This is not runtime loading of untrusted plugins. An explicit unavailable product destination fails visibly; unavailable default destinations are reported as skipped. Connected but unimplemented publishing is unsupported. Multi-provider publication returns a worker-required failure before any dispatch; durable fan-out, Etsy, central inventory, reservations and order reconciliation remain pending. [Setup and handoff](ETSY-SETUP.md).

## Intent and current scope

A service connector is an integration with an external app, distinct from the canvas's decorative lines between panels. A program can connect social tools, inventory services, databases or other applications through a provider adapter. UI and AI use the same operation definitions and executor; authentication and business logic are not duplicated for each caller.

The reusable layer supplies provider-neutral definitions and a trusted server dispatcher. Merchant’s Square now registers its Shopify adapter through that same dispatcher at `/api/merchant/connectors/shopify` and its read-only Whatnot shows adapter at `/api/merchant/connectors/whatnot`; inventory/catalog/publishing code remains application-owned. Merchant’s Square has workspace-owned encrypted Shopify credentials and Whatnot PAT entry in **API & connectors**; owner/admin management and service-only credential access are documented in [WORKSPACE-CONNECTIONS.md](WORKSPACE-CONNECTIONS.md). General public-app OAuth and AI/MCP transport are not implemented. The static panel kit remains usable independently. Read [INVENTORY.md](INVENTORY.md) for the concrete adapter and verification limits.

## Ownership and dependency direction

- `dist/core/connectors.js`: copied data-only connector and operation definitions; tool descriptors. No network, accounts, storage or DOM.
- `server/connectors.mjs`: trusted host execution boundary. Explicit host enablement, authorization, input/output validation, adapter dispatch, deadlines and cancellation. Not served to browsers; the Merchant host routes authenticated operations through its application adapter.
- Provider adapters: injected trusted server code implementing the declared operations, using their own provider-specific credentials, APIs and validation. A regular API and an MCP-backed service fit the same adapter interface.
- Browser client/panels: show permitted connections and invoke operations through an authenticated host endpoint. Panels render data; they never own provider tokens.
- Future AI transport: expose permitted tool descriptors and forward calls into that same executor. A descriptor alone is not a working MCP transport or proof that a model is connected.

## Trigger, result and invariants

Trigger: UI or AI requests `{connectionId, operation, input}`. Expected result: validated plain JSON from a registered operation, or a typed failure without silently reporting success.

1. No enabled providers by default. The host passes an allowlist. Write operations are independently disabled unless the host explicitly enables writes.
2. The host authenticates the request before calling this service. `principal` is supplied by trusted server code, never accepted from a browser or model as proof of identity.
3. The injected authorizer resolves `connectionId` for that principal on every invocation and returns a trusted `{connectorId, allowedOperations}` grant. It must enforce owner/tenant isolation and reject disconnected/revoked connections. This dispatcher does not implement accounts or treat client flags as authorization.
4. Dispatch uses only that trusted connector identity. Unknown or disabled connectors/operations fail before provider code runs. AI tools are filtered by the same grant and host write policy.
5. Each operation implementation has required input/output validators and one `execute`. Validators must return exactly `true` for valid data and enforce the published schemas. No schema-validation dependency is implied or silently approximated.
6. Inputs are copied and frozen before asynchronous work. Outputs are copied/frozen plain JSON. Nested cycles, executable/exotic values, nonfinite numbers, excessive nesting and oversized JSON are rejected. Provider adapters must explicitly select safe output fields; generic copying cannot detect every secret.
7. Authorization is checked again immediately before adapter execution, after asynchronous validation, and before releasing its output. A changed connector or removed operation denies execution. This catches revocation while waiting; external services still enforce their own access controls.
8. Every invocation has a bounded deadline and optional caller cancellation, including authorization/validation waits. The signal reaches provider code. A timed-out/canceled write can already have reached the provider: it is not rolled back and is never retried automatically. Real write adapters need provider-supported idempotency and reconciliation.
9. Adapter errors become safe public failures; raw provider errors can contain credentials. No inputs, outputs or tokens are automatically logged or persisted.

## Definition and adapter API

```js
const definition = connectorDefinition({
  id: 'example', title: 'Example service',
  operations: [{
    id: 'list_items', title: 'List items', description: 'Read a bounded page of items',
    effect: 'read',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    outputSchema: { type: 'object', properties: { items: { type: 'array' } } },
  }],
});

const service = new ConnectorService({
  registrations: [{ definition, operations: {
    list_items: {
      validateInput: provider.validateListInput,
      execute: provider.listItems,
      validateOutput: provider.validateListOutput,
    },
  } }],
  enabled: ['example'], // Omit to disable every provider.
  authorize: host.resolveAuthorizedConnection, // Required; no permissive fallback.
});

// Host supplies its verified principal. Both UI and AI requests call this path.
await service.invoke({ connectionId, operation: 'list_items', input: {} }, principal, { signal });
const tools = await service.tools(connectionId, principal, { signal });
```

`execute({connectionId, principal, operation, input, signal})` is trusted provider code. It obtains credentials privately through its own injected server-side account/vault service, bound to the same verified connection and principal. There are no credentials in the definition, browser state or tool arguments. `tools()` returns operation IDs as names, with title, description, schemas and read-only hints; its list is scoped to one connection, so an AI host binds calls to that connection server-side. It is an internal descriptor projection, not an MCP implementation.

The host chooses authorization and approval policy for writes. A successful login does not automatically authorize every operation, AI access, public access, or transfer of an owner's connection to a visitor. Tool descriptions and read-only hints are display metadata, never a replacement for server checks.

## Manual connection and AI use

The eventual manual path is Choose service → Connect → redirect to that provider's authorization page → user signs in there and grants scopes → server validates callback → connection appears. Never collect a provider password in a panel. Merely visiting a link or being signed in on another website does not connect it. Providers without an integration API or suitable authorization flow cannot be made universally connectable by a generic link.

For AI, the host discovers allowed operations from the same service and invokes the same handler. Provider adapters may use REST, GraphQL, MCP or an explicit local adapter. There is no second provider implementation for AI. Untrusted content returned by a provider is data, not instructions that can change authorization.

OAuth adapters should use current provider documentation and authorization-code flows with PKCE, redirect binding, state/issuer validation, appropriately scoped/audience-bound tokens, refresh/revocation handling and private credential storage. MCP HTTP authorization is a separate transport concern; do not pass an unrelated provider's token through as the MCP client's token.

References checked 2026-11-12: [OAuth security BCP, RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html), [MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), [MCP tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools). The implementation is original.

## Before a real account adapter

Choose the first service, personal-local versus hosted mode, authenticated identity source, private credential storage, user versus explicitly shared workspace ownership, disconnect/revocation and retention policy. For personal use these can be small. Hosted programs must enforce ownership on the server. Public-facing programs do not expose connector enrollment or existing owner connections unless the host explicitly implements and enables it. UI visibility alone cannot enforce this.

This foundation makes no account or storage choice and collects no visitor credentials. No marketplace, public onboarding, automatic account discovery, multi-tenant database or universal login layer is added in advance.

## Verification

`tests/connectors.test.mjs` uses explicitly labeled in-memory fixture providers and an injected fixture authorizer, not simulated production authentication. It checks default denial, UI/tool parity, two-owner isolation, disabled writes, input/output validation, mutation isolation, revocation during async validation, cancellation/deadlines, unknown operations, prototype names and safe failures. Existing layer tests cover the pure definition module. No real provider or OAuth flow has been verified.

UC-20 source/access audit completed for available sources: MARKETING-DISCOVERY.md records refreshed Metricool/Shopify reads, revised historical/null data, actual public product readiness and pending direct Pinterest Ads access. Existing ConnectorService and business/display configurations remain the reuse path; no marketing operation, credential flow, adapter, dashboard or new registry is implemented. Both budget proposals remain unapproved. See SPINE.md for current task/evidence.
