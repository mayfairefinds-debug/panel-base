/** The supplied 194-entry sheet. Groups count as the user's original entries. */
const definitions = [
  ['foundation', 'Foundation', 24, [
    ['Tokens', 'Color|Spacing|Radius|Shadow|Font size|Motion duration|Motion easing|Z-index layers', 'tokens.css', 'tokens'],
    ['Providers', 'ThemeProvider + useTheme|Accent color per panel|Reduced-motion flag|Locale provider', 'platform/foundation.js', 'providers'],
    ['Hooks', 'useDrag|useResizeObserver|useInView|useAnimatedNumber|useContextMenu|useHotkey|useDataDescriptor', 'platform/foundation.js', 'hooks'],
    ['Utilities', 'Scales (linear, time, band, log)|Number/currency/percent/compact formatters|Date and relative time|Event bus|Type inference for fields', 'core/descriptor.js', 'utilities'],
  ]],
  ['ui', 'Layout and general UI', 49, [
    // Divider retains its original entry ID and constructs the shared native skin.
    ['Structure', 'Box|Stack|Grid|Spacer|Divider|Panel shell (header, body, footer)|Scroll area|Split pane|Tabs|Accordion|Portal/layer', 'atoms/layout.js', 'structure'],
    ['Text and icons', 'Heading|Body|Caption|Mono text|Truncate with tooltip|Link|Key cap|Icon registry|Image with fallback|Avatar and stack|Emoji slot', 'atoms/ui.js', 'text'],
    // Stepper retains native value/events/bounds and constructs input/button skins.
    ['Inputs', 'Button variants|Text, number, textarea, search|Select, multi-select, combobox|Checkbox, radio, switch|Slider and range|Stepper|Color picker|Date and range picker|File drop zone|Field wrapper', 'atoms/inputs.js', 'inputs'],
    ['Overlays and feedback', 'Tooltip|Popover|Dropdown|Context menu and submenu|Modal|Drawer|Toast|Banner|Spinner|Skeleton|Confirm dialog|Empty state', 'atoms/overlays.js', 'overlays'],
    ['Navigation', 'Breadcrumb|Pagination|Sidebar item|Command palette|Workspace switcher', 'atoms/navigation.js', 'navigation'],
  ]],
  ['display', 'Universal display', 33, [
    ['Single values', 'Value (auto-formats by type)|Stat with count-up|Delta badge with trend arrow|Status dot with pulse|Tag, chip, pill|Counter bubble|Rating|Key-value row', 'display/values.js', 'values'],
    ['Measures', 'Progress bar|Ring|Segmented bar|Gauge|Meter with target marker|Score dial|Bullet bar', 'display/measures.js', 'measures'],
    ['Series and sets', 'Sparkline|Mini bars|Heat cell strip|Calendar heat grid|Stacked share bar|Rank list with change arrows|Timeline bar', 'display/series.js', 'series'],
    ['Collections', 'Table|List|Tree|Card grid|Kanban lane|Timeline|Gallery|Rich cell (value + sparkline + delta in one cell)', 'display/collections.js', 'collections'],
    ['Renderer', 'Auto-picker: field type to best atom|Layout switcher (table, cards, graph)|Missing/loading/error states', 'display/renderer.js', 'renderer'],
  ]],
  ['charts', 'Charts', 36, [
    ['Chart parts', 'Axis (linear, time, category, log)|Tick|Gridline|Axis label|Legend and legend toggle|Tooltip|Crosshair|Data label|Threshold line|Annotation marker|Brush/zoom|Chart empty, loading, error', 'charts/parts.js', 'chart-parts'],
    ['Marks', 'Bar|Line|Area|Point|Arc|Heatmap cell|Flow link|Candlestick or range', 'charts/marks.js', 'marks'],
    ['Full charts', 'Line|Area|Bar (grouped, stacked)|Donut and pie|Scatter and bubble|Heatmap|Funnel|Sankey|Radar|Treemap|Geo map', 'charts/render.js', 'charts'],
    ['Display as...', 'Data descriptor contract|Chart resolver|Valid-options context menu|Chart shell (table/graph without losing state)|Export (PNG, PDF, copy link)', 'charts/shell.js', 'chart-shell'],
  ]],
  ['workspace', 'Workspace', 14, [
    ['Panels', 'Panel icon (collapsed form)|Icon-to-panel expand transition|Drag handle|Resize handle|Snap guides|Pin and favorite|Selection outline|Multi-select box', 'components/canvas.js', 'panels'],
    ['Canvas', 'Background layer|Minimap|Connector line between panels|Zoom and pan|Undo/redo toast|Saved layouts', 'components/canvas.js', 'canvas'],
  ]],
  ['effects', 'Alive and fun', 21, [
    ['Motion', 'Number ticker|Bar grow-in|Line draw-on|Staggered fade|Hover lift|Spring on drag', 'effects/motion.js', 'motion'],
    ['Ambient', 'Animated gradient|Grain or particle layer|Glow on live data|Shimmer on loading', 'effects/ambient.js', 'ambient'],
    ['Reward', 'Confetti burst|Badge unlock pop|Click ripple|Streak flame|Milestone medal|Emoji reaction', 'effects/rewards.js', 'rewards'],
    ['Personality', 'Custom empty-state art|Mascot slot|Theme swatches|Accent picker|Sound cues (optional, off by default)', 'effects/personality.js', 'personality'],
  ]],
  ['business', 'Business presets', 17, [
    ['Ads and growth', 'Campaign status chip|Budget bar with pacing marker|ROAS, CTR, CPC, CPA tiles|Audience pyramid|Impressions by region map|Conversion funnel|A/B test with confidence|Ad creative preview frames|Platform icons|Flight-date timeline', 'presets/business.js', 'business'],
    ['General business', 'Goal tracker with forecast line|Leaderboard|Anomaly alert (spend up 40%)|Pipeline stages|Invoice or revenue tile|Task and owner row|Report export and share', 'presets/business.js', 'business'],
  ]],
];
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function implementationSource(demo, order, fallback) {
  if (demo === 'utilities') return ['core/scales.js', 'core/format.js', 'core/format.js', 'core/format.js', 'core/descriptor.js'][order];
  if (demo === 'panels' && order < 4) return 'components/panels.js';
  if (demo === 'chart-shell') return ['core/descriptor.js', 'charts/render.js', 'charts/shell.js', 'charts/shell.js', 'platform/export.js'][order];
  return fallback;
}
export const CHECKLIST_LAYERS = Object.freeze(definitions.map(([id, label, expected, groups], index) => {
  const items = groups.flatMap(([group, labels, source, demo]) => labels.split('|').map((name, order) => Object.freeze({ id: `${id}-${slug(group)}-${order + 1}`, name, group, layer: id, layerNumber: index + 1, source: implementationSource(demo, order, source), demo, variant: order })));
  if (items.length !== expected) throw new Error(`${label}: expected ${expected}, found ${items.length}`);
  return Object.freeze({ id, label, expected, items: Object.freeze(items) });
}));
export const CHECKLIST = Object.freeze(CHECKLIST_LAYERS.flatMap(layer => layer.items));
if (CHECKLIST.length !== 194) throw new Error('Master checklist must contain 194 entries');
