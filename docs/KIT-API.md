# Portable kit API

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
