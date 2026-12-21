# Embed portability by canonical capability

Historical evidence snapshot under [UNIVERSAL-EMBED.md](UNIVERSAL-EMBED.md). For current host admission inspect the manifest and shared resolver; do not use this table as an installable allowlist.

Generated audit snapshot, 2026-11-27. IDs/names below come from `dist/checklist.js`; this is documentation, not a second registry. “Host adapter required” means unavailable through manifest v1 pending explicit isolation, source/lifecycle binding and browser acceptance. “Ready locally” is limited to the tested composition in [UNIVERSAL-EMBED.md](UNIVERSAL-EMBED.md), not every use of the underlying module. Existing extension capabilities are likewise not automatically installable.

| Canonical ID | Capability | Embed disposition | Reason |
|---|---|---|---|
| foundation-tokens-1 | Color | Host adapter required | No public factory; library example does not certify embedding |
| foundation-tokens-2 | Spacing | Host adapter required | No public factory; library example does not certify embedding |
| foundation-tokens-3 | Radius | Host adapter required | No public factory; library example does not certify embedding |
| foundation-tokens-4 | Shadow | Host adapter required | No public factory; library example does not certify embedding |
| foundation-tokens-5 | Font size | Host adapter required | No public factory; library example does not certify embedding |
| foundation-tokens-6 | Motion duration | Host adapter required | No public factory; library example does not certify embedding |
| foundation-tokens-7 | Motion easing | Host adapter required | No public factory; library example does not certify embedding |
| foundation-tokens-8 | Z-index layers | Host adapter required | No public factory; library example does not certify embedding |
| foundation-providers-1 | ThemeProvider + useTheme | Host adapter required | No public factory; library example does not certify embedding |
| foundation-providers-2 | Accent color per panel | Host adapter required | No public factory; library example does not certify embedding |
| foundation-providers-3 | Reduced-motion flag | Host adapter required | No public factory; library example does not certify embedding |
| foundation-providers-4 | Locale provider | Host adapter required | No public factory; library example does not certify embedding |
| foundation-hooks-1 | useDrag | Host adapter required | No public factory; library example does not certify embedding |
| foundation-hooks-2 | useResizeObserver | Host adapter required | No public factory; library example does not certify embedding |
| foundation-hooks-3 | useInView | Host adapter required | No public factory; library example does not certify embedding |
| foundation-hooks-4 | useAnimatedNumber | Host adapter required | No public factory; library example does not certify embedding |
| foundation-hooks-5 | useContextMenu | Host adapter required | No public factory; library example does not certify embedding |
| foundation-hooks-6 | useHotkey | Host adapter required | No public factory; library example does not certify embedding |
| foundation-hooks-7 | useDataDescriptor | Host adapter required | No public factory; library example does not certify embedding |
| foundation-utilities-1 | Scales (linear, time, band, log) | Host adapter required | No public factory; library example does not certify embedding |
| foundation-utilities-2 | Number/currency/percent/compact formatters | Host adapter required | No public factory; library example does not certify embedding |
| foundation-utilities-3 | Date and relative time | Host adapter required | No public factory; library example does not certify embedding |
| foundation-utilities-4 | Event bus | Host adapter required | No public factory; library example does not certify embedding |
| foundation-utilities-5 | Type inference for fields | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-1 | Box | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-2 | Stack | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-3 | Grid | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-4 | Spacer | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-5 | Divider | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-6 | Panel shell (header, body, footer) | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-7 | Scroll area | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-8 | Split pane | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-9 | Tabs | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-10 | Accordion | Host adapter required | No public factory; library example does not certify embedding |
| ui-structure-11 | Portal/layer | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-1 | Heading | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-2 | Body | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-3 | Caption | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-4 | Mono text | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-5 | Truncate with tooltip | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-6 | Link | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-7 | Key cap | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-8 | Icon registry | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-9 | Image with fallback | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-10 | Avatar and stack | Host adapter required | No public factory; library example does not certify embedding |
| ui-text-and-icons-11 | Emoji slot | Host adapter required | No public factory; library example does not certify embedding |
| ui-inputs-1 | Button variants | Host adapter required | No public factory; library example does not certify embedding |
| ui-inputs-2 | Text, number, textarea, search | Host adapter required | No public factory; library example does not certify embedding |
| ui-inputs-3 | Select, multi-select, combobox | Host adapter required | No public factory; library example does not certify embedding |
| ui-inputs-4 | Checkbox, radio, switch | Host adapter required | No public factory; library example does not certify embedding |
| ui-inputs-5 | Slider and range | Host adapter required | No public factory; library example does not certify embedding |
| ui-inputs-6 | Stepper | Host adapter required | No public factory; library example does not certify embedding |
| ui-inputs-7 | Color picker | Host adapter required | No public factory; library example does not certify embedding |
| ui-inputs-8 | Date and range picker | Host adapter required | No public factory; library example does not certify embedding |
| ui-inputs-9 | File drop zone | Host adapter required | No public factory; library example does not certify embedding |
| ui-inputs-10 | Field wrapper | Host adapter required | No public factory; library example does not certify embedding |
| ui-overlays-and-feedback-1 | Tooltip | Host adapter required | No public factory; library example does not certify embedding |
| ui-overlays-and-feedback-2 | Popover | Host adapter required | No public factory; library example does not certify embedding |
| ui-overlays-and-feedback-3 | Dropdown | Host adapter required | No public factory; library example does not certify embedding |
| ui-overlays-and-feedback-4 | Context menu and submenu | Host adapter required | No public factory; library example does not certify embedding |
| ui-overlays-and-feedback-5 | Modal | Unsupported | Modal/body interaction is outside this installer |
| ui-overlays-and-feedback-6 | Drawer | Unsupported | Modal/body interaction is outside this installer |
| ui-overlays-and-feedback-7 | Toast | Host adapter required | No public factory; library example does not certify embedding |
| ui-overlays-and-feedback-8 | Banner | Host adapter required | No public factory; library example does not certify embedding |
| ui-overlays-and-feedback-9 | Spinner | Host adapter required | No public factory; library example does not certify embedding |
| ui-overlays-and-feedback-10 | Skeleton | Host adapter required | No public factory; library example does not certify embedding |
| ui-overlays-and-feedback-11 | Confirm dialog | Unsupported | Modal/body interaction is outside this installer |
| ui-overlays-and-feedback-12 | Empty state | Host adapter required | No public factory; library example does not certify embedding |
| ui-navigation-1 | Breadcrumb | Host adapter required | No public factory; library example does not certify embedding |
| ui-navigation-2 | Pagination | Host adapter required | No public factory; library example does not certify embedding |
| ui-navigation-3 | Sidebar item | Host adapter required | No public factory; library example does not certify embedding |
| ui-navigation-4 | Command palette | Host adapter required | No public factory; library example does not certify embedding |
| ui-navigation-5 | Workspace switcher | Host adapter required | No public factory; library example does not certify embedding |
| display-single-values-1 | Value (auto-formats by type) | Host adapter required | No public factory; library example does not certify embedding |
| display-single-values-2 | Stat with count-up | Host adapter required | No public factory; library example does not certify embedding |
| display-single-values-3 | Delta badge with trend arrow | Host adapter required | No public factory; library example does not certify embedding |
| display-single-values-4 | Status dot with pulse | Host adapter required | No public factory; library example does not certify embedding |
| display-single-values-5 | Tag, chip, pill | Host adapter required | No public factory; library example does not certify embedding |
| display-single-values-6 | Counter bubble | Host adapter required | No public factory; library example does not certify embedding |
| display-single-values-7 | Rating | Host adapter required | No public factory; library example does not certify embedding |
| display-single-values-8 | Key-value row | Host adapter required | No public factory; library example does not certify embedding |
| display-measures-1 | Progress bar | Host adapter required | No public factory; library example does not certify embedding |
| display-measures-2 | Ring | Host adapter required | No public factory; library example does not certify embedding |
| display-measures-3 | Segmented bar | Host adapter required | No public factory; library example does not certify embedding |
| display-measures-4 | Gauge | Host adapter required | No public factory; library example does not certify embedding |
| display-measures-5 | Meter with target marker | Host adapter required | No public factory; library example does not certify embedding |
| display-measures-6 | Score dial | Host adapter required | No public factory; library example does not certify embedding |
| display-measures-7 | Bullet bar | Host adapter required | No public factory; library example does not certify embedding |
| display-series-and-sets-1 | Sparkline | Host adapter required | No public factory; library example does not certify embedding |
| display-series-and-sets-2 | Mini bars | Host adapter required | No public factory; library example does not certify embedding |
| display-series-and-sets-3 | Heat cell strip | Host adapter required | No public factory; library example does not certify embedding |
| display-series-and-sets-4 | Calendar heat grid | Host adapter required | No public factory; library example does not certify embedding |
| display-series-and-sets-5 | Stacked share bar | Host adapter required | No public factory; library example does not certify embedding |
| display-series-and-sets-6 | Rank list with change arrows | Host adapter required | No public factory; library example does not certify embedding |
| display-series-and-sets-7 | Timeline bar | Host adapter required | No public factory; library example does not certify embedding |
| display-collections-1 | Table | Host adapter required | No public factory; library example does not certify embedding |
| display-collections-2 | List | Host adapter required | No public factory; library example does not certify embedding |
| display-collections-3 | Tree | Host adapter required | No public factory; library example does not certify embedding |
| display-collections-4 | Card grid | Host adapter required | No public factory; library example does not certify embedding |
| display-collections-5 | Kanban lane | Host adapter required | No public factory; library example does not certify embedding |
| display-collections-6 | Timeline | Host adapter required | No public factory; library example does not certify embedding |
| display-collections-7 | Gallery | Host adapter required | No public factory; library example does not certify embedding |
| display-collections-8 | Rich cell (value + sparkline + delta in one cell) | Host adapter required | No public factory; library example does not certify embedding |
| display-renderer-1 | Auto-picker: field type to best atom | Host adapter required | No public factory; library example does not certify embedding |
| display-renderer-2 | Layout switcher (table, cards, graph) | Host adapter required | No public factory; library example does not certify embedding |
| display-renderer-3 | Missing/loading/error states | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-1 | Axis (linear, time, category, log) | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-2 | Tick | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-3 | Gridline | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-4 | Axis label | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-5 | Legend and legend toggle | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-6 | Tooltip | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-7 | Crosshair | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-8 | Data label | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-9 | Threshold line | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-10 | Annotation marker | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-11 | Brush/zoom | Host adapter required | No public factory; library example does not certify embedding |
| charts-chart-parts-12 | Chart empty, loading, error | Host adapter required | No public factory; library example does not certify embedding |
| charts-marks-1 | Bar | Host adapter required | No public factory; library example does not certify embedding |
| charts-marks-2 | Line | Host adapter required | No public factory; library example does not certify embedding |
| charts-marks-3 | Area | Host adapter required | No public factory; library example does not certify embedding |
| charts-marks-4 | Point | Host adapter required | No public factory; library example does not certify embedding |
| charts-marks-5 | Arc | Host adapter required | No public factory; library example does not certify embedding |
| charts-marks-6 | Heatmap cell | Host adapter required | No public factory; library example does not certify embedding |
| charts-marks-7 | Flow link | Host adapter required | No public factory; library example does not certify embedding |
| charts-marks-8 | Candlestick or range | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-1 | Line | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-2 | Area | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-3 | Bar (grouped, stacked) | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-4 | Donut and pie | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-5 | Scatter and bubble | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-6 | Heatmap | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-7 | Funnel | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-8 | Sankey | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-9 | Radar | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-10 | Treemap | Host adapter required | No public factory; library example does not certify embedding |
| charts-full-charts-11 | Geo map | Host adapter required | No public factory; library example does not certify embedding |
| charts-display-as-1 | Data descriptor contract | Host adapter required | No public factory; library example does not certify embedding |
| charts-display-as-2 | Chart resolver | Host adapter required | No public factory; library example does not certify embedding |
| charts-display-as-3 | Valid-options context menu | Host adapter required | No public factory; library example does not certify embedding |
| charts-display-as-4 | Chart shell (table/graph without losing state) | Host adapter required | No public factory; library example does not certify embedding |
| charts-display-as-5 | Export (PNG, PDF, copy link) | Host adapter required | No public factory; library example does not certify embedding |
| workspace-panels-1 | Panel icon (collapsed form) | Host adapter required | No public factory; library example does not certify embedding |
| workspace-panels-2 | Icon-to-panel expand transition | Host adapter required | No public factory; library example does not certify embedding |
| workspace-panels-3 | Drag handle | Ready locally | Panel/flyout installer; tested closure |
| workspace-panels-4 | Resize handle | Host adapter required | No public factory; library example does not certify embedding |
| workspace-panels-5 | Snap guides | Host adapter required | No public factory; library example does not certify embedding |
| workspace-panels-6 | Pin and favorite | Host adapter required | No public factory; library example does not certify embedding |
| workspace-panels-7 | Selection outline | Host adapter required | No public factory; library example does not certify embedding |
| workspace-panels-8 | Multi-select box | Host adapter required | No public factory; library example does not certify embedding |
| workspace-canvas-1 | Background layer | Host adapter required | No public factory; library example does not certify embedding |
| workspace-canvas-2 | Minimap | Host adapter required | No public factory; library example does not certify embedding |
| workspace-canvas-3 | Connector line between panels | Host adapter required | No public factory; library example does not certify embedding |
| workspace-canvas-4 | Zoom and pan | Host adapter required | No public factory; library example does not certify embedding |
| workspace-canvas-5 | Undo/redo toast | Host adapter required | No public factory; library example does not certify embedding |
| workspace-canvas-6 | Saved layouts | Host adapter required | No public factory; library example does not certify embedding |
| effects-motion-1 | Number ticker | Host adapter required | No public factory; library example does not certify embedding |
| effects-motion-2 | Bar grow-in | Host adapter required | No public factory; library example does not certify embedding |
| effects-motion-3 | Line draw-on | Host adapter required | No public factory; library example does not certify embedding |
| effects-motion-4 | Staggered fade | Host adapter required | No public factory; library example does not certify embedding |
| effects-motion-5 | Hover lift | Host adapter required | No public factory; library example does not certify embedding |
| effects-motion-6 | Spring on drag | Host adapter required | No public factory; library example does not certify embedding |
| effects-ambient-1 | Animated gradient | Host adapter required | No public factory; library example does not certify embedding |
| effects-ambient-2 | Grain or particle layer | Host adapter required | No public factory; library example does not certify embedding |
| effects-ambient-3 | Glow on live data | Host adapter required | No public factory; library example does not certify embedding |
| effects-ambient-4 | Shimmer on loading | Host adapter required | No public factory; library example does not certify embedding |
| effects-reward-1 | Confetti burst | Host adapter required | No public factory; library example does not certify embedding |
| effects-reward-2 | Badge unlock pop | Host adapter required | No public factory; library example does not certify embedding |
| effects-reward-3 | Click ripple | Host adapter required | No public factory; library example does not certify embedding |
| effects-reward-4 | Streak flame | Host adapter required | No public factory; library example does not certify embedding |
| effects-reward-5 | Milestone medal | Host adapter required | No public factory; library example does not certify embedding |
| effects-reward-6 | Emoji reaction | Host adapter required | No public factory; library example does not certify embedding |
| effects-personality-1 | Custom empty-state art | Host adapter required | No public factory; library example does not certify embedding |
| effects-personality-2 | Mascot slot | Host adapter required | No public factory; library example does not certify embedding |
| effects-personality-3 | Theme swatches | Host adapter required | No public factory; library example does not certify embedding |
| effects-personality-4 | Accent picker | Host adapter required | No public factory; library example does not certify embedding |
| effects-personality-5 | Sound cues (optional, off by default) | Host adapter required | No public factory; library example does not certify embedding |
| business-ads-and-growth-1 | Campaign status chip | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-ads-and-growth-2 | Budget bar with pacing marker | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-ads-and-growth-3 | ROAS, CTR, CPC, CPA tiles | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-ads-and-growth-4 | Audience pyramid | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-ads-and-growth-5 | Impressions by region map | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-ads-and-growth-6 | Conversion funnel | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-ads-and-growth-7 | A/B test with confidence | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-ads-and-growth-8 | Ad creative preview frames | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-ads-and-growth-9 | Platform icons | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-ads-and-growth-10 | Flight-date timeline | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-general-business-1 | Goal tracker with forecast line | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-general-business-2 | Leaderboard | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-general-business-3 | Anomaly alert (spend up 40%) | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-general-business-4 | Pipeline stages | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-general-business-5 | Invoice or revenue tile | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-general-business-6 | Task and owner row | Host adapter required | Explicit source/domain ownership; never infer business data |
| business-general-business-7 | Report export and share | Host adapter required | Explicit source/domain ownership; never infer business data |

