# Layered kit contract

Inherits [PANELBASE.md](../PANELBASE.md) and [ARCHITECTURE.md](ARCHITECTURE.md). Owns detailed shared kit behavior and baseline layer counts; implementation dependency policy belongs to ARCHITECTURE.

The original 194-entry sheet is the preserved baseline; additive capabilities are maintained in the canonical extension registry. The table records baseline counts and module owners.

| Order | Layer | Module owners |
|---|---|---|
| 1 | Foundation / 24 | `tokens.css`, `core/*`, `platform/*` |
| 2 | Layout and general UI / 49 | `atoms/layout.js`, `ui.js`, `inputs.js`, `overlays.js`, `navigation.js`; existing custom elements |
| 3 | Universal display / 33 | `display/values.js`, `measures.js`, `series.js`, `collections.js`, `renderer.js` |
| 4 | Charts / 36 | `charts/parts.js`, `marks.js`, `render.js`, `shell.js` |
| 5 | Workspace / 14 | `components/panels.js`, `workspace.js`, `canvas.js`; general `composition.js` |
| 6 | Alive and fun / 21 | `effects/motion.js`, `ambient.js`, `rewards.js`, `personality.js` |
| 7 | Business presets / 17 | `presets/business.js` |

See ARCHITECTURE for dependency direction and I/O boundaries; static imports and cycles are tested.

## Data, views and source ownership

`dataDescriptor({id,title,rows,fields,x,y,series,state,error,options,links,geo})` validates roles and creates defensive frozen data snapshots. Data supports plain records, arrays, primitives and Date inputs (normalized to ISO strings). Cycles, executable values, exotic objects and nesting deeper than 32 levels are rejected. Field types are explicit or inferred by a documented type heuristic; this never infers business meaning, aggregation windows or permissions.

Fields use `key`, `label`, `type` (`number`, `currency`, `percent`, `date`, `boolean`, `category`, `text`, `image`, `series`). Formatting can specify currency, locale and digits. Percent values are fractions. `x` and ordered `y` keys supply chart roles. Missing numeric samples produce gaps; values are never imputed from nearby records.

Charts consume wide records: each ordered `y` field is a series. Long-form records must be pivoted upstream with an explicit duplicate/aggregation policy; the renderer does not invent that policy. The optional validated `series` role remains descriptor metadata.

The chart resolver offers compatible options. Nonnegative proportional charts are excluded when a requested series contains negative values. Invalid logarithmic or OHLC data produces an explicit error. A chart shell retains its table query/sort/page, legend visibility, selected type and record brush while changing table/graph views. Updating its source does not create a second store.

The source owner supplies an explicit `panel.summary` model. It is independent of the full content's DOM; priority is never scraped or invented. The assembly page supplies a primary number for stat/measure presets and a title/status fallback for other presets. The information workbench demonstrates richer ordered summaries and trackers. See INFORMATION.md.

## Native UI and lifecycle

DOM factories return real nodes, not HTML strings. Native inputs keep forms, labels, validity and keyboard behavior. The editable combobox keeps focus in its input and uses `aria-activedescendant`. Action lists use native buttons and nested disclosures with Tab navigation; they intentionally do not claim ARIA menu semantics. Trees use nested native disclosures/lists. Modals and drawers use native `<dialog>`; popovers use the native top layer. A split pane uses a labeled native range control.

Browser hooks are framework-independent functions named `use*`; they are not React hooks. Observers/listeners return disposers. Overlays, chart shells, CanvasWorkspace, providers and SoundCues expose `dispose()`. The application owns removal and calls disposal before discarding a composition. Custom elements clean themselves up on disconnect.

## Workspace

`base-panel` supports pointer/keyboard resizing unless disabled (`resizable=false`) or disallowed by its state. See [panel placement](PANELS-FLYOUTS.md). `pinned` blocks title movement and resizing; `favorite` changes its indicator. Floating minimize/restore uses a short scale transition, with reduced-motion bypass. Content remains mounted through size/location/visibility changes.

CanvasWorkspace owns a virtual world, pan/zoom, minimap, configured connector links, selection, a 16px snap grid with guides, history and named local layouts. It adds PanelWorkspace's existing scoped tab packing and Escape policy. Shift+click toggles selection; Shift+drag selects intersecting panels; dragging blank space pans. Toolbar controls provide keyboard alternatives. Selection does not imply moving all selected panels together. A docked panel attaches to its owner's virtual-world edge; pan/zoom can change which edge is visible.

Saved layouts contain IDs, geometry, dock/open/minimized/pin/favorite states and view transform only. Loading validates before applying and never replaces content or notes. Repository failures remain visible. No account/shared-layout claim is made.

## Charts and export limits

Original SVG marks implement line/area, grouped/stacked bars, pie/donut, scatter/bubble, heatmap, funnel, acyclic Sankey, radar, slice-and-dice treemap, GeoJSON polygons / coordinate maps, and OHLC candlesticks. Scales and pure geometry are shared. The map is equirectangular, accepts caller-supplied regions, and fetches no tiles. Sankey cycles are rejected. These are compact general renderers, not specialized scientific visualization engines.

PNG resolves current computed styles and rasterizes the visible SVG. PDF embeds the same JPEG raster on one page; it is not a vector or tagged accessible report. Exports contain the graph, not surrounding controls/table. Copy link includes descriptor and view state in a bounded URL fragment (24KB UTF-8 input limit), opened by `/layers.html`; it is not a hosted access-controlled report. The interface states that data is included. Export/clipboard failures are surfaced.

## Effects and presets

Effects require explicit activation in the library. Reduced motion suppresses movement; persistent ambient effects stop on preference changes and have disposers. Grain is a static original pattern. Rewards are bounded. Audio starts disabled and creates no AudioContext before an enabled play action.

The 17 business examples are data/configuration consumed by `compose(spec)`. Ad creative frames intentionally show image-source slots; platform symbols are generic channel symbols, not third-party logos. A/B confidence uses an independent two-proportion normal approximation and labels that method. Forecast values are explicitly illustrative, not an inference service.

## Verification

The registry's exact counts/IDs/sources and import graph are tested. Pure tests cover scale limits, defensive descriptors, filtering, history, flow cycles/weights, proportional areas, geo geometry, storage errors and statistical bounds. `/library-checks.html` mounts every entry and exercises shared semantics, finite chart geometry, export bytes, content continuity and owner isolation. The optional browser runner adds actual keyboard, page, preset, persistence, desktop/mobile and reduced-motion scenarios. See STATUS.md for observed results.

Platform contracts were checked against the [WAI-ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) and [MDN Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API). Application code, icons and geometry are original; documentation references do not supply implementation code.
