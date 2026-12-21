# Atom usage and gallery maintenance

Inherits [PANELBASE.md](../PANELBASE.md) and [ATOMS.md](ATOMS.md). The specialized behavior below applies to this capability, not to every host or composition.

Start with ATOMS.md for the earlier contracts and KIT-API.md / LAYERED-KIT.md for the complete kit. The full interactive reference is `/library.html`; `/atoms.html` remains the focused earlier bench with regressions at `/atom-checks.html`. The latter does not read/write the demo workspace's saved state.

For information-bearing icons, adaptive summary data, minimized panels and small preview surfaces, read [INFORMATION.md](INFORMATION.md). The lab's continuous-size bench uses one explicit data source across all representations.

## Import only what you need

```html
<link rel="stylesheet" href="./dist/tokens.css">
<link rel="stylesheet" href="./dist/atoms/atoms.css">
<script type="module" src="./dist/atoms.js"></script>
<button type="button" data-atom="button" data-variant="primary">Run</button>
<button type="button" data-atom="icon-button" aria-label="Close tool">
  <base-icon name="close" aria-hidden="true"></base-icon>
</button>
<base-field label="Project" hint="Required native form field.">
  <input data-atom="input" name="project" required>
</base-field>
```

Individual modules are atoms/icon.js, field.js and tab.js. Native style atoms only require atoms.css. All use fallbacks when tokens.css is omitted. Do not replace native disabled, required, checked, type, name or validity with copied custom state.

## Native atoms

`data-atom`: text, button, icon-button, input, textarea, select, toggle, badge, status, surface, divider, progress, spinner, scroll, key.

Buttons: `data-variant="primary|quiet|danger"`; default has a thin border. Text: `data-variant="label|title|muted"`. Badges/status: `data-tone="accent|success|warning|danger"` or neutral default. Use native events/properties. Include visible text or aria-label on icon controls, and accessible names on progress/scroll regions. Set type=button for non-submit buttons in forms.

Surface owns its pseudo-elements and visual outline; the owner supplies layout and content. Scroll does not set height: bound its size and provide tabindex=0 when keyboard scrolling is needed. Static badges do not announce changes unless the application chooses a useful live-region policy. Spinner is visual; supply status text.

## Behavioral atoms

### base-field

Attributes label, hint, error update immediately. Place one native input/textarea/select in light DOM. The field creates a real label, stable helper IDs, and preserves external aria-describedby references. Explicit error text sets aria-invalid; clearing restores the original invalid attribute. It does not decide business validation or submit anything.

Replacing/reconnecting the control updates associations without duplicate labels. Generated helper elements are implementation details. Requiredness, name, value and validity stay native. Multi-control groups need a separate fieldset contract.

### base-icon

Attribute name selects finite original artwork: close, minus, plus, chevron-left/right/up/down, search, check, settings, grid, info, warning, refresh. ICONS is the exported source map. Unknown/prototype names render no artwork. SVG is decorative; put meaning on the control or an accessible wrapper. Theme with currentColor and --icon-size. Part: svg.

### base-tab

Attributes: label, edge (four physical edges), boolean expanded, boolean disabled, optional accessible-label. Property .expanded reads/writes boolean state. .focus(options) delegates to its native button. Native click bubbles/composes to the owner; the tab does not toggle itself or open a panel. Disabled controls cannot activate.

Parts: control, label. Tokens: --tab-cut, --tab-pad-block, --tab-pad-inline, --tab-gap, --tab-font and shared colors. Edge metadata supplies orientation/direction. Labels stay text.

## Theme and updates

Shared colors and presets reach light DOM and shadow components. Atomic geometry: --control-height, --control-pad, --control-gap, --control-font, --icon-size, --focus-width, --atom-cut. Typography: --text-size, --text-leading, --label-size, --label-spacing, --heading-size. Semantic feedback: --success, --warning, --danger. Override on root or an ancestor for a subtree theme.

Update native properties/element attributes: `button.textContent='Run again'`, `input.disabled=true`, `tab.expanded=true`, `field.setAttribute('error','Choose a project')`. No app.js or global event bus is required.

