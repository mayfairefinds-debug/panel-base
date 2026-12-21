# Portable kit API

Inherits [PANELBASE.md](../PANELBASE.md) and [LAYERED-KIT.md](LAYERED-KIT.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

Load `tokens.css` and `library.css` for general light-DOM kit styles. Import only the module you use. Existing shadow components retain their own style imports/fallbacks. Root `library.js`, `layers.js`, `app.js` and sample presets are optional application code.

```html
<link rel="stylesheet" href="./dist/library.css">
<div id="tool"></div>
<script type="module">
  import { chartShell } from './dist/charts/shell.js';
  const chart = chartShell({
    id: 'output', title: 'Output', x: 'day', y: ['count'],
    fields: [
      { key: 'day', label: 'Day', type: 'category' },
      { key: 'count', label: 'Count', type: 'number' }
    ],
    rows: [{ day: 'Mon', count: 12 }, { day: 'Tue', count: 18 }]
  });
  document.querySelector('#tool').append(chart);
  // chart.update(nextDescriptor); chart.snapshot();
  // Before removing this tool: chart.dispose(); chart.remove();
</script>
```

| Module | Exports / public contract |
|---|---|
| `core/monetization.js` | `monetizationCatalog`: bounded, copied display-only resource and pack definitions; no financial or access mutations |
| `components/token-packs.js` | `createTokenPacks({catalog,enabled=false})`: optional preview, `.configure/.catalog/.enabled/.dispose`; checkout remains disabled |
| `core/personal.js` | `profileValue`, `COMMUNICATION_TYPES`, `communicationMethod`, `communicationLink`: bounded session data and explicit safe communication handoffs |
| `components/profile-editor.js` | `createProfileEditor({value,onApply})`: native session profile editor, `.value/.history/.update/.dispose`; optional host commit callback with revision and cancellation |
| `components/communication-methods.js` | `createCommunicationMethods({types,normalize,link})`: extensible session method list, `.value/.history/.dispose`, `communication-change` event; no transport or storage |
| `core/connectors.js` | `connectorDefinition`, `connectorTools`, `connectorData`: bounded copied public operation metadata and internal tool descriptors; optional trusted-host `ConnectorService` is outside the browser kit, see CONNECTORS.md |
| `core/input-information.js` | `InformationRecord`, `InputInfoSettings`, validated copied scalar/selection values, immutable history and conflict checks |
| `atoms/information-row.js` | `informationRow({label,value,editable,doubleClick,onEdit})`: edit intent; never mutates the source |
| `platform/field-input.js` | `nativeFieldAdapter(control)`: read/edit/validate/write while preserving native semantics |
| `components/input-information.js` | `attachInputInformation(target,{key,label,help,settings,adapter,...})`: inspect/edit/apply/close/refresh/dispose, capture and annotation sessions |
| `components/input-settings.js` | `inputInformationSettings(settings)` → scoped settings controls with disposer |
| `atoms/ink.js` | `BaseInkPad`, `inkSVG`; copied `.value`, undo/redo/clear, `ink-change` |
| `atoms/peripherals.js` | `devicePicker(...).update(devices)`, `captureStatus().update(state)`; no device requests |
| `platform/peripherals.js` | `MediaCapture`: permission-driven streams/recording, final originals, stop/cancel/dispose; `cameraFrame`, `audioWAV` |
| `platform/recognition.js` | Capabilities and conversion; local default, transient explicit online consent, abortable adapters |
| `core/notes.js` | `Notebook`: immutable originals, revision/draft/output methods; `noteOutput`, `validateNotebook` |
| `platform/notebooks.js` | Atomic IndexedDB repository, optimistic save revisions, complete binary backup/import |
| `components/note-widget.js` | `createNoteWidget({notebook,assets,media,recognize,capabilities})`; public data, async stopInputs/dispose; independent of panels/storage |
| `core/note-structure.js` | Source-coordinate/text-version selections, validated region trees, logical links, sheets and cut lineage; persisted with Notebook |
| `components/note-view.js` | `createNoteView({notebook,entryId,assets,onCut})`: same-source box navigation/editing, original inspection, durable drafts; openRegion/closeSurfaces/dispose |
| `components/note-board.js` | `createNoteBoard({notebook,assets})`: ordinary note/sheet panels and drawn/native-selector connections; openNote/closeSurfaces/dispose; host owns storage |
| `core/scales.js` | `linearScale(domain,range,{clamp})`, `timeScale`, `bandScale` (+bandwidth), `logScale`, `extent`, `clamp`; continuous scales have invert/ticks |
| `core/format.js` | `formatValue(value,{type,locale,currency,compact,digits,signDisplay})`, `relativeTime(value,{now,locale})`, `EventBus.emit/on` |
| `core/descriptor.js` | `dataDescriptor`, `inferType(values)`, `autoAtom(field)`, `validCharts(descriptor)` |
| `core/collections.js` | `queryRows(rows,view)` → rows,total,pages,page; `History(initial).commit/undo/redo/value` |
| `platform/foundation.js` | `ThemeProvider(host,options).state/update/dispose`, `useTheme`; `LocaleProvider(locale).set/subscribe`; `useDrag`, `useResizeObserver`, `useInView`, `useAnimatedNumber`, `useContextMenu`, `useHotkey`, `useDataDescriptor` |
| `atoms/ui.js` | Safe `element(tag,attributes,children)`, `text`, `link`, `truncate`, `keycap`, `image`, `avatar`, `avatarStack`, `emoji`, `icon`, `registerIcon` |
| `atoms/layout.js` | `box`, `stack`, `grid`, `spacer`, `divider`, `panelShell`, `scrollArea`, `splitPane`, `tabs`, `accordion`, `portal` (restore disposer) |
| `atoms/inputs.js` | `button`, `input`, `field`, `select`, `toggle`, `slider`, `range`, `stepper`, `colorPicker`, `datePicker`, `dateRange`, `combobox`, `fileDropZone` |
| `atoms/overlays.js` | `popover`, `tooltip`, `menu`, `dropdown`, `contextMenu`, `modal`, `drawer`, `confirm` → Promise<boolean>, `toast` → disposer, `banner`, `spinner`, `skeleton`, `emptyState` |
| `atoms/navigation.js` | `breadcrumb`, `pagination`, `sidebarItem`, `commandPalette`, `workspaceSwitcher` |
| `display/values.js` | `value`, `stat`, `delta`, `status`, `chip`, `counter`, `rating`, `keyValue` |
| `display/measures.js` | `measure(value,{kind,min,max,target,label,segments})`; kinds progress/ring/segmented/gauge/meter/score/bullet |
| `display/series.js` | `sparkline`, `miniBars`, `heatStrip` (+calendar), `shareBar`, `rankList`, `timelineBar` |
| `display/collections.js` | `table(descriptor,{state,onChange,pageSize})`, `list`, `tree`, `cardGrid`, `kanban`, `timeline`, `gallery`, `richCell` |
| `display/renderer.js` | `autoValue(data,field)`, `dataState(descriptor)`, `dataView(source,{layout})` → node with update |
| `charts/parts.js` | `axis`, `tick`, `gridline`, `axisLabel`, `dataLabel`, `threshold`, `annotation`, `crosshair` → disposer |
| `charts/marks.js` | `bar`, `line`, `area`, `point`, `arc`, `heatCell`, `flowLink`, `candle`; original SVG nodes |
| `charts/render.js` | `resolveChart(descriptor,requested)`, `renderChart(source,options)` → SVG or state node, SVG dispose |
| `charts/shell.js` | `chartShell(source,{type,view,state,onChange})` → node with update/snapshot/dispose |
| `platform/export.js` | `rasterize`, `canvasBlob`, `canvasPDF`, `download`, `encodeView`, `decodeView` |
| `components/workspace.js` | `PanelWorkspace(owner, options)`: direct-child panel layout, scoped Escape and tab packing; `data-panel-bars` enables wrapping top bar placement and pointer/keyboard ordering; `layout/configure/dispose` |
| `components/canvas.js` | `CanvasWorkspace(viewport,world,{width,height,connectors,repository})`; toolbar,selected,updateSelection,snapshot,apply,zoom,dispose |
| `components/composition.js` | `compose(spec)` accepts a general atom config; groups dispose descendants |
| `effects/*` | Motion functions return cancellation/disposal; `ambient(node,kind)`, rewards and art; `SoundCues.enabled/play/dispose` |
| `presets/business.js` | `BUSINESS_PRESETS`: 17 general configurations, no UI classes |

Example option shapes and all variants are executable in `library-demos.js`. It is a page fixture, not an import required by a reusable component. `workspace-bench.js` similarly composes the reusable owners for demonstrations.

Read LAYERED-KIT.md for input/failure/lifecycle contracts, INFORMATION.md for adaptive summaries, and ATOM-API.md for the earlier custom-element APIs.

## Searchable item collections

`collectionSearch({fields, rows, label, onChange})` returns a native form, with `update({fields,rows,reset})`, copied `terms()` and `dispose()`; `update({terms})` restores an explicit host-owned query without requiring it to match newly loaded pages. Each explicit field has `{key,label,search?}`; optional search receives a row and returns the public searchable value. Enter commits only values or substrings present in those fields. See COLLECTIONS.md.

`itemCollection({fields,rows,label,allowCards,paginate,pageSize,renderCard,renderCell,renderPreview,renderActions,onActivate,onDragStart,onDragEnd})` returns a component with `update({rows,fields,reset})`, `snapshot()`, `restoreTerms(terms)`, `refresh()`, `previewOpen()`, `closePreview()` and `dispose()`. Rows require unique stable string IDs. Field `format(value,row)` supplies display text while raw values sort correctly. List/image modes use a native toggle and share terms and sorting. All loaded rows scroll by default; `paginate:true` enables pageSize-based controls. Host cell/action/card/hover-preview renderers may return nodes with `dispose()` for owned resources. Read-only previews open on hover/focus; hosts call `closePreview()` when hiding their scope. Drag callbacks express intent only; the host defines accepted identities, scope and destination behavior. It does not edit source records or create spreadsheet formulas.

## Panel-owned layout context

`base-panel.layoutContext` provides immutable measured body width/height, placement, visibility and size bucket. Listen for `panel-layout` when a renderer needs explicit size information; ordinary kit controls use CSS `panel`/`collection` container queries. Import `atoms/atoms.css` in the document for light-DOM controls; panel chrome imports it within its own shadow tree. No data or durable settings belong in this context. `resizable="false"` opts out of default eight-edge/corner resizing. Explicit resize/movement can float a compact bar/stacked panel; pinned panels remain fixed. PANELS-FLYOUTS.md documents gesture, docking, bounds and snapshot behavior.

`PanelWorkspace.snapshot()` returns validated geometry-only `{version:1,panels}`; `applyLayout()` applies matching known IDs without constructing content. `bindPanelSettings({root,workspace,repository,defaults,onError})` provides `connect({userId,workspaceId})`, `disconnect()` and `dispose()`. The provided repository persists on the current device; inject another repository to change durability. See PANEL-SETTINGS.md.

`itemCollection` can report deferred hover/focus intent through `onInspect(id,{reason})` and `onInspectEnd(id|null,{reason})`, independently of explicit `onActivate` and optional popup rendering. These callbacks perform no I/O. Merchant's application-owned Item viewer is one consumer; see COLLECTIONS.md and ITEM-VIEWER.md.

Panel tabs: `PanelWorkspace.tabGroup(id, enabled)` and `selectGroupTab(id, panelId, focus)` compose existing group settings and geometry. `panelHeaderTabs(panel, views)` is exported from components.js or its individual module, and returns an explicit dispose method. [Setup, persistence and limits](PANEL-GROUPS.md#tabbed-groups-and-compact-section-tabs-2026-11-17).


## Atom capability registry

Explicitly registered native fields, app-backed display sources and BasePanel instances may expose controlled, discoverable operations through `AtomCapabilityRegistry` (`dist/core/atom-capabilities.js`) and `dist/platform/atom-capability-adapters.js`. This is an opt-in in-process bridge, **not yet MCP transport**. See [ATOM-CAPABILITIES.md](ATOM-CAPABILITIES.md) for permissions, adapters, lifecycle and integration boundaries.


## Trusted feature contract (new)

`core/feature-contract.js` exports `featureManifest`; `components/feature-host.js` exports `FeatureHost`. A namespaced, versioned feature manifest declares permissions, preferred panel size/placement, and existing connector operation schemas. Host-installed **trusted** factories provide content, handlers and disposal. The host mounts a real BasePanel and registers `features/<id>/actions` plus `features/<id>/panel` in the existing `AtomCapabilityRegistry`. All data access remains subject to the owner's registry policy. See [FEATURE-CONTRACT.md](FEATURE-CONTRACT.md) and `/feature-host-demo.html` for a runnable local demonstration.

This is separate from PanelWorkspace's current group geometry, layout snapshots and saved layout features. Full named arrangement/bundle packaging, dependency installation, untrusted-code sandboxing and remote MCP execution have not yet been implemented.

## Public website addon

`embed/loader.js` exports async `mount({target,manifest,signal?})` → `{update(manifest),dispose(),get manifest()}` plus `install(script)` → `{ready,dispose}`. It is public, data-only composition around the existing panel/workspace, separate from the trusted feature/agent bridge above. Manifest v1 permits only panel/flyout plain text and safe HTTPS links, bound to canonical catalog IDs. No storage, visitor collection or private-data transport. See [UNIVERSAL-EMBED.md](UNIVERSAL-EMBED.md) for validation, lifecycle, isolation, packaging and Square pilot gates.

`BasePreview.eventTarget` optionally scopes Escape handling to an explicit EventTarget. Set it before showing the preview; omitted preserves document-level standalone behavior. Embed panel previews bind this to their owned workspace, so host keyboard input is unaffected.

## Supplied record recipe (Phase 1)

`core/reference-comparison.js:compareReference(observed,reference)` returns a frozen signed-difference/fractional-ratio result for explicit matching currency/unit values, or an unavailable result without coercion. It is the only new capability registered by the hobby audit. `components/record-details.js:createRecordDetails(record)` composes existing displays and returns a native section with `.dispose()`. `core/record-details.js:recordDetails(record)` validates/copies its bounded public data. The existing addon’s panel/flyout feature accepts optional `record` without changing prior manifests, placement, preview/export or instance methods. [Contract/schema/recipes](RECORD-DETAILS.md); [current workstreams and receipts](SPINE.md).

## Exact target completion (UC-08)

`core/collection-completion.js:collectionCompletion({targets=[],present=[],mode='unique'})` calculates exact membership, or count quantities using explicit `{id,quantity}` entries in quantity mode. Its deeply frozen snapshot has capped `ratio` (null without a target), counts and matched/missing/unrelated/surplus/duplicate diagnostics. No identity normalization, inference, I/O or source mutation. The existing `feature.record.completion` recipe renders through the existing progress/list controls, preview/export and runtime. [Approved contract](COLLECTION-COMPLETION.md).

## Read-only image inspection (UC-06)

`core/image-inspection.js:imageInspection(config)` validates/freezes public image references and initial single/compare view. `components/image-inspector.js:createImageInspector(config)` returns a native section with copied `.snapshot()` and idempotent `.dispose()`, composing existing image/native controls and scrolling. The existing record/addon accepts optional `inspection`; the same editor/preview/export/package flow applies. [Schema, audit, lifecycle and CORS/CSP contract](IMAGE-INSPECTION.md).

`core/list-matching.js:listMatching(config)` validates/freezes supplied items, explicitly mapped fields and text or structured entries. `matchList(config)` resolves only exact IDs or unique exact configured-field matches, with separate ambiguity/unmatched/invalid lists, partial suggestions and confirmed quantity totals. `components/list-matcher.js:createListMatcher(config)` composes native local review with independent `.snapshot()` and idempotent `.dispose()`. Optional `record.matching` reuses the existing addon preview/export/update/package flow. [Schema, limits and resolution semantics](LIST-MATCHING.md).

`PanelWorkspace.attachFlyout(child,owner,{edge,direction,span,align,offset,depth})` extends existing housing for nested panel-owned flyouts. `flyoutOwner(child)` returns the explicit owner/frozen placement; `releaseFlyout(child)` floats the same panel. `core/panel-geometry.js:flyoutPlacement/ownedFlyoutRect` own pure bounded geometry. Existing addon manifest v1 optionally accepts `feature.owner` with an exact same-manifest `featureId`, using `feature.placement` as the edge. [Approved geometry/lifecycle/ownership schema](PANEL-OWNERSHIP.md).

`core/collection-builder.js:collectionBuilder(config)` validates/freezes the supplied catalog, mapped numeric measures, initial ordered quantities and declarative constraints. `evaluateCollection(config,entries)` returns independent counts/totals/constraint eligibility; `editCollection(config,entries,action)` handles exact-ID Add/quantity/Remove/move. `components/collection-builder.js:createCollectionBuilder(config,{onApply}={})` reuses existing catalog/native controls/History and exposes copied `.snapshot()`, validated `.update()` and idempotent `.dispose()`. Optional `record.builder` reuses the same addon. [Approved schema, Apply acknowledgment, source revision and lifecycle contract](COLLECTION-BUILDER.md).

UC-11: `components/collection-manager.js:createCollectionManager(template,{collections,selectedId,onApply}={})` composes independent mounted builders with explicit session Create/Select/Rename/Duplicate/Remove and stable identities. `.refreshSource(id,{items,sourceRevision})` retains exact unavailable references, draft controls and History through the existing builder; unavailable references block Apply. No durable storage or required panel arrangement. [API, snapshots, confirmation and lifecycle](SESSION-COLLECTIONS.md).

UC-14: `components/collection-builder.js:createCollectionActionPreview(action,{getSelection,prepare,onApply,reconcile?})` independently mounts a read-only action review beside an existing builder/session collection. `.review()`, `.confirm(previewId)`, `.retry(ids)`, `.reconcile()`, `.cancel()`, `.refresh()`, `.updateAction(nextAction)`, copied `.snapshot()` and `.dispose()` bind exact identities/quantities/configuration/source revisions, retain per-item outcomes and exclude successful/uncertain rows from retries. The host owns current authorization, validation, actual atomic/independent execution guarantees and reconciliation. Notify `.refresh()` on relevant source/selection changes and dispose on scope teardown. No execution occurs from review or retry preparation; confirmation is separate. Original builder boolean Apply/event meanings are unchanged. [Exact schemas, bounds, failure and lifecycle contract](MULTI-ITEM-ACTIONS.md).

`core/record-comparison.js:recordComparison(config)` validates/freezes explicit typed source projections and field maps; `compareRecords(config,selectedIds)` classifies equal/different/missing/incompatible fields and reuses existing numeric reference math. `components/record-comparison.js:createRecordComparison(config)` composes existing table/native selects/filter and image inspector, with copied `.snapshot()` and idempotent `.dispose()`. Optional `record.recordComparison` reuses existing addon APIs. `recordDate` remains exported from core/record-details.js and is now shared unchanged through core/record-date.js. [Approved schema/views/date/dimension/lifecycle contract](RECORD-COMPARISON.md).

UC-17 supplied related records: [contract and lifecycle](RELATED-RECORDS.md). `core/related-records.js:relatedRecords/projectRelated` supplies exact-ID directed one-hop projections with first-appearance order, retained reasons/ranks and separate unknown/self/duplicate diagnostics. `components/related-records.js:createRelatedRecords` reuses itemCollection/native controls, copied event or guarded host activation, source selection/reset and disposal. Optional `record.related` uses the same record/addon preview/export/runtime/package path. Examples share fictional card/jewelry/equipment configuration; no provider, persistence or commerce write. Checks: `tests/related-records.test.mjs`, existing library and extracted-addon/package browser runners; observed results in SPINE.md.

UC-19 optional [public item sharing](PUBLIC-SHARING.md) uses explicit host-supplied public canonical URL/title/text/image, fixed configured visitor destinations, native device share and copy/manual fallback. `createPublicShare` composes existing controls; `record.sharing` flows through the existing addon preview/export/runtime/package. Existing collection actions can mount the same disposable component. Native Shopify blocks/cards use aligned Liquid markup with canonical generated validation/device/action modules; this repository’s Mayfaire shop requires provider `onlineStoreUrl`. No provider post, private record serialization, third-party script, commerce write or publication. Checks: `public-share.test.mjs`, library/addon/package runners, local Theme Check/Shopify fixture and extracted Mayfaire runner. Observed receipts: SPINE.md.

## Declarative conditional calculation — UC-05

`core/conditional-calculation.js` exports `conditionalCalculation(config)` (validate/copy/freeze), independently callable `evaluateConditionalCalculation(config, suppliedValues={})`, and frozen `CONDITIONAL_CALCULATION_LIMITS`. One fixed operator set supports typed exact decimal/boolean/choice inputs, named acyclic definitions, bounded rational arithmetic, compatible dimensions, conditional execution, explicit eligibility/reasons and canonical decimal-string results. Per-output rounding overrides affect final places/mode only; intermediate/eligibility policy and per-invocation caching remain shared. Missing, invalid, ineligible and valid states are distinct; no eval, implicit conversion, I/O or auction policy. [Full schema, bounds and semantics](CONDITIONAL-CALCULATION.md).

Optional `components/conditional-calculation.js:createConditionalCalculation(config,{values={},automatic=false}={})` composes existing native controls/displays with Calculate and automatic mode, copied `.snapshot()` and idempotent `.dispose()`. Interaction/placement remains outside core. Existing extension `conditional-calculation` demo uses the same implementation for fictional retail, manufacturing and education configurations.

UC-13: optional `components/conditional-calculation.js:createConditionalSubscriptions({owner},{sources,authorize,deliver})` observes explicitly supplied DataChannels in the current session. Explicit `.subscribe(config)`, `.enable(id)`, `.disable(id)`, `.unsubscribe(id)`, copied `.snapshot()` and idempotent `.dispose()` own bounded identity/transition/revision-deduplication and delivery receipts. The same UC-05 evaluator supplies typed predicates; native controls/status/toast supply presentation. Trusted hosts authorize source/destination access and actual dispatch. No background monitoring, polling, external delivery service, storage or automatic retry. Source changes/cancellation retain dispatch uncertainty and cannot revive replaced lifetimes. [Exact schema, bounds and lifecycle](CONDITIONAL-SUBSCRIPTIONS.md).


### Bounded grid geometry — recovered-workstream candidate

`core/geometry.js:gridCells(width,height,{tool,start,end,cells})` extends the existing pure owner: up to 4,096 row-major cells; `start`/`end` are in-bounds integer `{x,y}`; tool `line` includes both endpoints with reverse-stable ties, `rectangle` fills inclusive bounds, `fill` returns the four-connected equal-value region from a supplied complete array. Returns unique flat indices without mutating inputs; invalid dimensions/endpoints/tool/array reject. Chart/panel/ink geometry contracts unchanged. Current world frames consume it; unrelated seating-grid tests prove domain independence. No new catalog identity, automatic admission or raster/frame editor claim; [candidate and gates](RECOVERED-CAPABILITY-REUSE.md).


### Independent artwork and sprite tools — recovery candidate

See [ASSET-EDITING.md](ASSET-EDITING.md) for ownership, bounds and admission. `AssetRepository` in `platform/assets.js` supplies independent list/load/importOriginal/createDocument/document/saveDocument/rename/backup/importBackup/dispose. References are `{assetId,versionId:null|string}`; null pins original bytes, not “latest.” Saved versions are immutable; Save appends a new version. BlobRecordRepository is the extracted existing transaction primitive, not another storage backend or notebook requirement.

`newSprite/validateSprite/editSprite/renderSprite/spriteSheet` in `core/sprites.js` operate on portable RGBA frame/part documents. `createSpriteDraft({document,reference,save,scopeId})` composes existing History/context and exposes snapshot/subscribe/edit/replace/undo/redo/save/dispose; host Save confirms `{reference}`. No save adapter means no fabricated persistent Save. `createSpriteEditor({session})` and `createAssetBrowser({repository,onEdit,onReference})` return portable content with dispose; ordinary panels remain the host. Existing export gains `rgbaPNG({width,height,pixels})` with exact byte-preserving RGBA encoding through native deflate. Library catalog examples mount independent World-tile/interface-cursor drafts and a non-writing asset preview.

```js
const opened = await repository.document(reference);
let expectedRevision = opened.loaded.revision;
const draft = createSpriteDraft({
  document: opened.document, reference,
  save: async (document, {reference, signal}) => {
    const receipt = await repository.saveDocument(document, {reference, expectedRevision, signal});
    expectedRevision = receipt.storageRevision;
    return receipt;
  }
});
const view = createSpriteEditor({session: draft});
// Host mounts view in an existing panel; closeSurfaces stops playback.
// On unmount: view.dispose(); draft.dispose();
```

Both new catalog identities (`extension-asset-browser`, `extension-sprite-editor`) are candidates, not independent admission or remote authorization. No baseline identity changed. Unsaved drafts/History remain session-only; explicit Save persists derived data. JSON document export retains an unsaved draft; PNG/sheets are rendered outputs, not a complete asset backup. Transfer artwork backup and project JSON through their existing independent owners, with art imported first.
