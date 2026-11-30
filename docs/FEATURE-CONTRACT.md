# PanelBase Feature Contract v0 — trusted local features

Inherits [PANELBASE.md](../PANELBASE.md) and [ARCHITECTURE.md](ARCHITECTURE.md). Owns trusted local feature definitions, factories, admission and lifecycle, not general composition or public website installation.

PanelBase is the UI host. An independent feature owns its functionality and state. Agent Guild may eventually call its registered operations through a trusted MCP transport, but **Guild does not own PanelBase composition**.

This first implementation provides a standard manifest, trusted factory installation, mount/unmount lifecycle, permission admission, and registration in the existing AtomCapabilityRegistry. It uses actual BasePanel elements and works within an existing PanelWorkspace.

## Current capabilities and boundaries

| Concern | Status |
| --- | --- |
| 194 original catalog entries plus extensions | Existing PanelBase inventory; not auto-converted into features |
| Register and invoke approved atom instances | Existing local AtomCapabilityRegistry |
| Typed feature metadata, versions, allowed permissions, preferred panel placement | This feature contract |
| Install a trusted feature factory and mount/unmount it in a real panel | This feature host |
| Feature actions and panel open/close discovered through the same registry | This feature host |
| Groups, tabs, positioning, layout snapshots and some saved layouts | Existing PanelWorkspace / CanvasWorkspace |
| Full user-authored arrangement packaging, versioned feature dependencies and reusable installable bundles | **Not implemented yet** |
| Untrusted third-party code isolation, runtime import from arbitrary files, signed packages | **Not implemented** |
| Remote/MCP endpoint, Agent Guild connection, remote authentication | **Not implemented** |

## Developer contract

A feature has a namespaced ID, major.minor.patch version, an informational relative entry path, permissions, a view preference, and existing PanelBase connector operations with input and output schemas.

```js
const manifest = {
  id:'example.counter',
  version:'1.0.0',
  title:'Counter example',
  entry:'./trusted-counter.js',
  permissions:[],
  view:{preferred:'floating',minimumWidth:320,minimumHeight:240},
  operations:[{
    id:'read_state',title:'Read count',description:'Return the current count',
    effect:'read',
    inputSchema:{type:'object',properties:{},additionalProperties:false},
    outputSchema:{type:'object',properties:{count:{type:'integer'}},
      required:['count'],additionalProperties:false}
  }]
};
```

The `entry` path is **metadata, not code-loading authority**. The trusted host calls `host.install(manifest, factory)` with a factory it already imported or reviewed. No `eval`, arbitrary dynamic import, or URL execution occurs.

```js
import {FeatureHost,AtomCapabilityRegistry} from './components.js';
const registry=new AtomCapabilityRegistry({
  allowWrites:false,
  authorize:({principal,effect})=>principal==='local-owner'&&effect==='read'
});
const host=new FeatureHost({
  root:workspaceOwnerElement,registry,
  grantPermissions:async ({feature,permissions})=>
    feature.id==='example.counter'&&permissions.length===0
});
const uninstall=host.install(manifest, ({settings,manifest,panel})=>{
 let count=0;
 const node=document.createElement('output');
 node.textContent=String(count);
 return {node,actions:{
   read_state:{
     validateInput:value=>Object.keys(value).length===0,
     execute:()=>({count}),
     validateOutput:value=>Number.isInteger(value.count)
   }
 },dispose(){}};
});
const mounted=await host.mount('example.counter',{id:'counter_a'});
const data=await registry.invoke({
  instanceId:'features/counter_a/actions',operation:'read_state',input:{}
},'local-owner');
host.unmount('counter_a');
uninstall();
host.dispose();
```

A factory receives `{panel,settings,manifest}` and must return `{node,actions,dispose}`. Every declared action must have `execute`, `validateInput`, and `validateOutput`; the existing registry validates payloads and rechecks authorization. Feature state remains inside the factory's closure/app, rather than in the layout layer.

The feature host creates one real `base-panel` per instance and registers two capability instances:

- `features/<instance-id>/actions`: the feature's own declared operations.
- `features/<instance-id>/panel`: the standard panel read/open/close/dock adapter.

Actual authorization for those operations is still the application's `AtomCapabilityRegistry` policy. Installation permission gates are separate and checked when mounting. A manifest cannot self-grant permissions.

Use distinct instance IDs for multiple instances of one installed feature. When removing an instance, the host unregisters all operations, invokes the feature disposer, and removes its panel. Failure during factory construction or registration rolls back the partial mount. In-flight mount IDs are reserved.

