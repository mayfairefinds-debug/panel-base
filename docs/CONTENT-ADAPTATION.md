# Content adaptation: panels display what they have at whatever size

Inherits [PANELBASE.md](../PANELBASE.md) and [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md). This contract documents an existing architectural property, not a new feature.

## The idea

A panel knows its content. The content adapts to the panel's actual size. There is no compact mode, no phone mode, no breakpoint flag. The panel is whatever size it is — floating at 400×300, docked as a narrow flyout, squeezed into a 120px bar, filling a phone screen — and the content handles it.

Big panel: content spreads out and fills the space. Small panel: content condenses — fewer columns in a grid, wrapped rows, scroll for the rest if there are more than fit. If everything fits, it doesn't scroll. The panel just displays what it has.

This is what makes phone layout not a separate problem. A panel on a phone is just a panel at a small size. Desktop resizing, bar placement, flyout widths and phone viewports are all the same thing: a panel at some size, displaying its content.

## Why this works without any tool code

The panel system and atom CSS layer handle adaptation together. A tool puts atoms in a panel. The panel/atom layer handles the rest. No tool ever needs to check its own size or hide its own elements.

Three things make this work:

1. **The panel body is a CSS container.** Every panel body declares `container: panel / inline-size`. This is a named container query context. Any CSS rule can respond to the panel's actual width using `@container panel (width < Npx)`.

2. **The panel body scrolls.** Every panel body has `data-atom="scroll"`, which applies `overflow: auto` with hidden scrollbars. Content that doesn't fit the panel height scrolls. Content that fits doesn't scroll. The tool doesn't decide — the browser does.

3. **Layout atoms reflow.** `grid()` uses CSS `auto-fit` with a minimum column width — fewer columns when the panel is narrow, more when it's wide. `stack()` with `direction: 'row'` applies `flex-wrap: wrap` — items wrap to the next line when they don't fit. These are shared atoms, not per-tool code.

Together: a tool creates a grid of swatches at 28px minimum. At 240px panel width, that's 8 columns. At 120px, that's 3. At 80px, that's 2. The grid reflows, the panel scrolls if there's more than fits vertically. The tool never thinks about size.

## Existing implementation

### Panel body (panel-styles.js)

```css
.body {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  container: panel / inline-size;   /* named CSS container */
  overflow-wrap: anywhere;
  padding: 0 1px 5px;
  clip-path: /* angled corner */;
}
```

The body is `flex: 1` inside the panel shell's column flex. `min-height: 0` means it shrinks to whatever the panel allows. Content beyond that scrolls (via `data-atom="scroll"` on the element).

### Scroll atom (atoms.css)

```css
[data-atom=scroll] {
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}
[data-atom=scroll]::-webkit-scrollbar { display: none; }
```

Applied to the panel body element: `<div class="body" data-atom="scroll">`. Scrollbar is hidden — the content area is fully usable. Touch and wheel scrolling work. The panel body is both a CSS container and a scroll container.

### Layout context (panels.js)

```js
updateContext() {
  const body = this.shadowRoot.querySelector('.body');
  const width = body.clientWidth, height = body.clientHeight;
  const size = width < 480 ? 'compact' : width < 800 ? 'regular' : 'wide';
  this.dataset.panelSize = size;
  this.dispatchEvent(new CustomEvent('panel-layout', { detail: { width, height, placement, visible, size } }));
}
```

Fires on every resize via `ResizeObserver`. Sets `data-panel-size` on the panel element. Dispatches `panel-layout` event with measured dimensions. Tools can listen if they need to (canvas viewport recalculation), but most content never needs to — the CSS handles it.

### Grid layout (layout.js)

```js
grid(children, { min = '180px' }) →
  grid-template-columns: repeat(auto-fit, minmax(min(100%, ${min}), 1fr))
```

`auto-fit` means: fill as many columns as fit at the minimum width, expand them equally to fill remaining space. At any panel width, the number of columns is `floor(width / min)`. No breakpoints. No mode. Pure math.

### Row stack (layout.js + responsive.css)

```js
stack(children, { direction: 'row' }) → flex-direction: row
```
```css
[data-ui=stack][data-direction=row] { flex-wrap: wrap; align-items: center; }
```

Row stacks wrap. Items that don't fit on the current line wrap to the next. The panel scrolls if there are more lines than fit vertically.

### Container queries (responsive.css)

```css
@container panel (width < 480px) {
  [data-ui=split] { grid-template-columns: minmax(0, 1fr) !important; }
  [data-ui=panel-shell] > header, [data-ui=panel-shell] > footer { flex-wrap: wrap; }
  [data-ui=grid] { gap: 8px; }
}
```