## Phase 1 additive recipe receipt

The table above is the preserved PB-EM-001–006 baseline. The supplied-record adapter now composes existing value/key-value/stat/delta/status, list/table and dated-line chart APIs inside the same panel/flyout factory, with recipe-scoped canonical styling and chart cleanup. This establishes readiness only within the bounded record contract, not unrestricted installation of every variant of those catalog entries. All 194 IDs remain unchanged. Only new extension `reference-comparison` is registered. Notes/capture, modal/body-portal operations and arbitrary data renderers remain outside the public factory allowlist. See RECORD-DETAILS.md, CAPABILITY-AUDIT-HOBBY.md and SPINE.md for actual current verification.

UC-08 adds exact completion calculation and a bounded optional completion section to the same supplied-record adapter. Existing progress/list/status controls are verified in that recipe for unique-ID and quantity modes; this does not expose arbitrary new factories or register those controls again. No change to the original embed engine/preview/export/package implementations. See COLLECTION-COMPLETION.md and SPINE.md.

UC-06 adds the owner-approved read-only inspector to the same record adapter, with public HTTPS references, anonymous cross-origin image loading, native source/zoom controls and scrolling. Only extension `image-inspector` is new; image/rendering/native controls are reused. The shared addon engine and packager remain in place. Image sources need their own CORS/CSP/asset-rights acceptance; locally intercepted fixtures do not certify a production image host. See IMAGE-INSPECTION.md and SPINE.md.
