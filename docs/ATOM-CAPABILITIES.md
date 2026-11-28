# Atom capability bridge (first implementation)

Inherits [PANELBASE.md](../PANELBASE.md) and [ARCHITECTURE.md](ARCHITECTURE.md). Owns capability discovery and explicitly registered operation contracts; actual catalog definitions and host admission remain in code.

PanelBase atoms already have usable public APIs. This module gives **explicitly registered instances** a common operation contract, so a human-facing panel, a local agent or a future MCP server can discover the **same underlying capabilities** without copying their behavior.

This is **not yet an MCP server, a remote bridge, an Agent Guild connection, or a blanket control API for all 194 catalog items**. It is an opt-in in-process registry with three working adapter types. Keep the engine, adapter and face separately reusable.

## Ownership

- `dist/core/atom-capabilities.js`: `AtomCapabilityRegistry`, registration, authorized discovery and invocation; uses `connectorDefinition` and `connectorData` from the existing connector layer.
- `dist/platform/atom-capability-adapters.js`: adapters for an explicitly chosen native field, an app-backed display value, and a BasePanel-compatible panel/flyout instance. No DOM crawling, global selector assumptions, secrets or cross-app state.
- Application host: owns which atom instances are registered, stable IDs, trusted principal, write policy, auth, persistence and disposal.
- `server/connectors.mjs`: existing trusted remote execution boundary. A later bridge must integrate with this or an equivalent authorized host. Do **not** accept client-provided principal or permissions as proof.
- MCP: future transport projecting permitted operation descriptors and forwarding calls to that same trusted execution path. MCP tools cannot grant permissions by listing themselves.

## Application example

```js
import { AtomCapabilityRegistry } from './dist/core/atom-capabilities.js';
import { registerNativeField, registerPanelInstance, registerDisplayValue }
  from './dist/platform/atom-capability-adapters.js';

// Demo-only principal check. Real service hosts must authenticate requests.
const registry = new AtomCapabilityRegistry({
  allowWrites: true,
  authorize: async ({ principal, instanceId, operation, effect }) =>
    principal === 'trusted-workspace-editor' &&
    instanceId.startsWith('workspace/') &&
    ['read','write'].includes(effect)
});

const unregisterField = registerNativeField(registry,{
  id:'workspace/title',
  control:document.querySelector('#project-title')
});
const unregisterPanel = registerPanelInstance(registry,{
  id:'workspace/search_panel',
  panel:document.querySelector('#search-panel')
});
let count=0;
const unregisterCount = registerDisplayValue(registry,{
  id:'workspace/count',
  read:()=>count,
  update:next=>{ count=next; renderCount(count); }
});

// Discovery and operations share authorization. No direct DOM guessing.
const available=await registry.list('trusted-workspace-editor');
const state=await registry.invoke({
  instanceId:'workspace/search_panel',operation:'read_state',input:{}
},'trusted-workspace-editor');
await registry.invoke({
  instanceId:'workspace/search_panel',operation:'open',input:{}
},'trusted-workspace-editor');

// Must unregister before unmount/dispose.
unregisterField(); unregisterPanel(); unregisterCount();
```

**Real app code must not use the example hard-coded identity as authentication.** If your UI allows controls to be edited by their human user, that does not imply an untrusted AI or web client may edit them. A trusted host must authenticate, authorize each operation, and enable writes explicitly. Separate UI-local authorization from network/API authorization.

## First operation families

| Adapter | Read | Write (explicit host enablement required) |
|---|---|---|
| Native field | `read_state` | `set_value` with native validation and input/change events |
| Display source | `read_state` | `set_value` through the owning app's update callback |
| BasePanel/flyout | `read_state` | `open`, `close`, `dock` |

Native field registration excludes password, file, hidden, unsupported inputs and multi-selects. Native field writes do not implement application persistence. A display value changes only if its application-owned update callback changes the source; this prevents cosmetic text changes masquerading as real updates. Panel actions invoke existing panel APIs rather than rewriting geometry or state.

Each operation has an input and output schema for discovery plus mandatory runtime validators. Registering a capability does **not** automatically grant it. `list` filters unauthorized actions, writes are disabled by default, and `invoke` validates a copied JSON input, checks permission before execution, and checks permission again before returning output. Once a write has begun, late revocation cannot retroactively undo side effects. Remote adapters need their own deadlines, idempotency and replay policies.

## Expansion path

1. Wrap one live instance of each family in an application fixture and run browser behavior tests alongside `npm run check` and `npm test`.
2. Extend registration by the **existing seven kit layers** using actual operations: layout, inputs, overlays, display, charts, workspace, effects and presets. Keep native no-op or purely decorative atoms read-only unless an owner provides a meaningful state mutation.
3. Build the trusted host projection to `ConnectorService` and expose authenticated API operations. Do not expose arbitrary DOM editing.
4. Add an MCP transport over the same host executor and verify that the PanelBase UI and an authorized MCP client produce equivalent outcomes.
5. Connect Agent Guild's Resolver as an authorized client: discover, request permission, invoke, independently verify and record Workshop evidence.
6. Let PanelBase render Guild workers, tickets, debriefs and XP through that separate Guild service. Neither project imports the other's internal code.

