# Atom library master checklist

Build order runs top to bottom. Each layer only depends on the ones above it. Business items are presets of the general atoms, not new components.

The full 194-entry sheet was supplied on 2026-11-10. All entries now have an implementation and a library example. `[x]` records that implementation/example coverage; it does not claim exhaustive testing, visual certification or a production business integration.

Generated from `dist/checklist.js` with `node scripts/sync-checklist.mjs`. See [STATUS.md](STATUS.md) for observed verification, [LAYERED-KIT.md](LAYERED-KIT.md) for scope/limits and [KIT-API.md](KIT-API.md) for reuse.

**194 / 194 entries covered.** The library browser suite separately checks all examples and shared contracts.

## 1. Foundation — 24 / 24

### Tokens

- [x] Color — [source](../dist/tokens.css) · [example](http://127.0.0.1:4174/library.html#foundation-tokens-1)
- [x] Spacing — [source](../dist/tokens.css) · [example](http://127.0.0.1:4174/library.html#foundation-tokens-2)
- [x] Radius — [source](../dist/tokens.css) · [example](http://127.0.0.1:4174/library.html#foundation-tokens-3)
- [x] Shadow — [source](../dist/tokens.css) · [example](http://127.0.0.1:4174/library.html#foundation-tokens-4)
- [x] Font size — [source](../dist/tokens.css) · [example](http://127.0.0.1:4174/library.html#foundation-tokens-5)
- [x] Motion duration — [source](../dist/tokens.css) · [example](http://127.0.0.1:4174/library.html#foundation-tokens-6)
- [x] Motion easing — [source](../dist/tokens.css) · [example](http://127.0.0.1:4174/library.html#foundation-tokens-7)
- [x] Z-index layers — [source](../dist/tokens.css) · [example](http://127.0.0.1:4174/library.html#foundation-tokens-8)

### Providers

- [x] ThemeProvider + useTheme — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-providers-1)
- [x] Accent color per panel — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-providers-2)
- [x] Reduced-motion flag — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-providers-3)
- [x] Locale provider — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-providers-4)

### Hooks

- [x] useDrag — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-hooks-1)
- [x] useResizeObserver — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-hooks-2)
- [x] useInView — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-hooks-3)
- [x] useAnimatedNumber — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-hooks-4)
- [x] useContextMenu — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-hooks-5)
- [x] useHotkey — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-hooks-6)
- [x] useDataDescriptor — [source](../dist/platform/foundation.js) · [example](http://127.0.0.1:4174/library.html#foundation-hooks-7)

### Utilities

- [x] Scales (linear, time, band, log) — [source](../dist/core/scales.js) · [example](http://127.0.0.1:4174/library.html#foundation-utilities-1)
- [x] Number/currency/percent/compact formatters — [source](../dist/core/format.js) · [example](http://127.0.0.1:4174/library.html#foundation-utilities-2)
- [x] Date and relative time — [source](../dist/core/format.js) · [example](http://127.0.0.1:4174/library.html#foundation-utilities-3)
- [x] Event bus — [source](../dist/core/format.js) · [example](http://127.0.0.1:4174/library.html#foundation-utilities-4)
- [x] Type inference for fields — [source](../dist/core/descriptor.js) · [example](http://127.0.0.1:4174/library.html#foundation-utilities-5)

## 2. Layout and general UI — 49 / 49

### Structure

- [x] Box — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-1)
- [x] Stack — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-2)
- [x] Grid — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-3)
- [x] Spacer — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-4)
- [x] Divider — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-5)
- [x] Panel shell (header, body, footer) — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-6)
- [x] Scroll area — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-7)
- [x] Split pane — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-8)
- [x] Tabs — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-9)
- [x] Accordion — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-10)
- [x] Portal/layer — [source](../dist/atoms/layout.js) · [example](http://127.0.0.1:4174/library.html#ui-structure-11)

### Text and icons

- [x] Heading — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-1)
- [x] Body — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-2)
- [x] Caption — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-3)
- [x] Mono text — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-4)
- [x] Truncate with tooltip — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-5)
- [x] Link — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-6)
- [x] Key cap — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-7)
- [x] Icon registry — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-8)
- [x] Image with fallback — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-9)
- [x] Avatar and stack — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-10)
- [x] Emoji slot — [source](../dist/atoms/ui.js) · [example](http://127.0.0.1:4174/library.html#ui-text-and-icons-11)

### Inputs

- [x] Button variants — [source](../dist/atoms/inputs.js) · [example](http://127.0.0.1:4174/library.html#ui-inputs-1)
- [x] Text, number, textarea, search — [source](../dist/atoms/inputs.js) · [example](http://127.0.0.1:4174/library.html#ui-inputs-2)
- [x] Select, multi-select, combobox — [source](../dist/atoms/inputs.js) · [example](http://127.0.0.1:4174/library.html#ui-inputs-3)
- [x] Checkbox, radio, switch — [source](../dist/atoms/inputs.js) · [example](http://127.0.0.1:4174/library.html#ui-inputs-4)
- [x] Slider and range — [source](../dist/atoms/inputs.js) · [example](http://127.0.0.1:4174/library.html#ui-inputs-5)
- [x] Stepper — [source](../dist/atoms/inputs.js) · [example](http://127.0.0.1:4174/library.html#ui-inputs-6)
- [x] Color picker — [source](../dist/atoms/inputs.js) · [example](http://127.0.0.1:4174/library.html#ui-inputs-7)
- [x] Date and range picker — [source](../dist/atoms/inputs.js) · [example](http://127.0.0.1:4174/library.html#ui-inputs-8)
- [x] File drop zone — [source](../dist/atoms/inputs.js) · [example](http://127.0.0.1:4174/library.html#ui-inputs-9)
- [x] Field wrapper — [source](../dist/atoms/inputs.js) · [example](http://127.0.0.1:4174/library.html#ui-inputs-10)

### Overlays and feedback

- [x] Tooltip — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-1)
- [x] Popover — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-2)
- [x] Dropdown — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-3)
- [x] Context menu and submenu — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-4)
- [x] Modal — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-5)
- [x] Drawer — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-6)
- [x] Toast — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-7)
- [x] Banner — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-8)
- [x] Spinner — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-9)
- [x] Skeleton — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-10)
- [x] Confirm dialog — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-11)
- [x] Empty state — [source](../dist/atoms/overlays.js) · [example](http://127.0.0.1:4174/library.html#ui-overlays-and-feedback-12)

### Navigation

- [x] Breadcrumb — [source](../dist/atoms/navigation.js) · [example](http://127.0.0.1:4174/library.html#ui-navigation-1)
- [x] Pagination — [source](../dist/atoms/navigation.js) · [example](http://127.0.0.1:4174/library.html#ui-navigation-2)
- [x] Sidebar item — [source](../dist/atoms/navigation.js) · [example](http://127.0.0.1:4174/library.html#ui-navigation-3)
- [x] Command palette — [source](../dist/atoms/navigation.js) · [example](http://127.0.0.1:4174/library.html#ui-navigation-4)
- [x] Workspace switcher — [source](../dist/atoms/navigation.js) · [example](http://127.0.0.1:4174/library.html#ui-navigation-5)

## 3. Universal display — 33 / 33

### Single values

- [x] Value (auto-formats by type) — [source](../dist/display/values.js) · [example](http://127.0.0.1:4174/library.html#display-single-values-1)
- [x] Stat with count-up — [source](../dist/display/values.js) · [example](http://127.0.0.1:4174/library.html#display-single-values-2)
- [x] Delta badge with trend arrow — [source](../dist/display/values.js) · [example](http://127.0.0.1:4174/library.html#display-single-values-3)
- [x] Status dot with pulse — [source](../dist/display/values.js) · [example](http://127.0.0.1:4174/library.html#display-single-values-4)
- [x] Tag, chip, pill — [source](../dist/display/values.js) · [example](http://127.0.0.1:4174/library.html#display-single-values-5)
- [x] Counter bubble — [source](../dist/display/values.js) · [example](http://127.0.0.1:4174/library.html#display-single-values-6)
- [x] Rating — [source](../dist/display/values.js) · [example](http://127.0.0.1:4174/library.html#display-single-values-7)
- [x] Key-value row — [source](../dist/display/values.js) · [example](http://127.0.0.1:4174/library.html#display-single-values-8)

### Measures

- [x] Progress bar — [source](../dist/display/measures.js) · [example](http://127.0.0.1:4174/library.html#display-measures-1)
- [x] Ring — [source](../dist/display/measures.js) · [example](http://127.0.0.1:4174/library.html#display-measures-2)
- [x] Segmented bar — [source](../dist/display/measures.js) · [example](http://127.0.0.1:4174/library.html#display-measures-3)
- [x] Gauge — [source](../dist/display/measures.js) · [example](http://127.0.0.1:4174/library.html#display-measures-4)
- [x] Meter with target marker — [source](../dist/display/measures.js) · [example](http://127.0.0.1:4174/library.html#display-measures-5)
- [x] Score dial — [source](../dist/display/measures.js) · [example](http://127.0.0.1:4174/library.html#display-measures-6)
- [x] Bullet bar — [source](../dist/display/measures.js) · [example](http://127.0.0.1:4174/library.html#display-measures-7)

### Series and sets

- [x] Sparkline — [source](../dist/display/series.js) · [example](http://127.0.0.1:4174/library.html#display-series-and-sets-1)
- [x] Mini bars — [source](../dist/display/series.js) · [example](http://127.0.0.1:4174/library.html#display-series-and-sets-2)
- [x] Heat cell strip — [source](../dist/display/series.js) · [example](http://127.0.0.1:4174/library.html#display-series-and-sets-3)
- [x] Calendar heat grid — [source](../dist/display/series.js) · [example](http://127.0.0.1:4174/library.html#display-series-and-sets-4)
- [x] Stacked share bar — [source](../dist/display/series.js) · [example](http://127.0.0.1:4174/library.html#display-series-and-sets-5)
- [x] Rank list with change arrows — [source](../dist/display/series.js) · [example](http://127.0.0.1:4174/library.html#display-series-and-sets-6)
- [x] Timeline bar — [source](../dist/display/series.js) · [example](http://127.0.0.1:4174/library.html#display-series-and-sets-7)

### Collections

- [x] Table — [source](../dist/display/collections.js) · [example](http://127.0.0.1:4174/library.html#display-collections-1)
- [x] List — [source](../dist/display/collections.js) · [example](http://127.0.0.1:4174/library.html#display-collections-2)
- [x] Tree — [source](../dist/display/collections.js) · [example](http://127.0.0.1:4174/library.html#display-collections-3)
- [x] Card grid — [source](../dist/display/collections.js) · [example](http://127.0.0.1:4174/library.html#display-collections-4)
- [x] Kanban lane — [source](../dist/display/collections.js) · [example](http://127.0.0.1:4174/library.html#display-collections-5)
- [x] Timeline — [source](../dist/display/collections.js) · [example](http://127.0.0.1:4174/library.html#display-collections-6)
- [x] Gallery — [source](../dist/display/collections.js) · [example](http://127.0.0.1:4174/library.html#display-collections-7)
- [x] Rich cell (value + sparkline + delta in one cell) — [source](../dist/display/collections.js) · [example](http://127.0.0.1:4174/library.html#display-collections-8)

### Renderer

- [x] Auto-picker: field type to best atom — [source](../dist/display/renderer.js) · [example](http://127.0.0.1:4174/library.html#display-renderer-1)
- [x] Layout switcher (table, cards, graph) — [source](../dist/display/renderer.js) · [example](http://127.0.0.1:4174/library.html#display-renderer-2)
- [x] Missing/loading/error states — [source](../dist/display/renderer.js) · [example](http://127.0.0.1:4174/library.html#display-renderer-3)

## 4. Charts — 36 / 36

### Chart parts

- [x] Axis (linear, time, category, log) — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-1)
- [x] Tick — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-2)
- [x] Gridline — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-3)
- [x] Axis label — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-4)
- [x] Legend and legend toggle — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-5)
- [x] Tooltip — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-6)
- [x] Crosshair — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-7)
- [x] Data label — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-8)
- [x] Threshold line — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-9)
- [x] Annotation marker — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-10)
- [x] Brush/zoom — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-11)
- [x] Chart empty, loading, error — [source](../dist/charts/parts.js) · [example](http://127.0.0.1:4174/library.html#charts-chart-parts-12)

### Marks

- [x] Bar — [source](../dist/charts/marks.js) · [example](http://127.0.0.1:4174/library.html#charts-marks-1)
- [x] Line — [source](../dist/charts/marks.js) · [example](http://127.0.0.1:4174/library.html#charts-marks-2)
- [x] Area — [source](../dist/charts/marks.js) · [example](http://127.0.0.1:4174/library.html#charts-marks-3)
- [x] Point — [source](../dist/charts/marks.js) · [example](http://127.0.0.1:4174/library.html#charts-marks-4)
- [x] Arc — [source](../dist/charts/marks.js) · [example](http://127.0.0.1:4174/library.html#charts-marks-5)
- [x] Heatmap cell — [source](../dist/charts/marks.js) · [example](http://127.0.0.1:4174/library.html#charts-marks-6)
- [x] Flow link — [source](../dist/charts/marks.js) · [example](http://127.0.0.1:4174/library.html#charts-marks-7)
- [x] Candlestick or range — [source](../dist/charts/marks.js) · [example](http://127.0.0.1:4174/library.html#charts-marks-8)

### Full charts

- [x] Line — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-1)
- [x] Area — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-2)
- [x] Bar (grouped, stacked) — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-3)
- [x] Donut and pie — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-4)
- [x] Scatter and bubble — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-5)
- [x] Heatmap — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-6)
- [x] Funnel — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-7)
- [x] Sankey — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-8)
- [x] Radar — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-9)
- [x] Treemap — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-10)
- [x] Geo map — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-full-charts-11)

### Display as...

- [x] Data descriptor contract — [source](../dist/core/descriptor.js) · [example](http://127.0.0.1:4174/library.html#charts-display-as-1)
- [x] Chart resolver — [source](../dist/charts/render.js) · [example](http://127.0.0.1:4174/library.html#charts-display-as-2)
- [x] Valid-options context menu — [source](../dist/charts/shell.js) · [example](http://127.0.0.1:4174/library.html#charts-display-as-3)
- [x] Chart shell (table/graph without losing state) — [source](../dist/charts/shell.js) · [example](http://127.0.0.1:4174/library.html#charts-display-as-4)
- [x] Export (PNG, PDF, copy link) — [source](../dist/platform/export.js) · [example](http://127.0.0.1:4174/library.html#charts-display-as-5)

## 5. Workspace — 14 / 14

### Panels

- [x] Panel icon (collapsed form) — [source](../dist/components/panels.js) · [example](http://127.0.0.1:4174/library.html#workspace-panels-1)
- [x] Icon-to-panel expand transition — [source](../dist/components/panels.js) · [example](http://127.0.0.1:4174/library.html#workspace-panels-2)
- [x] Drag handle — [source](../dist/components/panels.js) · [example](http://127.0.0.1:4174/library.html#workspace-panels-3)
- [x] Resize handle — [source](../dist/components/panels.js) · [example](http://127.0.0.1:4174/library.html#workspace-panels-4)
- [x] Snap guides — [source](../dist/components/canvas.js) · [example](http://127.0.0.1:4174/library.html#workspace-panels-5)
- [x] Pin and favorite — [source](../dist/components/canvas.js) · [example](http://127.0.0.1:4174/library.html#workspace-panels-6)
- [x] Selection outline — [source](../dist/components/canvas.js) · [example](http://127.0.0.1:4174/library.html#workspace-panels-7)
- [x] Multi-select box — [source](../dist/components/canvas.js) · [example](http://127.0.0.1:4174/library.html#workspace-panels-8)

### Canvas

- [x] Background layer — [source](../dist/components/canvas.js) · [example](http://127.0.0.1:4174/library.html#workspace-canvas-1)
- [x] Minimap — [source](../dist/components/canvas.js) · [example](http://127.0.0.1:4174/library.html#workspace-canvas-2)
- [x] Connector line between panels — [source](../dist/components/canvas.js) · [example](http://127.0.0.1:4174/library.html#workspace-canvas-3)
- [x] Zoom and pan — [source](../dist/components/canvas.js) · [example](http://127.0.0.1:4174/library.html#workspace-canvas-4)
- [x] Undo/redo toast — [source](../dist/components/canvas.js) · [example](http://127.0.0.1:4174/library.html#workspace-canvas-5)
- [x] Saved layouts — [source](../dist/components/canvas.js) · [example](http://127.0.0.1:4174/library.html#workspace-canvas-6)

## 6. Alive and fun — 21 / 21

### Motion

- [x] Number ticker — [source](../dist/effects/motion.js) · [example](http://127.0.0.1:4174/library.html#effects-motion-1)
- [x] Bar grow-in — [source](../dist/effects/motion.js) · [example](http://127.0.0.1:4174/library.html#effects-motion-2)
- [x] Line draw-on — [source](../dist/effects/motion.js) · [example](http://127.0.0.1:4174/library.html#effects-motion-3)
- [x] Staggered fade — [source](../dist/effects/motion.js) · [example](http://127.0.0.1:4174/library.html#effects-motion-4)
- [x] Hover lift — [source](../dist/effects/motion.js) · [example](http://127.0.0.1:4174/library.html#effects-motion-5)
- [x] Spring on drag — [source](../dist/effects/motion.js) · [example](http://127.0.0.1:4174/library.html#effects-motion-6)

### Ambient

- [x] Animated gradient — [source](../dist/effects/ambient.js) · [example](http://127.0.0.1:4174/library.html#effects-ambient-1)
- [x] Grain or particle layer — [source](../dist/effects/ambient.js) · [example](http://127.0.0.1:4174/library.html#effects-ambient-2)
- [x] Glow on live data — [source](../dist/effects/ambient.js) · [example](http://127.0.0.1:4174/library.html#effects-ambient-3)
- [x] Shimmer on loading — [source](../dist/effects/ambient.js) · [example](http://127.0.0.1:4174/library.html#effects-ambient-4)

### Reward

- [x] Confetti burst — [source](../dist/effects/rewards.js) · [example](http://127.0.0.1:4174/library.html#effects-reward-1)
- [x] Badge unlock pop — [source](../dist/effects/rewards.js) · [example](http://127.0.0.1:4174/library.html#effects-reward-2)
- [x] Click ripple — [source](../dist/effects/rewards.js) · [example](http://127.0.0.1:4174/library.html#effects-reward-3)
- [x] Streak flame — [source](../dist/effects/rewards.js) · [example](http://127.0.0.1:4174/library.html#effects-reward-4)
- [x] Milestone medal — [source](../dist/effects/rewards.js) · [example](http://127.0.0.1:4174/library.html#effects-reward-5)
- [x] Emoji reaction — [source](../dist/effects/rewards.js) · [example](http://127.0.0.1:4174/library.html#effects-reward-6)

### Personality

- [x] Custom empty-state art — [source](../dist/effects/personality.js) · [example](http://127.0.0.1:4174/library.html#effects-personality-1)
- [x] Mascot slot — [source](../dist/effects/personality.js) · [example](http://127.0.0.1:4174/library.html#effects-personality-2)
- [x] Theme swatches — [source](../dist/effects/personality.js) · [example](http://127.0.0.1:4174/library.html#effects-personality-3)
- [x] Accent picker — [source](../dist/effects/personality.js) · [example](http://127.0.0.1:4174/library.html#effects-personality-4)
- [x] Sound cues (optional, off by default) — [source](../dist/effects/personality.js) · [example](http://127.0.0.1:4174/library.html#effects-personality-5)

## 7. Business presets — 17 / 17

### Ads and growth

- [x] Campaign status chip — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-ads-and-growth-1)
- [x] Budget bar with pacing marker — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-ads-and-growth-2)
- [x] ROAS, CTR, CPC, CPA tiles — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-ads-and-growth-3)
- [x] Audience pyramid — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-ads-and-growth-4)
- [x] Impressions by region map — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-ads-and-growth-5)
- [x] Conversion funnel — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-ads-and-growth-6)
- [x] A/B test with confidence — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-ads-and-growth-7)
- [x] Ad creative preview frames — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-ads-and-growth-8)
- [x] Platform icons — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-ads-and-growth-9)
- [x] Flight-date timeline — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-ads-and-growth-10)

### General business

- [x] Goal tracker with forecast line — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-general-business-1)
- [x] Leaderboard — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-general-business-2)
- [x] Anomaly alert (spend up 40%) — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-general-business-3)
- [x] Pipeline stages — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-general-business-4)
- [x] Invoice or revenue tile — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-general-business-5)
- [x] Task and owner row — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-general-business-6)
- [x] Report export and share — [source](../dist/presets/business.js) · [example](http://127.0.0.1:4174/library.html#business-general-business-7)

