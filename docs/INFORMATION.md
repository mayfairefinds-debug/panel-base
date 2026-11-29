# Information across sizes

Inherits [PANELBASE.md](../PANELBASE.md) and [LAYERED-KIT.md](LAYERED-KIT.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

## Intent / process

User requested a panel's information to survive at smaller sizes: full content, small preview, top values, first value, signal/icon. A letter guessed from the title is not a meaningful summary. Read this contract before changing summary, preview or minimization; follow AGENTS.md and test content continuity, live updates and keyboard behavior.

The optional placement question was presented during implementation. The original composition used a movable minimized tile. Current workspace minimization choices are documented in the later update below and PANELS-FLYOUTS.md. Placement policy can change independently of summary data/rendering.

## Layer ownership

- Core: validate an explicit summary; select detail from available width; format compact values; generate tracker points and viewport-safe preview coordinates. No DOM, IDs, sales assumptions or backend calls.
- Summary atom: render the supplied model at measured size, using inherited tokens. It knows metrics/status/tracker, not panel behavior.
- Preview component: a small themeable content surface in the browser top layer, anchored/clamped to the viewport. It hosts slotted content; no copied panel form or data fetching.
- Panel: preserve its content node while full/minimized/docked; own minimize/restore controls and pointer/keyboard movement. Forward one summary model to its small representations.
- Composition/service: decide important values/order and feed updates to both full view and summary. No DOM scraping, inferred initial letters, guessed KPI, fabricated tracker or hidden network coupling.

## Summary contract

Model: label, icon, optional status {label,tone,live}, ordered items [{id,label,value,format,currency}], optional tracker {label,values}. Data is copied/validated; text remains text. Caller defines priority by order. Every data update refreshes minimized tile, flyout summary and preview from the same snapshot. A panel without a supplied model falls back to its actual title + generic icon, not a guessed business metric.

Auto detail is based on the summary element's available width, with configurable thresholds. Signal shows icon/status/small tracker; primary adds the first value; compact adds up to three ordered values; preview adds labels and longer context. Explicit detail can pin a representation. Hidden values remain available through the small representation's accessible description/preview. Decorative motion is only enabled by explicit live status, and honors reduced motion.

## Panel states

Full floating, minimized floating, open docked and closed docked are views of the same panel identity. Minimize keeps full content mounted and inert/hidden. Restore retains values/listeners and does not fetch or recreate content. Minimize on a docked panel closes its flyout. Close retains its existing hide/close contract. Minimized tiles have a separate drag handle and a native restore button, so dragging is not mistaken for activation.

Preview appears for a closed flyout tab/minimized tile on hover or keyboard focus, can be hovered itself, and dismisses on Escape, leaving the trigger, opening/restoring the panel, or navigation/disconnect. It is a read-only view of summary information, not a cloned interactive form. Text tooltip and information preview remain distinct contracts.

## Public APIs

```js
panel.summary = {
  label: 'Sales overview',
  icon: 'chart',
  status: { label: 'Demo feed', tone: 'success', live: true },
  items: [
    { id: 'revenue', label: 'Revenue', value: 2840, format: 'currency', currency: 'USD' },
    { id: 'orders', label: 'Orders', value: 24, format: 'number' },
    { id: 'visitors', label: 'Visitors', value: 128, format: 'number' },
  ],
  tracker: { label: 'Recent demo revenue', values: [2500, 2660, 2840] },
};
panel.minimize(); // Same panel and input nodes, smaller representation.
panel.restore();
// On every real source update, assign the next summary snapshot.
```

This data contract is independent of Sales, panels and accounts. A notes tool can supply one text item and a note icon; an activity tool can supply a count/status/tracker. The application owns accuracy, priority, stale/error status, units and sampling. No DOM scraping is used. Summary information itself is not persisted as live business data; application settings persist the minimized state and selected tile size only.

### base-summary (portable atom)

Import `atoms/summary.js` or the barrel. `.data` accepts the model above; getter returns a copied, frozen snapshot. Assign `null` to revert to attribute shorthand. `.description` returns readable full values.

Attribute shorthand supports label, icon, value, value-label, format, currency, status, tone, live. Explicit data takes precedence over content shorthand. Attributes detail and max-items control presentation independently of data. `detail="auto|signal|primary|compact|preview"`; max-items defaults to 3 (up to 10 in compact/preview). Item order defines priority. Runtime updates remain text; unknown icons render no injected markup.

Auto thresholds are available content widths: primary-at=64, compact-at=160, preview-at=260, all configurable ordered numbers. ResizeObserver uses the element's size, not screen width. Hidden/zero-width elements choose signal until measured. Signal has no number cells; primary shows one; compact/preview show the configured count. Small views use compact number notation; preview shows the normal formatted value. Currency currently uses whole units; this is configurable code in core rather than a guessed financial precision policy.

Parts: heading, label, status, items, tracker. Tokens: --summary-icon-size, --summary-gap, --summary-value-size, --summary-primary-size, --summary-compact-size, --summary-tracker-height; shared colors/status tokens apply. `--summary-motion:paused` pauses decorative live indication without freezing data. Reduced motion disables it. Tracker uses caller-provided finite samples only, retaining the most recent 60. No goal/progress percentage is invented.

### base-tab

Optional `.summary` accepts the same model and `summary-detail` pins a level; null removes the data-bearing summary. `--tab-summary-width` controls available summary width (72px default), `--tab-summary-padding` its padding. It stays live while a flyout is closed. The native button's accessible name includes all summary values, even when they are visually reduced. Without a summary, icon + text label remain available. The tab never decides which metric is important.

### base-panel

New APIs: `.summary`, `.minimize()`, `.restore()`; boolean `minimized` applies to floating panels. New Minimized/Restored panel-change actions use the existing event envelope. `icon` supplies fallback artwork; summary-detail controls the minimized renderer; tab-detail controls the edge renderer. Restore focuses the title, clamps floating bounds and retains input identity. Minimize on an edge calls close, retaining its summary tab.

Tokens: --minimized-width (192px default), --minimized-height (112px default), plus existing surface/control tokens. This version keeps a movable floating tile where the panel was; the composition can move it through the existing move/dock APIs. Stacked narrow-layout rules still belong to the workspace controller. Main appearance settings offer signal/primary/top-three tile sizes. Atom Lab has a continuous size control for both tile and tab.

### base-preview

Import `components/preview.js`. Slotted content is the small information surface. `.show(anchorElement)`, `.hide()`, `.open`, `.scheduleHide()`, `.cancelHide()` are the owner hooks. Native auto popovers render in the browser top layer; outside click dismisses, Escape is handled before workspace shortcuts. No focus is moved into the read-only preview. Content-size changes are repositioned; window resize or owner-page scroll dismisses it. Disconnect releases timers, observer and open listeners.

Parts popup/surface; --preview-width defaults 320px and --preview-padding 14px. Size is bounded to the viewport with an 8px margin, positioning flips/clamps near an edge. Use a modern browser supporting the [native Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API); this is deliberately a platform implementation, not a custom z-index overlay.

## Try it

Open `/atoms.html`, section “The icon is information.” A deterministic demo source updates full metrics, the adjustable small view, minimized tile, edge tab and preview. Pause stops the source indicator and values together. Type in the full tool before minimizing/docking/restoring to check content continuity. The main Sales overview has the same summary mechanism, driven by its existing demo source; Notes supplies its own text summary.

## Verification

Pure tests: malformed data, order/zero values, width thresholds, compact number formatting, constant tracker data, viewport edge clamping. Browser contracts: measured detail, runtime update at each size, tab forwarding, no default invented KPI, minimize/restore identity, input continuity, movement, inert states, focus without scrolling, preview top-layer/clamping/dismissal, state restoration and cleanup.

## Workspace minimization update (2026-11-15)

Controlled workspaces now default to a centered bottom icon group, configurable to center-screen icons, an edge flyout or the original in-place summary tile. This supersedes the earlier initial placement choice. The summary model remains unchanged and supplies the icon's accessible information and preview; no new inferred business data is introduced. Full geometry/content remains mounted and returns through the native restore button. Standalone panels and explicit `minimizeTo: 'tile'` retain the original tile movement contract. Read PANELS-FLYOUTS.md and PANEL-SETTINGS.md.
