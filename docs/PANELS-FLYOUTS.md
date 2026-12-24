# Panels and flyouts: implementation contract

Inherits [PANELBASE.md](../PANELBASE.md) and [ARCHITECTURE.md](ARCHITECTURE.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

## Change procedure

Follow [AGENTS.md](../AGENTS.md) and the system-specific verification below.

## Current design brief

User requested tighter, readable tools, no workspace introduction banner, small integrated titles instead of full-width visual bars, and tabs that physically travel with flyouts. The visual direction is restrained instrument surfaces: thin outlines, clipped lower corner, small accent marks, no extra card inside each metric. This is original CSS and JavaScript.

## Panel system

- Title is inside the box at the upper left. Close is always visible at the upper right; the compact location selector sits beside it. The 26px row has no separate fill or divider, so it reads as part of the surface.
- Drag and keyboard movement are attached to the title handle. Its existing public methods and panel-change events remain unchanged.
- Location and close controls are always visible and keyboard reachable. Touch devices use larger targets.
- The body scrolls internally, without a visible scrollbar. A 12px cut at the lower right is visual, not a content layout column. Padding keeps text away from the edge.
- The outer shape uses pseudo-elements; the header is inside that shape and outside the scrolling body's clipping area.
- Closing floating panels hides, never deletes, their content. Narrow owners stack ordinary floating panels; explicit free-layout panels remain floating. Passive fitting must not commit new saved geometry.

## Flyout system

- A flyout is the same panel in an edge state, never a copied or remounted content tree.
- The host moves one panel width/height offscreen when closed, and translates to its open position. The tab is attached outside the host, so it travels with the panel and stays visible when closed.
- Left/right use horizontal translation, top/bottom use vertical translation. Clip corners and directional glyphs indicate the exposed edge and opening/closing direction.
- Default travel is 280ms with a fast ease-out; reversing during motion uses the browser's CSS transition interpolation. No timer controls logical open state.
- Closing immediately makes the content shell inert and returns focus to the tab. The shell remains visually available only for the closing animation, then visibility becomes hidden. Opening removes inert and focuses close control. Every focus transfer uses preventScroll so translated content cannot scroll its owner or page.
- Reduced motion disables transitions, including the delayed visibility change. The tab itself is never inert merely because its content is closed.
- Multiple flyouts can coexist. Tab packing and Escape order belong to workspace composition. No backdrop or modal focus trap was introduced.

## Relevant files and checks

Component: `dist/components/panels.js`. Shared bounds: `dist/core/layout.js`. Tokens: `dist/tokens.css`. Composition: `dist/index.html`, `style.css`, `app.js`.

Run syntax/core tests; run verify.html for title width, content continuity, all four travel directions, closed-content inert state, focus return and lifecycle checks. Manually inspect theme readability, action reveal, dragging, reduced motion, rapid toggle, scrolling and narrow layout. Record actual checks rather than assuming a pass.

## Public visual tokens

`--panel-bar` controls the compact title handle height; `--panel-cut` controls the clipped corner; `--flyout-duration` controls travel and closing visibility delay. Existing shell/header/body/tab parts remain available. The title row stays visually continuous with the content surface; controls are always available. Desktop workspace overflow uses clip to prevent an off-canvas flyout from creating a scrollable canvas.

## Content adaptation — panel displays what it has at whatever size (owner direction 2026-12-24)

A panel knows its content — buttons, swatches, tools, whatever is inside it. The content adapts to the panel's actual size, not to a mode or a flag. Big panel: content spreads out and fills the space. Small panel: content condenses — fewer items visible, scroll for the rest if there are more than fit, no scroll if everything fits. A color swatch panel at full screen shows all the colors. The same panel as a small bar shows 4 swatches and scrolls. If there are only 4, it doesn't scroll. The panel just displays what it has.

The panel contract already provides `.layoutContext` with `{width, height, placement, visible, size}` and CSS container queries with width buckets (compact < 480px, regular < 800px, wide). The bones exist. This work is about making every tool's content properly responsive to its own container size — not a phone mode, not a compact mode, just displaying correctly at any size. This is what makes phone layout not a separate problem: the panel is whatever size it is, and it handles it.

This is core panel-base architecture. It applies to desktop resizing, bar placement, flyout widths and phone viewports equally. Each tool's content owns its own adaptation; the panel system does not guess or override.

## Atom/workspace extraction

Panel information now also has size-dependent representations. `minimized` retains the full content and uses a movable summary tile; closed flyout tabs can carry the same live data. The shared summary/preview contract and required tests are in INFORMATION.md. Close semantics remain unchanged.

Panel surfaces, scroll behavior, select/icon-button controls and edge-tab chrome now come from shared atoms. Direction rules are generated from core/docking.js. Geometry reads tokens; controller options own tabStart/tabGap/stackBelow. PanelWorkspace observes direct children, labels and dimensions and scopes Escape to its owner. No demo IDs or index-based tabs exist inside the component/controller. See ATOM-API.md for reuse and current overflow limits.

## Optional canvas additions (0.5)

The earlier opt-in corner resize was superseded by the default eight-handle contract below. Pointer dragging or focused arrow keys change size. pinned prevents title movement and resizing; favorite marks its grip. Floating minimize/restore uses a short Web Animations scale transition and skips it for reduced motion. The content nodes remain mounted.

CanvasWorkspace adds virtual-world pan/zoom, selection, guides, connections, minimap, layout history and named geometry snapshots. Panel pointer coordinates account for owner scale. Docking attaches to the virtual-world edge. Canvas disposal removes controller-owned listeners/observers/overlays; the caller owns its DOM. New browser contracts are in library-checks.html, and real keyboard/page scenarios in scripts/browser-check.mjs.

## Top bar placement

An owner with `data-panel-bars` enables compact `placement="bar"` panels. They remain direct children of that same bounded owner alongside floating and flyout panels. No content is cloned, reparented or remounted during placement changes. The same shell, slot, title handle, location menu, close and minimize controls remain in use. Compact bar actions appear when the grip/header is hovered or focused; the title remains the panel's accessible name. Minimize first floats the panel, then uses the existing minimized representation.

`dock('bar')` places a panel in the top bar; `dock('floating')` and the four edges leave it. The location select supplies the keyboard alternative. Drag the grip out to float; release a floating panel over the top bar to insert it there. In the bar, Left/Right on the grip reorder and Down floats. A pinned panel cannot be dragged or reordered. `bar-order` sets ordering; `--bar-preferred-width` supplies a preferred width (240px fallback). Rows are 40px tall and wrap within owner width; oversized widths are bounded. Even an empty bar retains one row as a drop target.

`PanelWorkspace` sets `--panel-bar-height` and panel geometry (`--bar-x`, `--bar-y`, `--bar-width`). Floating movement respects the reserved bar height. Stacked mobile layout retains stored floating coordinates, so returning to desktop does not replace them with stack offsets. This version provides one wrapping top bar area per owner; additional independently positioned bar areas are not implemented.

Application snapshots store validated placement and order. The demo's `workspaceRevision: 1` marks the expanded owner coordinate system; older saved canvas y coordinates receive a 40px offset once on restoration. Notes and existing panel states are preserved. Explicit Layout restores the application's captured default visibility as well as geometry, so reserved hidden extension panels stay hidden; custom notes remain. Bar summaries are not substituted for arbitrary content: tools retain their own content and may scroll in their compact body; use the location menu to float a larger editor.

Flyout tabs anchor to their exposed panel edge (left/top: after the body; right/bottom: before it). Bar-enabled owners reserve the bar height above side/top flyouts, retaining reachable tabs and existing Escape/focus behavior.

A bar-enabled owner may reserve an end-aligned panel using `bar-align="end"` (the last requesting panel in bar order). Other panels wrap around its first-row space. User drag/drop insertion or keyboard reordering clears the moved panel's end preference; the app persists alignment with geometry and explicit Layout restores defaults. This is general workspace geometry, not account-specific behavior. See PROFILE-COMMUNICATIONS.md for its first application.

## Shared adaptive panel contract (2026-11-14)

This supersedes the earlier corner-only resize and edge-drag restrictions. Every Base panel is resizable by default; `resizable="false"` is the explicit opt-out. Eight native, labelled edge/corner handles support pointer capture and arrow keys. Floating resize preserves the opposite edge, respects minimum size and owner bounds, and keeps content mounted. Pinned/minimized panels cannot resize. Resizing a compact bar or stacked panel first floats it. A docked flyout remains anchored while resizing its width/height; its anchor edge does not move. `--flyout-width` and `--flyout-height` preserve resized axes across placement changes, with existing size/span tokens retained as defaults.

Dragging the title handle past a five-pixel intent threshold detaches a flyout or top-bar panel without reparenting/remounting its contents. Arrow keys on a flyout handle also detach before moving. Explicit movement/resize overrides narrow-screen auto-stacking through `free-layout`; untouched panels retain the existing narrow-screen fallback. Pointer cancellation/lost capture ends the gesture and clears docking previews. A workspace previews targets within 24 logical pixels of its edges and docks on release; the existing top-bar target takes precedence inside the reserved bar. Outside or ordinary interior drops remain floating. Dropdown placement stays available for keyboard/explicit defaults.

The body establishes a named `panel` inline-size container. `.layoutContext` is an immutable measured snapshot `{width,height,placement,visible,size}`; `panel-layout` publishes changes. Width buckets are compact below 480px, regular below 800px, otherwise wide; CSS container queries use actual dimensions. Resize observation and listeners disconnect with the panel. Context contains no business data or storage/network behavior.

Shared layout/input styles constrain roots and controls, wrap row stacks, reflow grids/split panes and keep overflow inside the panel. Collections use their own container width for compact labelled rows/cards and wide tables. Content keeps its own semantics: a form remains a form, charts/media preserve their rendering contract, and unadapted custom content remains scrollable. Panel Base never guesses private fields or reconstructs arbitrary embedded applications. Hosts supply richer card/preview renderers explicitly. Raw iframe content must implement its own responsive layout.

Base demo snapshots and canvas layout snapshots retain validated floating/flyout dimensions and explicit free-layout state. The demo's Layout reset restores its captured default sizes/placement while preserving note data. Merchant still has its existing in-page placement lifecycle; this change does not add account layout persistence.

Verification entry: `/panel-layout-checks.html`, driven with native pointer input by `scripts/merchant-browser-check.mjs`. Existing verify/library/atom and Merchant checks remain regressions. Native pointer tests cover all eight resize handles and title-bar tear-off from all four edges at desktop/mobile widths; fixture results are separate from every physical device/browser combination.

Shared layout persistence is now available through `PanelWorkspace.snapshot()/applyLayout()` and the separate scoped platform settings adapter; see PANEL-SETTINGS.md. Merchant now binds it, superseding the earlier in-page-only limitation. A docked panel's narrow stack attribute controls viewport geometry and no longer causes resize to detach it.

## Configurable minimization (2026-11-15)

Trigger: the panel's minus button or `minimize()`. A controlled workspace defaults to `minimizeTo: 'icons-bottom'`: the same panel becomes a 44px native restore button in a centered bottom group inside the visible owner. `icons-center` centers that group vertically; icons wrap on narrow owners. The title and supplied summary remain available through the accessible restore name and information preview. Click/Enter/Space restores the full panel with its original size, position, edge/bar placement and content nodes. Icon layout uses separate transient coordinates; it never overwrites full geometry, moves drafts or fetches data. Docked panels minimized as icons hide their duplicate edge tabs. Icons are workspace-positioned rather than draggable tiles.

`flyout-left|right|top|bottom` instead docks the panel to the chosen edge and closes it. Its tab reopens it; the title/location controls and resize handles remain available. Floating dimensions seed its flyout dimensions. `tile` retains the original movable live summary. Standalone panels without a workspace controller retain that original behavior. `panel-minimize-request` is a cancelable host-policy event; `minimizeTo('icon'|'tile')` renders the panel representation. Panel Base's controller owns destination/packing, components own visibility/inert/focus/restore, and the host owns settings I/O. No atom knows account, workspace positions or persistence.

`PanelWorkspace.configure({minimizeTo})` validates the finite choices and emits `workspace-settings-change`; snapshots include only the public workspace preference. `workspaceSettings(controller, root)` supplies the reusable native select, with explicit disposal. Merchant exposes it through Panel settings; Base through Appearance & header; Canvas through its toolbar. Legacy snapshots default to bottom icons. Existing minimized tiles migrate to the workspace representation on layout. Canvas supplies its bounded viewport so icons remain visible while panned/zoomed; snapshots retain full coordinates rather than icon coordinates. Individual panels remain full-size resizable after restoration, subject to owner bounds and pinning.

This supersedes the previous workspace default of in-place minimized tiles and the earlier absence of a shared minimized group. Close/hide remains separate; a user can still reopen closed panels through the host's existing launcher.

Changing from icon mode to tile/flyout mode also converts already minimized panels through their retained full representation before applying the destination; it cannot strand an inert full panel behind a tab. Changing between icon placements repacks the group without changing full geometry.

## General panel groups

Panel settings now provides ordinary groups independent of panel positions, optional touching row/column attachment, relative-position locking and group minimize/restore/close. Native dragging and keyboard movement share bounded group geometry; group operations retain existing panel identities and contents. Pinned constraints, resize/reflow, rejected-attachment rollback and saved metadata are defined in PANEL-GROUPS.md. No group requires a particular kind of tool.

## Header tabs and tabbed groups

Panels expose optional `header-tabs`/`group-tabs` slots for compact native tab bars. Workspace group presentation, shared frame behavior, keyboard semantics and the section-tab helper are specified in [PANEL-GROUPS.md](PANEL-GROUPS.md#tabbed-groups-and-compact-section-tabs-2026-11-17). Body content remains mounted.

## Generalized panel-owned flyouts (UC-18)

The existing housing now supports explicit recursive panel ownership through `PanelWorkspace.attachFlyout`, `flyoutOwner` and `releaseFlyout`. Four edges, inward/outward, full/pixel/proportional spans, alignment/offset/depth and bounded dimension recovery use the shared geometry. Descendants follow owner movement/resize, suspend while the owner is unavailable, and retain mounted content/open states. Workspace-edge docking remains inward. [Approved API, visibility/focus/groups/lifecycle and addon manifest contract](PANEL-OWNERSHIP.md).

Closed panel-owned hosts enforce pointer-events:none, while their native tabs (and open shells) remain interactive. This prevents the translated invisible host from intercepting the owner's controls under external/embed panel styles. Verified by UC-15 native Undo/Apply/drag checks in the existing extracted-addon runner.

## Passive geometry fitting (verified candidate)

`BasePanel.move()` commits explicit movement to `--x`/`--y`; `fitPosition()` projects owner bounds through transient `--fit-*` presentation tokens without replacing stored `--x`, `--y`, `--w`, or `--h`. Workspace layout, resize, initial connection and reopen/restore fitting preserve requested geometry. Explicit placement and resize actions may change saved state. Responsive stack/floating transitions and legacy snapshot migration passed the full browser regression at `3e2fafc5c1823ac74c2289c89e936ff905a0cbb2`; see SYSTEM-CONSOLIDATION for scope and limitations.


## Narrow viewport edge-tab overflow

World Developer native phone verification exposed later edge tabs beyond the viewport. PanelWorkspace now packs measured tab lengths into additional inward lanes in stacked mode, preserving order, native controls and mounted content. Measured left/right gutters reserve these lanes. Closed stacked flyouts keep their attached navigation tabs above scrolling panels; their hidden content remains inert. This also protects horizontal edge tabs during long-page scrolling. Pure positions stay in core/docking; panel chrome consumes transient --tab-lane-offset. Desktop offsets and saved panel geometry remain unchanged. The actual phone authoring scenario is a full browser regression. This does not promise unlimited lanes or fitting an individual label longer than the available edge; ordinary Tools/open controls remain available.
