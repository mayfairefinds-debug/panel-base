# Android packaging — Space-as-app direction

Work ID APK. Inherits [PANELBASE](../PANELBASE.md), [ARCHITECTURE](ARCHITECTURE.md), [REGISTRY](REGISTRY.md), [PANELS-FLYOUTS](PANELS-FLYOUTS.md). Start at [SPINE](SPINE.md).

## Owner direction — 2026-12-24

A Space already is an app. The APK track packages a selected Space as a standalone phone app, not a wrapper around the full desktop workspace. Export Music → get a music app. Export Draw → get a drawing app. Export Merchant → get the merchant app.

Previous approach (shared Android host wrapping the whole program, `feature/reusable-android-host` at `55ad6d1`) is abandoned. That branch forked before Spaces, the registry restructure and responsive layouts; none of it applies. Do not reconcile or continue from it.

### Core ideas

1. **Panel-base on Android = same runtime, phone-shaped.** Flyouts are the primary layout — one or two panels visible at a time, edge-docked, with the existing flyout travel/inert/focus system. No free-floating multi-panel desktop arrangement on a phone screen.
2. **Export Space → APK.** Take the Space's registered tool set and package it as a standalone installable app. The registry already knows every tool a Space contains; that's the manifest.
3. **Config portability.** Build or customize a Space on desktop, export configuration, run it on the phone. Same tools, phone layout.
4. **Get a bad version running first.** Prove the runtime works in a WebView with flyout-only navigation before polishing layout or solving every permission. Ship ugly, iterate.

### Phone layout model

Desktop Panel-Base uses floating panels, bar placement, flyouts and canvas workspaces. On a phone:

- **Flyouts are primary.** Each tool is an edge flyout. Swipe or tab to switch between tools. The existing flyout system already handles inert states, focus return and animation.
- **Maybe split-screen panels** — two flyouts open side by side in landscape or on a tablet. Not required for the first version.
- **No free drag, no bar, no canvas workspace** in the initial phone layout. Those are desktop affordances.
- **The Space's tool list determines what's in the app.** Music's nine tools become nine flyouts. Draw's six tools become six flyouts.

### Packaging model

A Space entry in `dist/registry/spaces/` already declares its tool membership. The APK build:

1. Reads the Space's registered tools.
2. Collects the tool source, shared core dependencies and kit assets (the same closure the existing `package-panel-base.mjs` builder computes).
3. Wraps them in a WebView host with phone-layout composition instead of desktop composition.
4. Builds an APK with the Space's name, identity and icon.

Each exported Space is its own app with its own package ID, storage and identity. No shared "Panel-Base app" that switches Spaces — that's the website.

### What exists and what doesn't

| Exists | Doesn't exist yet |
|---|---|
| Registry with Space → tool membership | Phone-layout composition (flyout-only workspace) |
| Flyout system with travel/inert/focus | WebView host shell (Android project) |
| Responsive %-based layouts | Export/build pipeline (Space → APK) |
| Package builder with closure/hash checks | Config export/import between desktop and phone |
| Six Spaces with tool content | Any running APK |

### Sequence

1. **Phone-layout workspace composition.** A variant of `PanelWorkspace` that renders all tools as flyouts with tab switching. Test in a narrow browser viewport first — this is web code, not Android code.
2. **Minimal WebView host.** Android project that loads the phone-layout workspace for one hardcoded Space. No permissions, no bridge, no services. Prove the runtime runs.
3. **Space selection at build time.** The build reads a Space name, pulls its tools from the registry, assembles the payload, sets the package ID and builds the APK.
4. **Config export/import.** Desktop exports a Space configuration (tool list, layout, settings); phone imports and applies it.
5. **Per-Space polish.** Each Space may need phone-specific layout tweaks, permissions (camera for Merchant, audio for Music) and service connections. These come after the runtime works.

### Limits

- No live provider/service connections in the first version. Local-only data, existing IndexedDB/localStorage.
- No app store distribution planning until a real APK runs on a real phone.
- No commercial pricing decisions here. Merchant Base (MB) remains a separate work row with its own authorization.
- The old `feature/reusable-android-host` branch and AIC's Android host are reference only — patterns to look at, not code to merge.
- Phone layout does not replace desktop layout. Both compositions exist; the host picks one.

## Verification

Phone-layout composition: narrow-viewport browser scenarios (flyout navigation, tool switching, content continuity, touch targets) before any Android work. WebView host: install on a physical device, verify lifecycle (back, pause/resume, orientation, keyboard), confirm tool content renders and flyout navigation works. Each subsequent Space export: verify the correct tools appear and local data persists across restart.
