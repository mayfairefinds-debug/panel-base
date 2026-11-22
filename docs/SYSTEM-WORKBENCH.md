# System workbench

Open `/system.html`. This is a working composition of the existing atoms and containers, not a screenshot or a separate business UI implementation. Atom Lab links to it.

## Relationship to the supplied sheet

This is the earlier focused information workbench. The user's full 194-entry sheet is now implemented in `/library.html`, and `/layers.html` demonstrates the complete seven-layer kit. This page retains its six conceptual inspection steps for the smaller source/summary/panel example; those steps are not the authoritative build-layer count. See LAYERED-KIT.md and the master checklist for current scope.

## Layers shown

1. Foundations: tokens and pure data/format/geometry rules.
2. Atoms: native controls, icons, fields, surfaces and status.
3. Information: shared metrics, adaptive summaries and previews.
4. Panel: content-preserving container, movement, minimize/restore and docking.
5. Workspace: measured owner layout, tabs and scoped keyboard policy.
6. Composition: data presets and the page that connects the reusable layers.

These are conceptual build stages. Folders group related modules; sibling dependencies must be acyclic. tests/layers.test.mjs enforces that module imports never point outward into higher application layers and that the static module graph has no cycles.

## Try the page

- Select a layer to inspect its responsibilities, dependencies and actual source paths.
- Switch Sales, Work queue and Service health. The same panel, field and renderer remain; presets supply names, values, order, units and status rules.
- Step the source or run/pause its deterministic simulation. Full metrics, small summary, minimized tile and edge tab receive the same explicit information snapshot.
- Type a tool note, then switch presets, minimize, move, dock and restore. The note is not remounted or replaced by data changes.
- Change theme/density and enable layer boundaries. These affect the existing shared pieces.
- Resize the small view to inspect signal/primary/compact/preview behavior. Panel and tab dimensions use tokens.

The information model and bounded event trace are local inspector tools. No accounts, server calls, saved workspace state or real sales data are involved.

## Source map

| File | Owns |
|---|---|
| dist/presets/examples.js | Pure deterministic business example configuration, no DOM/component imports |
| dist/system.js | Composition and demo lifecycle, shared DataChannel binding and view controls |
| dist/system.html / system.css | Educational page structure and layout |
| dist/atoms/ and dist/components/ | Existing reusable pieces, shared with workspace and Atom Lab |
| tests/presets.test.mjs | Preset/model invariants and input failures |
| tests/layers.test.mjs | Actual static import direction and cycle checks |

## Verification

Current syntax/core tests and local HTTP checks pass. Browser interaction and visual checks still require observation. A useful manual run: enter a note → change preset → step values → minimize → resize → dock each edge → restore → verify note; switch all themes; operate controls by keyboard; pause/resume simulation; close/reopen the tool using Full.
