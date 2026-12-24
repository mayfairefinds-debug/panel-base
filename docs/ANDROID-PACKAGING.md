# Android packaging — Space-as-app direction

Work ID APK. Inherits [PANELBASE](../PANELBASE.md), [ARCHITECTURE](ARCHITECTURE.md), [REGISTRY](REGISTRY.md), [PANELS-FLYOUTS](PANELS-FLYOUTS.md). Start at [SPINE](SPINE.md).

## Owner direction — 2026-12-24

A Space already is an app. Export it as an APK. Export Music → music app. Export Draw → drawing app. Export Merchant → merchant app. That's an export button, not a packaging system.

Previous approach (shared Android host wrapping the whole program, `feature/reusable-android-host` at `55ad6d1`) is abandoned. That branch forked before Spaces, the registry restructure and responsive layouts; none of it applies. Do not reconcile or continue from it.

### What this is

1. **An export button.** You're in a Space, you hit Export to APK. Maybe it asks if you want to design a phone layout for this Space, maybe there's already a default one or it generates one. Then it builds.
2. **Same runtime.** Panels already have states, flyouts already work, responsive layouts already use percentages. The existing system would basically render on a phone right now.
3. **Panels adapt to their size.** Each panel's content displays what it has at whatever size it is — this is core architecture work tracked in [PANELS-FLYOUTS](PANELS-FLYOUTS.md), not phone-specific. A color swatch at full screen shows all colors; as a bar it shows 4 and scrolls. That's what makes phone layout not a separate problem.
4. **The real phone problems are small.** A flag so the runtime knows it's on a phone (APK host or small viewport). Sizing. Touch targets. That's it.
5. **Config portability.** Build or customize on desktop, export, run on phone. You could also just arrange panels on the phone itself.
6. **Get a bad version running first.** Ship ugly, iterate.

### How it works

The registry already knows every tool a Space contains — that's the manifest.

1. Export reads the Space's registered tools.
2. Collects tool source, shared core dependencies and kit assets (the same closure the existing `package-panel-base.mjs` builder computes).
3. Wraps them in a WebView with a phone-aware flag.
4. Builds an APK with the Space's name, identity and icon.

Each exported Space is its own app with its own package ID, storage and identity. The shared "Panel-Base app" that switches Spaces is the website — that's a different thing.

### What exists and what doesn't

| Exists | Doesn't exist yet |
|---|---|
| Registry with Space → tool membership | The export button |
| Flyout system with travel/inert/focus | WebView host shell (Android project) |
| Responsive %-based layouts | Config export/import between desktop and phone |
| Panel states, docking, edge placement | Phone-aware flag (APK or small viewport) |
| Package builder with closure/hash checks | Any running APK |
| Six Spaces with tool content | |

### Sequence

1. **Load it in a narrow browser viewport.** See what actually breaks. Find real problems.
2. **Minimal WebView host.** Android project that loads one Space. Prove the runtime runs on a phone.
3. **Fix what's broken.** Sizing, touch targets, whatever doesn't work. Specific fixes, not a system.
4. **The export button.** Build reads a Space name, pulls tools from registry, assembles payload, sets package ID, builds APK.
5. **Config export/import.** Desktop exports a Space configuration; phone imports it. Or just arrange on the phone.
6. **Per-Space polish.** Phone-specific permissions (camera for Merchant, audio for Music) come after the runtime works.

### Limits

- No live provider/service connections in the first version. Local-only data, existing IndexedDB/localStorage.
- No app store distribution planning until a real APK runs on a real phone.
- No commercial pricing decisions here. Merchant Base (MB) remains a separate work row with its own authorization.
- The old `feature/reusable-android-host` branch and AIC's Android host are reference only.
- Phone display does not replace desktop display. The host sets a flag; the existing system responds.

## Verification

Narrow-viewport browser first: load each Space at phone dimensions (375×812 or similar), see what works and what doesn't — record in [PHONE-CONFIGURATION](PHONE-CONFIGURATION.md). WebView host: install on a physical device, verify lifecycle (back, pause/resume, orientation, keyboard), confirm tool content renders and navigation works. Each subsequent Space export: verify the correct tools appear and local data persists across restart.
