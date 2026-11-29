# Component reference

Inherits [PANELBASE.md](../PANELBASE.md) and [LAYERED-KIT.md](LAYERED-KIT.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

Import `dist/components.js` for everything, or an individual module below. Use a static HTTP server; module imports are not intended for file:// URLs. No demo app is required.

## Panel and flyout

Module: `components/panels.js` (composes atoms and generated panel styles; see ATOM-API.md) → `core/layout.js`. It also reexports tooltip for compatibility with the initial release.

```html
<script type="module" src="./dist/components/panels.js"></script>
<div style="position:relative;height:600px">
  <base-panel id="tool" title="My tool"
    style="--x:40px;--y:40px;--w:420px;--h:300px">
    <form><!-- Application-owned content --></form>
  </base-panel>
</div>
```

| Attribute / token | Meaning |
|---|---|
| `title` | Small title, rendered as text |
| `edge` | Omit for floating; `left`, `right`, `top`, `bottom` for flyout |
| `placement` | `bar` for compact inline placement in a `data-panel-bars` owner; omit for floating/edge presentation |
| `bar-order` | Finite numeric ordering within the bar |
| `tab` | Edge label; defaults to title |
| `open` | Boolean flyout visibility; absence closes it |
| `hidden` | Hides whole panel, including its tab |
| `--x`, `--y`, `--w`, `--h` | Floating geometry; length values |
| `--tab-offset` | Tab distance along edge; caller coordinates siblings |
| `--workspace-top` | Narrow-screen flyout viewport offset |

Methods: `dock(edge)` accepts four edges, `floating`, or `bar` in an enabled owner; invalid values do nothing. `move(x,y)` clamps pixel coordinates inside parent with 28px bottom clearance. `raise()` brings forward. `toggle()` opens/closes a flyout. `close()` closes a flyout or hides a floating panel; content is retained. Reopen floating panels by setting `hidden=false` and calling `raise()`.

Events: `panel-change` bubbles/composes with `{action,title,id}`; actions are `Moved`, `Docked`, `Opened`, `Closed`. `panel-closed` bubbles/composes when a floating panel closes, so its owner can manage focus. No global Escape handler is installed by the component. The workspace closes its highest open flyout on Escape.

Parts: `shell`, `header`, `body`, `tab`. Example: `base-panel::part(header){font-family:monospace}`.

The small title sits inside the panel at the upper left; close is always available at the upper right. The compact row has no separate fill or divider. Location controls stay visible beside close. Flyout tabs are attached outside their panels and translate with them; closed shells are inert. Reduced motion removes the transition. Visual tokens `--panel-bar` (26px), `--panel-cut` (12px) and `--flyout-duration` (280ms) customize this behavior. See PANELS-FLYOUTS.md for implementation details.

Flyouts reuse the panel implementation and preserve slotted element identity, input values and application listeners. Closing does not pause arbitrary application content. Container/resource removal does invoke that content's lifecycle.

`PanelWorkspace` selects stacked layout below its configurable owner-width threshold (700px default). Set layout="stack" explicitly without a controller. Standalone panels otherwise keep their declared layout. Tab packing and Escape policy now live in the reusable controller, not app.js; see ATOM-API.md.

## Metric

Module: `components/metric.js` → `core/data.js`.

```html
<base-metric label="Sales" value="2840" format="currency" currency="USD" inline></base-metric>
```

`label`, `value`, `format` (`text`, `number`, `currency`), `currency` (USD default). `inline` changes presentation. Set `.value=123` to update. Defaults to text format; invalid numeric values/currency show a dash. Formatting uses en-US and rounds currency to whole units in this version. Parts: `label`, `value`. No fetches or timers. For shared live state, see RECIPES.md.

## Content host

Module: `components/content.js` → `core/data.js`, `platform/json.js`.

```html
<base-content id="host" label="My embedded tool">
  <p>Placeholder or implementation notes.</p>
</base-content>
```

| Method | Behavior |
|---|---|
| `mount(node,{dispose}={})` | Mount trusted DOM Node; returns it. Optional disposer runs once on replacement, clear or disconnect. |
| `embed(url,{scripts=true,forms=false}={})` | HTTP(S)/relative URL in sandboxed iframe; returns frame. Credentials in URL rejected. |
| `runHTML(html,options)` | Isolated HTML/JS document in sandboxed iframe; returns frame. Same options as embed. |
| `loadJSON(url,render)` | Promise: fetch anonymous JSON, call synchronous trusted `render(data)` returning Node, mount it. Rejects real errors; canceled/replaced requests resolve undefined. 15s timeout. |
| `clear()` | Abort pending request, dispose mounted resource, restore original slot placeholder. |

Events: `content-state` bubbles/composes with `{status,error}`. States: `placeholder`, `mounted`, `loading`, `error`. Mounted means the node/frame was inserted, not proof that a third-party page loaded. CORS and destination framing rules still apply. Load failures show a status and reject the JSON promise; callers should catch it. Part: `mount`; token: `--content-height` (150px default).

Frames allow scripts by default, forms only explicitly, and never grant same-origin, popup, download or top-navigation privileges. Embedded scripts do not get direct access to the workspace. This is a browser runtime, not a server/OS executable runner. DOM mount and renderer functions are trusted developer code. Cross-origin apps needing storage/auth may not work under this sandbox and require a separately designed integration.

## Tooltip

Module: `components/tooltip.js`. Attribute `tip` updates hover/focus text and `aria-description` on light-DOM interactive children. Escape dismisses until focus/pointer leaves. Part: `tip`. Keep it near sufficient visible space; this version has no viewport collision detection or portal.

```html
<base-tooltip tip="A short explanation"><button>Action</button></base-tooltip>
```

## Ambient display

Module: `components/display.js`. `label` is visible text; `mode="orbit|wave"`; boolean `paused`. Part: `stage`. Animation uses CSS and honors `prefers-reduced-motion`. Decorative, never a data readout.

Application startup runs through `startup.js`: successful initialization hides the loading status; module-load/link/runtime rejection leaves visible refresh instructions without clearing saved workspace data. The local Node server sends `Cache-Control: no-store` for current module files.

The workspace stylesheet hides undefined direct panel children until their custom element registers, preventing uncontained slotted content from flashing during module loading. This rule belongs to page composition; reusable panel behavior is unchanged.

## Theme tokens

`tokens.css`: presets `data-theme="light|graphite|midnight"` on the root, optional `data-density="comfortable"` (default compact). Override on root or any component ancestor.

Colors: `--canvas`, `--surface`, `--subtle`, `--hover`, `--text`, `--muted`, `--line`, `--accent`, `--on-accent`, `--grid`. Geometry: `--radius`, `--space`, `--panel-bar`, `--shadow`. All three presets use frost blue (`#a9d6ef`) with dark foreground (`#163247`). Snapshots without `accentRevision: 1` adopt the frost-blue default; subsequent custom choices persist with that marker. Custom accents are user choices; preset pairs provide readable foreground/background combinations.

## Data and storage

`DataChannel(initial)` provides shallow immutable `.snapshot`, `.update(patch)` (merge), and `.subscribe(listener,{signal})` (immediate notification; returns unsubscribe). Values should be primitives or caller-owned immutable objects; nested values are not deep-frozen. Core has no network or DOM dependency.

`createLocalRepository(getStorage?)` provides `.read()` → `{value,error}` and `.write(snapshot)` → `{error}`. It does not hide denied storage, quota, or parse failures. The app validates entries with `normalizePanel()` before touching the DOM. Key `base-workspace-v1` is retained for migration; current payload version is 2.

## Atoms and workspace controller

New panel APIs `.summary`, `.minimize()` and `.restore()` keep information available through smaller representations. Read INFORMATION.md for data/size contracts, summary atom, small native preview, persistence and keyboard behavior. Full content is kept mounted.

See [ATOMS.md](ATOMS.md) for the audit and [ATOM-API.md](ATOM-API.md) for contracts. The gallery is /atoms.html; new browser contracts are /atom-checks.html. Panels expose .tabElement and .focusTitle(), and export nested tab-control/tab-label parts. All other public panel methods remain.

Adaptive panel update: BasePanel now defaults to eight-handle resizing (opt out with `resizable="false"`), supports title-handle flyout tear-off and exposes immutable `layoutContext` / `panel-layout`. PanelWorkspace previews and accepts edge drops. Content is never remounted to change placement or size. Full interaction, lifecycle and sizing contracts are in PANELS-FLYOUTS.md. Collections and shared controls react to their own container dimensions; see COLLECTIONS.md.

### Workspace minimization preferences

`PanelWorkspace` defaults to `{minimizeTo: 'icons-bottom'}`. `configure()` also accepts `icons-center`, `flyout-left`, `flyout-right`, `flyout-top`, `flyout-bottom`, or `tile`; unknown values throw. Optional `viewport: HTMLElement` bounds icon packing inside a clipped/transformed host (Canvas supplies it). `snapshot()/applyLayout()` retain the finite preference, never the viewport node. `workspace-settings-change` reports updated public controller options. Import `workspaceSettings` from `components/workspace-settings.js` or the barrel for a native settings select; pass controller and its root, and call `.dispose()` when removing the controls. Components perform no storage I/O.

BasePanel `minimize()` dispatches a cancelable `panel-minimize-request` for workspace policy; standalone fallback remains a summary tile. `minimizeTo('icon'|'tile')` selects the representation; `restore()` retains full geometry/content. The icon is a native button with the full accessible restore name and existing summary preview. See PANELS-FLYOUTS.md.

### Group and program-function APIs

PanelWorkspace exposes copied `groups`, `setGroups`, `attachGroup`, `lockGroup`, `moveGroup` and `groupAction`; `groupOperationActive` lets host history/persistence adapters batch intermediate panel changes. Native controls: `panelGroupControls(workspace, owner)`, also included by `workspaceSettings`. Both controls dispose observers/listeners explicitly.

`userFunctionArea()` is the user-requested reserved area. `setActions([{id,label,disabled,run}])` installs program-owned buttons without running them. An action locks against duplicate activation while pending; `clear()` invalidates late feedback and releases its scope, and `dispose()` finalizes it. There is no function builder or code evaluator. Examples and full limits: PANEL-GROUPS.md.

## Scoped preview keyboard handling

`BasePreview.eventTarget` is an optional explicit scope for Escape capture. Default: `ownerDocument`, preserving existing consumers. The website embed sets the owned workspace element before mounting its panel; nested top-layer popovers stay inside the component tree and disposal removes listeners. See [UNIVERSAL-EMBED.md](UNIVERSAL-EMBED.md).

## Panel-owned flyout housing

Existing `PanelWorkspace.attachFlyout(child,owner,placement)`, `.flyoutOwner(child)` and `.releaseFlyout(child)` manage explicit same-workspace ownership without reparenting content. Existing BasePanel controls/lifecycle remain authoritative. Internal `panel-ownership.js` projects shared core geometry and cleans references on release/dispose. [Options, cycle checks, suspended descendants, groups/focus and cleanup](PANEL-OWNERSHIP.md).

## Ordered collection builder

`createCollectionBuilder(config,{onApply}={})` composes itemCollection, native controls/displays and existing History. Repeated exact IDs combine quantities; draft order stays independent of catalog sorting. Explicit Apply yields a copied snapshot, optionally acknowledged by the host with true; no automatic save/commerce. Source updates retain dirty drafts with a stale-revision fence; disposal aborts pending work and clears owned resources. [Schema and lifecycle](COLLECTION-BUILDER.md).

## Mapped record comparison

`createRecordComparison(config)` is read-only: native exact-ID pair selection, differences-only checkbox, existing table and existing image inspector. Missing/incompatible fields are retained; field filtering keeps mounted images and zoom. Pair changes clean old inspection; Reset restores configured view. `.snapshot()` copies state/results and `.dispose()` releases owned resources. [Mapping, type/image and lifecycle contract](RECORD-COMPARISON.md).

UC-17 supplied related records: [contract and lifecycle](RELATED-RECORDS.md). `core/related-records.js:relatedRecords/projectRelated` supplies exact-ID directed one-hop projections with first-appearance order, retained reasons/ranks and separate unknown/self/duplicate diagnostics. `components/related-records.js:createRelatedRecords` reuses itemCollection/native controls, copied event or guarded host activation, source selection/reset and disposal. Optional `record.related` uses the same record/addon preview/export/runtime/package path. Examples share fictional card/jewelry/equipment configuration; no provider, persistence or commerce write. Checks: `tests/related-records.test.mjs`, existing library and extracted-addon/package browser runners; observed results in SPINE.md.

UC-19 optional [public item sharing](PUBLIC-SHARING.md) uses explicit host-supplied public canonical URL/title/text/image, fixed configured visitor destinations, native device share and copy/manual fallback. `createPublicShare` composes existing controls; `record.sharing` flows through the existing addon preview/export/runtime/package. Existing collection actions can mount the same disposable component. Native Shopify blocks/cards use aligned Liquid markup with canonical generated validation/device/action modules; this repository’s Mayfaire shop requires provider `onlineStoreUrl`. No provider post, private record serialization, third-party script, commerce write or publication. Checks: `public-share.test.mjs`, library/addon/package runners, local Theme Check/Shopify fixture and extracted Mayfaire runner. Observed receipts: SPINE.md.
