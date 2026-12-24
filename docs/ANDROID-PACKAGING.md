# Android packaging — Space-as-app direction

Work ID APK. Inherits [PANELBASE](../PANELBASE.md), [ARCHITECTURE](ARCHITECTURE.md), [REGISTRY](REGISTRY.md), [PANELS-FLYOUTS](PANELS-FLYOUTS.md). Start at [SPINE](SPINE.md).

## Owner direction — 2026-12-24

A Space already is an app. The APK track packages a selected Space as a standalone phone app, not a wrapper around the full desktop workspace. Export Music → get a music app. Export Draw → get a drawing app. Export Merchant → get the merchant app.

Previous approach (shared Android host wrapping the whole program, `feature/reusable-android-host` at `55ad6d1`) is abandoned. That branch forked before Spaces, the registry restructure and responsive layouts; none of it applies. Do not reconcile or continue from it.

### Core ideas

1. **A Space is already an app.** The registry knows every tool a Space contains — that's the manifest. Package it.
2. **Same runtime.** The phone runs the same panel space as desktop. Panels already have states, flyouts already work, responsive layouts already use percentages. It would basically render on a phone right now.
3. **The real problems are small.** The runtime needs to know it's on a phone (a flag — APK host or small viewport). Sizing needs to be phone-appropriate. Touch targets need to be finger-friendly. That's the actual work.
4. **Config portability.** Build or customize a Space on desktop, export configuration, run it on the phone.
5. **Get a bad version running first.** Prove the runtime works in a WebView before polishing anything. Ship ugly, iterate.

### Phone display

The phone workspace is the same panel space as desktop — not a new layout system. Panels know what they are. Flyouts work. Docking works. The existing system carries over.

What changes on a phone:
- **One tool fills the screen by default.** The panel space is constrained, not different.
- **Flyouts are primary navigation.** Swipe or tap to switch tools. The existing flyout travel/inert/focus system handles this.
- **Splits are smart, not dumb.** Opening a second tool alongside a full-screen tool splits the screen — but the tools know what they are. Color swatch takes a bottom bar, not half the screen. Transport is a thin strip. No pre-architected footprint system needed; fix what doesn't fit when you see it render.
- **Mini panels are a maybe.** Compact persistent widgets could work for things like transport controls. Figure it out after the first version runs.

No new registry fields, no footprint declarations, no composition engine. The panels already have the information. If something specific doesn't fit right on a phone, fix that specific thing.

### Packaging model

A Space entry in `dist/registry/spaces/` already declares its tool membership. The APK build:

1. Reads the Space's registered tools.
2. Collects the tool source, shared core dependencies and kit assets (the same closure the existing `package-panel-base.mjs` builder computes).
3. Wraps them in a WebView host with a phone-aware flag so the existing layout system knows the viewport constraints.
4. Builds an APK with the Space's name, identity and icon.

Each exported Space is its own app with its own package ID, storage and identity. No shared "Panel-Base app" that switches Spaces — that's the website.

### What exists and what doesn't

| Exists | Doesn't exist yet |
|---|---|
| Registry with Space → tool membership | WebView host shell (Android project) |
| Flyout system with travel/inert/focus | Export/build pipeline (Space → APK) |
| Responsive %-based layouts | Config export/import between desktop and phone |
| Panel states, docking, edge placement | Phone-aware flag (APK or small viewport) |
| Package builder with closure/hash checks | Sizing and touch-target adjustments for phone |
| Six Spaces with tool content | Any running APK |

### Sequence

1. **Load it in a narrow browser viewport.** See what actually breaks. The existing layout may work better than expected — or specific things may need fixing. Find the real problems before inventing solutions.
2. **Minimal WebView host.** Android project that loads one Space in a WebView. No permissions, no bridge, no services. Prove the runtime runs on a phone.
3. **Fix what's broken.** Sizing, touch targets, whatever doesn't work. Fix the specific things, not a whole system.
4. **Space selection at build time.** The build reads a Space name, pulls its tools from the registry, assembles the payload, sets the package ID and builds the APK.
5. **Config export/import.** Desktop exports a Space configuration; phone imports and applies it.
6. **Per-Space polish.** Phone-specific permissions (camera for Merchant, audio for Music) and service connections come after the runtime works.

### Limits

- No live provider/service connections in the first version. Local-only data, existing IndexedDB/localStorage.
- No app store distribution planning until a real APK runs on a real phone.
- No commercial pricing decisions here. Merchant Base (MB) remains a separate work row with its own authorization.
- The old `feature/reusable-android-host` branch and AIC's Android host are reference only — patterns to look at, not code to merge.
- Phone display does not replace desktop display. The host sets a flag; the existing system responds to the viewport.

## Verification

Narrow-viewport browser first: load each Space at phone dimensions (375×812 or similar), see what works and what doesn't. WebView host: install on a physical device, verify lifecycle (back, pause/resume, orientation, keyboard), confirm tool content renders and navigation works. Each subsequent Space export: verify the correct tools appear and local data persists across restart.