## Configurable flyout composition

```js
import { PanelWorkspace } from './dist/components/workspace.js';
import './dist/components/panels.js';
const host = document.querySelector('#my-tools'); // positioned and bounded
const workspace = new PanelWorkspace(host, { tabStart: 16, tabGap: 6, stackBelow: 620 });
workspace.configure({ tabGap: 10 });
// On removal:
workspace.dispose();
```

The controller owns direct child panels. It observes additions, labels, edges, dimensions and owner resize, batching work once per frame. layout() forces a pass; panels returns owned panels; options returns a copy. Escape is scoped to events inside the owner. stackBelow:0 disables stacking. Dispose is final; create a new controller for a new lifetime.

Panel tokens: --flyout-size (depth), --flyout-span (along-edge length), --dock-inset (body's along-edge starting margin), --dock-gutter (canvas cross-edge margin), --dock-clearance (available-size reserve), --flyout-duration, --flyout-easing, --panel-cut, --panel-bar. Tab offsets are measured, not inferred from labels or child indices.

Defaults are useful defaults (side depth 320px, horizontal depth 220px, horizontal span 550px); override without changing source. Four physical directions remain a finite geometry table, not four separate flyout implementations.

Public panel APIs .tabElement and .focusTitle() keep callers out of shadow selectors. Parts additionally export tab-control and tab-label from the nested atom. Floating bounds update on owner resize. The demo's header offsets/sample content are composition choices.

## Bar-enabled panel owners

Set `data-panel-bars` on the positioned owner to enable compact `placement="bar"` for its direct child panels. `PanelWorkspace` packs and wraps them, reserves `--panel-bar-height`, and handles pointer insertion and keyboard order. `bar-align="end"` reserves one panel at the right of the first row; dragging/reordering that panel clears this preference. `bar-order` stores order; `--bar-preferred-width` sets preferred size. The panel's native location control includes Top bar only for enabled owners. All placements retain the same node tree. Programs choose initial placement; the application persists user changes. See PANELS-FLYOUTS.md for full behavior and current single-area scope.

## Add or update an atom

1. Find actual callers and missing behavior; read ATOMS.md. Ask about material undefined semantics.
2. Prefer scoped CSS on native HTML. Add a custom element only for useful behavior.
3. Implement in atoms/, export through atoms.js as needed, inherit tokens, release resources.
4. Add one entry with authored states/markup/source to atoms/catalog.js. The lab renders/searches it automatically; do not hand-maintain a second example list.
5. Add meaningful browser checks for behavior. Run syntax/core checks; inspect keyboard, themes, disabled/error/loading states and narrow layouts.
6. Update system documentation and STATUS.md with actual outcomes.

## Known scope limits

Tab packing is sequential; an overflow menu is not implemented when more tabs exist than fit an edge. The earlier base-tooltip keeps its documented positioning limits. The full kit now includes viewport-clamped native popovers/tooltips, contextual action disclosures, general avatars and dialogs; see KIT-API.md. Accounts and authorization remain future service layers.

## Adaptive layout update

Panel resize handles are now enabled by default on all eight edges/corners; `resizable="false"` opts out. Flyout title handles can detach, and PanelWorkspace supplies edge-drop previews. The named `panel` CSS container and immutable `layoutContext`/`panel-layout` event expose the actual available space. Native layout atoms use shared `responsive.css` through `atoms.css`; row stacks expose `data-direction="row"` and wrap, while fields and grids constrain to available width. This supersedes the earlier opt-in single-corner resize description. See PANELS-FLYOUTS.md and COLLECTIONS.md for full contracts.

Workspace minimization now defaults to bottom-centered restore icons. `configure({minimizeTo})` supports center icons, four `flyout-<edge>` targets and legacy `tile`; `workspaceSettings(controller, root)` exposes native controls with host-owned persistence. This is component/workspace policy, with no atom position/storage logic. See PANELS-FLYOUTS.md and PANEL-SETTINGS.md.
