# Panel-owned flyouts — UC-18

Inherits [PANELBASE.md](../PANELBASE.md) and [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

Owner-approved contract, 2026-11-27. This extends existing BasePanel/PanelWorkspace housing, not a second panel component. Workspace-edge docking remains inward. Source audit and the separate UC-15–17 queue are in CAPABILITY-QUEUE.md; current observed receipts are in SPINE.md.

## Trigger, result and API

An explicit host binding attaches an existing direct-child panel to another panel in the same workspace. Either may already be a flyout. All content stays mounted in its original workspace sibling; ownership is an explicit reference graph, not DOM nesting, data ownership, grouping or authorization.

```js
const placement = workspace.attachFlyout(child, owner, {
  edge: 'right', direction: 'outward',
  span: {unit:'ratio', value:0.75},
  align: 'center', offset: 8, depth: 240
});
child.toggle(); // Existing open/close API and native attached tab.
workspace.flyoutOwner(child); // {owner: HTMLElement, placement: frozen configuration}
workspace.releaseFlyout(child); // Existing panel becomes floating; same content.
```

| Option | Contract / default |
|---|---|
| `edge` | `left`, `right` (default), `top`, `bottom` of owner housing |
| `direction` | `outward` (default) extends away from owner; `inward` extends into its surface |
| `span` | `full` (default) follows owner size along the edge; `{unit:'px',value:positiveFinite}` or `{unit:'ratio',value:0<value<=1}` supplies partial span |
| `align` | `start` (default), `center`, `end` aligns requested span along the owner edge |
| `offset` | Finite signed workspace CSS pixels along the edge, default 0 |
| `depth` | Positive finite workspace CSS pixels perpendicular to edge, default 280 |

Configuration is validated/copied/frozen before mutation. Explicit references must be distinct BasePanels in this workspace; self, foreign-controller and cyclic ownership reject atomically. Rebinding changes the owner/configuration without changing open state or mounted nodes. Binding a previously floating panel leaves it closed unless it already has `open`; call existing `toggle()`/`restore()` explicitly. `.flyoutOwner()` returns a new envelope around a frozen configuration; changing caller input cannot change live placement.

`core/panel-geometry.js:flyoutPlacement` and `ownedFlyoutRect` own pure configuration/geometry. Internal `components/panel-ownership.js` owns reference tracking/projection/cleanup for the existing workspace controller. No I/O or storage belongs to these components.

## Geometry and interactions

Shrink and clamp inside available workspace bounds without switching chosen edge or direction. Canvas uses its existing viewport and scale. Requested dimensions remain separate from measured results and recover when room returns. Full/proportional spans follow owner resizing. Observe panel styles/attributes and existing resize policy; follow actual transformed owner rectangles during its existing motion. Closed owner surfaces suspend children rather than moving them to another edge.

Outward descendants leave space for the owner's exposed attached tab. Siblings on the same owner edge reuse measured `tabOffsets` packing. Tabs are clamped independently in open/closed states. When no usable body space remains, keep a reachable tab, make the shell inert/hidden and suspend descendants. Opening that tab while there is no usable space retains state and focus on the tab. As with existing edge-tab packing, a workspace too small for all tab labels has finite physical capacity; no tab virtualization or new scrolling system is introduced.

Existing pointer/keyboard movement and resize controls are reused. Moving a child by its title tears it off; selecting a workspace location releases logical ownership. Explicit owned resize updates configured depth and changes span to pixels, rather than saving a constrained automatic size. `releaseFlyout()` floats at its current visual position; no source/draft is replaced. Minimize-to-flyout on an owned child closes that child's attached surface instead of redocking it to the workspace edge.

## Visibility, focus and cleanup

Owner close, minimize, inactive group tab, CSS-hidden/inert state or removal suspends descendants: hide their shells and tabs, make controls inert, close previews, preserve configured dimensions/open states and mounted content. Same-node reconnection/reactivation restores them; a different node with the same ID does not take ownership. Explicit host reassignment is available. Bindings retain removed nodes until reassigned/released or the workspace is disposed, as required for same-owner restoration.

Escape respects inner `preventDefault()`. In the focused branch it closes the deepest available open child first and returns focus to its tab; unrelated workspace behavior retains z-order selection. Focus inside a suspended descendant returns to an available owner tab/title/minimized control or to the workspace. Restoration does not move focus into descendants automatically. No modal trap/backdrop or global key handler is added.

Logical peer groups remain available. An owned child cannot simultaneously use a spatially locked/attached or tabbed group frame; conflicting attachment/group operations reject before mutation. Its owner may belong to those groups; inactive-owner group tabs suspend descendants. Existing group semantics and workspace-edge flyouts remain intact.

`PanelWorkspace.dispose()` restores pre-binding placement attributes, clears projection tokens/flags/references and stops its existing listeners/observers/animation-frame work. It leaves host-owned content mounted. Detach/dock/update release retired links; no document portal, content clone, provider, account or backend is introduced. Ownership bindings are host-owned in-memory composition and are not added to persisted layout snapshots; hosts reapply them after restoring geometry. No durable record data is stored.

## Existing website addon

Manifest v1 supports optional `owner` only on a flyout. It references another feature in the same manifest; the existing `placement` supplies the edge. Same-instance exact IDs, bounds, configuration and cycles validate before replacing mounted content. Missing/self/circular references reject. Existing feature count and 32 KiB limits remain.

```js
{
  version:1,
  features:[
    {id:'collection', type:'panel', catalogId:'workspace-panels-3',
      title:'Collection', text:'Supplied public data', placement:'floating'},
    {id:'related', type:'flyout', catalogId:'workspace-panels-3',
      title:'Related records', text:'Supplied relationships', placement:'bottom',
      owner:{featureId:'collection', direction:'outward', depth:140,
        span:{unit:'ratio',value:0.8}, align:'center'}},
    {id:'detail', type:'flyout', catalogId:'workspace-panels-3',
      title:'Details', text:'Supplied details', placement:'bottom',
      owner:{featureId:'related', depth:120}}
  ]
}
```

Use the same `mount`, `update`, `manifest` snapshot, public JSON hosting and loader/snippet/package flow. The existing form builder still authors its existing single feature; edit/supply the public manifest to configure multiple owner-bound features. No second editor or packaging system. Valid update releases retired ownership; invalid update preserves previous mounted content. No data transport, storage or actual recommendation provider is implied by the example.

The additive library entry is `panel-owned-flyouts`, implemented by existing workspace housing. Its controls demonstrate edge/direction and nested mounted drafts. It is a housing demonstration; interactive collection building, record comparison and supplied relationship display remain separately queued capabilities. A deck builder with recommendations is a use-case configuration, not a specialized panel engine.

## Verification

`tests/panel-ownership.test.mjs`: four edges/directions, span units/alignment/offset, workspace clamps/recovery, tabs and malformed input. `tests/embed.test.mjs`: nested owner manifest roundtrip and missing/self/cyclic reference rejection. Existing `panel-tools-checks.html` covers nested graph validation, movement/resize, focus/Escape, owner hide/minimize/remove/reconnect, no-space recovery, groups and cleanup. Its existing Chrome driver performs actual pointer drag/resize/tear-off, touch/click and keyboard Escape. Existing extracted-addon runner verifies manifest bindings, native nested tabs, geometry, lifecycle, rejection/update/disposal and dimension recovery while retaining previous 190 checks. Exact results and remaining environment limits belong in SPINE.md.

UC-15 native owner-control checks also verify that an invisible closed owned-host rectangle cannot intercept owner clicks. The existing owned-host rule enforces pointer-events:none even under outer embed panel pointer styles; its visible shell/tab retain their own interaction. The builder uses this same housing; see COLLECTION-BUILDER.md.