This file is the registry contract, not evidence that the later connections are already operating.

## Verification

`tests/atom-capabilities.test.mjs` covers explicit discovery, read/write policy, denied principals, native events, invalid edits, sensitive field exclusions, display source update, panel actions, lifecycle disposal and permission revocation. Real browser and remote transport acceptance tests remain outstanding.


## Local Merchant acceptance face (this branch)

Open Merchant's Square at `http://127.0.0.1:4173/merchant.html` on this branch and sign in to an authorized workspace. Choose **Tools → Atom capability lab**. This is an in-browser diagnostic face, not an MCP endpoint or remote API.

- **Discover capabilities**: lists the three explicitly registered local instances and permitted operations.
- **Read Paid each**: reads the existing input's native value; does not write it or save inventory. The input is registered only if its existing intake form is currently mounted.
- **Read inventory count**: reads the connected catalog source's loaded row count and phase, never the item records.
- **Read Item Viewer**: inspects the existing `base-panel` instance.
- **Open / Close Item Viewer**: invokes that panel's real `restore()` and `close()` APIs; these are the only allowed lab mutations.

The lab requires a current selected workspace and is disposed on sign-out and workspace teardown. No network endpoint, token, file or product state is exposed. A browser-side identity is strictly demonstration-only and cannot authorize a remote caller; a server must independently authenticate and authorize a future MCP transport.

The existing `npm test` suite verifies the capability registry with non-browser fixtures. **Browser inspection and end-to-end acceptance remain manual** until an automated browser test is added. No changes are published simply by opening or testing the lab.


### Compact inspector presentation

The local Merchant face now organizes capabilities into small groups with **icon + text action controls** and reusable PanelBase tooltips. Hovering or focusing an action explains its exact effect and whether it changes state; the bounded result area shows one requested outcome rather than a huge initial JSON document. The discover action can list all permitted operations on demand. Buttons remain keyboard-focusable with accessible labels, and tooltip listeners are disposed when the lab refreshes or the workspace is torn down. No permissions or data behavior change with this visual refinement.


## PanelBase Capability Explorer

The standalone PanelBase face at `/capability-explorer.html` browses all `CHECKLIST` entries (194 across seven layers) plus the additive `EXTENSIONS`. It is served by `npm run start:base` at port 4174 and linked from `/library.html`. Search across names, groups, layer labels, source paths and extension descriptions, or filter by layer. The detail view shows source ownership, implementation status, and explicit lack of MCP connection.

The three Merchant examples are presented separately from the 194-entry component catalog because **a component type is not an active instance or an authorized remote capability**. Their actual current permissions still come from the Merchant lab's trusted local policy. Neither the catalog nor the Explorer adds write permission, creates a remote service, or imports Merchant business logic into the PanelBase kit. Later integrations should project *live, authorized instances* through a separate scoped executor and transport; never promote this catalog into arbitrary DOM control.

Run `node --test tests/capability-explorer.test.mjs` and `npm run check`, then inspect the page in a browser. Browser behavior and end-to-end MCP remain unverified.

## Shared discovery (Phase 2 candidate)

The existing catalog projection now attaches explicit search aliases to canonical IDs. Search accepts IDs, names, aliases, source paths and multiword exact tokens, ranks exact ID/name/alias above partial matches and retains catalog order for ties. Empty browser searches preserve original order. Both existing Explorer faces use the same filter. `resolveCapabilities(query,{layer,limit,installable})` returns bounded candidates, exact-ID/ambiguous/no-match status, reference paths, and optional host admission metadata supplied by the caller. A no-match is not evidence of a missing capability. A match is not permission or proof of installability. For the public embed the caller can supply the actual `INSTALLABLE` list from manifest.js; `not_listed` does not exclude composed record dependencies. The catalog neither imports the embed runtime nor duplicates that policy. The local CLI below uses this API; MCP remains deferred. Browser and full execution pending.

## Local developer interface (Phase 5 candidate)

Run `node scripts/capabilities.mjs search "deck builder" --limit 3`, `node scripts/capabilities.mjs inspect workspace-panels-3 --host embed`, or `node scripts/capabilities.mjs refs extension-collection-builder`. Output is JSON (except help), with invalid requests reported on stderr and nonzero exit. No-match remains a successful search result, not a gap decision. Host metadata is optional; only the real public embed admission projection is currently supported. The CLI reads the shared catalog and existing manifest policy, not another registry; it does not read referenced file contents, execute capabilities, mount features, access accounts or grant permission. The existing Explorer displays canonical IDs and the same repository reference paths as text, with no assumption that private docs are served by the public site. The workspace search already shares filterCapabilities. CLI process tests authored; fresh execution and browser verification pending. MCP remains deferred.