Split panes collapse to single column. Headers wrap. Grid gaps tighten. These are shared rules — every panel gets them automatically.

## Rules for tools

A tool that follows these rules adapts to any panel size without writing any size-aware code:

1. **Use `grid()` and `stack()` for layout.** They reflow automatically. Set the `min` on grid to the smallest useful column width (e.g. `'28px'` for swatch buttons, `'40px'` for tool buttons, `'180px'` for form fields).

2. **Use atoms for controls.** Atoms have `box-sizing: border-box`, `min-width: 0` and percentage-aware sizing. They don't overflow their container.

3. **Don't set fixed heights on content stacks.** Let the panel body's flex layout and scroll handle vertical overflow. A stack with `padding` and `gap` is all you need.

4. **Don't check panel size in JavaScript.** If you're writing `if (width < 300)` to hide a button, you're doing it wrong. The CSS layer handles visibility through container queries. If an atom needs a new container query rule, add it to `responsive.css` — it applies to every panel everywhere.

5. **Don't duplicate atoms for different sizes.** Don't create "compact toolbar" and "full toolbar" variants. Create one toolbar. The grid reflows it.

## Rules for new atoms

An atom that follows these rules works in any panel at any size:

1. **Use relative units and tokens.** `var(--control-height)`, `var(--control-pad)`, not hardcoded pixel values. The panel's density tokens control sizing.

2. **Set `min-width: 0` and `max-width: 100%`.** Already applied by `responsive.css` on `[data-ui=stack]`, `[data-ui=grid]`, `[data-ui=field]`. New layout containers should do the same.

3. **Don't assume a minimum container width.** An atom might render in a 60px-wide panel bar. It should not break — it may show less, but it should not overflow or become unusable.

4. **If an atom has multiple elements, use `flex-wrap: wrap`.** Buttons in a row, tags in a list, controls in a toolbar — they should wrap, not overflow.

## Rules for new container queries

If a specific atom combination needs to change layout at a specific panel width, add a rule to `responsive.css`:

```css
@container panel (width < Npx) {
  .my-atom-class { /* adaptation rule */ }
}
```

This applies to every panel everywhere. It's shared architecture, not per-tool customization.

Don't create new container names. The panel body's `panel` container is the one context. All content inside any panel responds to it.

## What this covers

- **Desktop resizing.** Drag a panel corner — content reflows live.
- **Bar placement.** A panel in the 40px top bar shows what fits in that sliver.
- **Flyout docking.** A flyout at 320px wide shows a different column count than the same panel floating at 500px.
- **Phone viewports.** A panel filling a 375px phone screen is just a panel at 375px. The same CSS handles it.
- **Minimized restore.** Panel restores to whatever size — content adapts immediately.
- **Panel groups.** Grouped panels share space — each adapts to its own width.

## What this does NOT cover

- **Canvas/viewport content.** A drawing canvas, map or chart has its own coordinate system. It uses `layoutContext` and `panel-layout` events to recalculate its viewport. That's the content's job, not the panel/atom layer's.
- **Iframe embeds.** Raw iframe content implements its own responsive layout. The panel provides the container boundary; the embed handles the rest.
- **Semantic restructuring.** This is about spatial adaptation, not information architecture. A tool that shows a table at full width and cards at narrow width uses the collection system's existing `@container collection` queries and compact modes. Those are the collection atom's concern, already handled.

## Verification

Resize any panel to any size. Its content reflows and scrolls. No atoms overflow the panel boundary. No tool code references panel dimensions to show or hide content (canvas viewport recalculation is a valid exception). Container queries in `responsive.css` apply uniformly.

Existing check entry points: `panel-layout-checks.html`, `scripts/merchant-browser-check.mjs` and `scripts/browser-check.mjs` cover panel sizing at desktop and mobile widths.

## Relevant files

| File | Role |
|---|---|
| `dist/components/panel-styles.js` | Panel body CSS: container declaration, scroll via `data-atom`, flex layout |
| `dist/components/panels.js` | `updateContext()`: ResizeObserver, `data-panel-size`, `panel-layout` event |
| `dist/atoms/atoms.css` | Atom base styles: box-sizing, tokens, scroll atom |
| `dist/atoms/responsive.css` | Container queries: `@container panel`, `@container collection`, flex-wrap |
| `dist/atoms/layout.js` | Layout helpers: `grid()` auto-fit, `stack()` flex, `divider()`, `accordion()` |