## Explicit scoped context injection (CTX candidate)

The existing core/data.js exports `createScopedContext({sourceId,scopeId})`. A trusted source owner publishes `{recordId,revision,state,error}` and shares the owner explicitly with consumers. Each `bind()` returns a read-only observable snapshot, subscribe, signal, capture, isCurrent, assertCurrent and dispose. Capture requires ready state and known revision. Tokens are immutable and consumer-specific; any publication invalidates earlier tokens, including A-to-B-to-A selection. Source disposal aborts all consumers; consumer disposal leaves the owner and other consumers intact.

`host.mount(featureId,{id,settings,context:owner})` optionally creates a consumer binding and passes it as factory argument `context`. The host disposes the consumer on unmount or rollback; the owner remains caller-owned. Settings and manifests remain data-only. Closing or repositioning panels does not rebind them. A source-owned operation must independently validate authorization, target identity and revision at the authoritative write; a capture token is not permission or a transaction. Existing data descriptors remain presentation data. Draft rebind/persistence policy is not silently decided.

The main Features panel offers an explicit synthetic five-panel example, with shared game A and separate game B, inventory and financial records. This is an opt-in read/selection demonstration, not real service integration. Configuration changes do not retarget existing bindings; configuration default resolution for future real launches remains open. Hosted tests and native acceptance must be reviewed before claiming completion.

## Working local example

From the project root:

```bash
npm run start:base
```

Open `http://127.0.0.1:4174/feature-host-demo.html`. The trusted Counter example has its own UI button plus an outside control surface. Discover/read/increment/open/close exercise the same registered instances as the feature and panel. Unmount unregisters them. This is an opt-in demo and does not alter Merchant's Square.

Tests: `node --test tests/feature-host.test.mjs`, `npm run check`, `npm test`. The original receipt did not establish browser acceptance; see SYSTEM-CONSOLIDATION for subsequent general regression evidence. Dedicated feature-host acceptance remains separately scoped.

## Next PanelBase-only work

Complete a distinct **arrangement/bundle contract** backed by the already existing PanelWorkspace group/layout APIs: named arrangements with referenced feature IDs and versions, instance settings, optional presentation/groups, dependency validation, explicit user-specific overrides, safe apply/rollback, and export/import. It should reuse existing panel settings and repositories, not replace them.

Afterward, implement untrusted feature isolation and permission mediation if accepting arbitrary developer uploads, and a separately authenticated transport if enabling remote MCP/Guild calls. Do not represent a bundle as runnable code merely because it has a manifest.


## Main PanelBase integration (current branch)

The canonical user experience is the main workspace at `http://127.0.0.1:4174/`. Its top navigation now opens **three independent movable BasePanels**:

- **Library:** searches all 194 master entries and existing extensions, previews implementations through the *same* `demoFor` and `extensionDemo` factories as `library.html`.
- **Capabilities:** inspects the selected library type's metadata and explicitly explains why merely existing in the catalog does not make a live instance/MCP tool. Selection is shared with Library.
- **Features:** installs the reviewed Counter feature as a new regular BasePanel and offers local authorized discover/read/increment/open/close. It calls the same standard `FeatureHost` and `AtomCapabilityRegistry` contracts.

These are **separate panels of one PanelBase application**, sharing its existing `PanelWorkspace`; they are not a separate arrangement system or three hosted applications. Previous `library.html`, `capability-explorer.html` and `feature-host-demo.html` remain available as focused developer/test benches, but the primary feature path is now inside PanelBase. Production use must still distinguish trusted host code from untrusted packages.

Check with `node --test tests/feature-workspace-panels.test.mjs tests/feature-host.test.mjs` and `npm run check`. Browser acceptance and arbitrary feature installation remain outstanding.

### Game configuration integration candidate

The separate CTX/WD integration branch consumes `createScopedContext` in the game-owned source adapter. It retains existing project snapshots/operations, publishes actual project/selection/content revisions, validates source-issued CTX captures before authoritative writes and exposes per-consumer `bindContext()` lifetimes. Project switches dispose old scope bindings; A/B/A invalidates old captures without rewriting data. Dirty property/creation drafts remain local and require explicit same-target Review before Apply/Create. The generic CTX implementation and FeatureHost injection are not duplicated or broadened for game semantics. Native combined scenarios retain unrelated synthetic project B, inventory and finance contexts alongside actual game data. Architecture admission and broader WD requirements remain separate gates.
