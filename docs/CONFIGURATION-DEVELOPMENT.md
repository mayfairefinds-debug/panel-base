# Configuration development — how to add or change a workspace space

Inherits [PANELBASE.md](../PANELBASE.md), [COMPOSABLE-WORKSPACE-DIRECTION.md](COMPOSABLE-WORKSPACE-DIRECTION.md) (CFG-01–06), [PANEL-TOOL-DEVELOPMENT.md](PANEL-TOOL-DEVELOPMENT.md), [REGISTRY.md](REGISTRY.md). A space (formerly "configuration") is a set of tools. A tool is a panel. An atom is a component inside a tool.

## Pipeline: atom → tool → space

```
Atom (component)  →  Tool (panel)         →  Space (set of tools)
atoms/inputs.js       <base-panel>            registry/spaces/<id>.js
atoms/layout.js       id, title               tools: [panelId, ...]
atoms/ui.js           own content             sourceId, layout
                      registry/tools/<id>.js
```

**Atoms** are reusable components: buttons, sliders, toggles, layout stacks, text elements. They live in `dist/atoms/` and the extension registry (`dist/extensions.js`). The 194 baseline IDs are in the kit catalog; additions use the extension mechanism.

**Tools** are panels. Each tool is a `<base-panel>` element in `dist/index.html` with its own `id` and `title`. A tool composes atoms and domain logic into a usable interface. The panel system handles housing, movement, docking, minimizing, flyouts and lifecycle. Each tool has a registry entry in `dist/registry/tools/` (one file per tool) with metadata: id, name, purpose, tags and implementation path.

**Spaces** (formerly "configurations") are named collections of tool panel IDs with default layouts. Each space has a registry entry in `dist/registry/spaces/` (one file per space). `dist/app.js` builds its `configurations` Map from the space registry at startup. Switching spaces hides the previous tools and shows the new ones. Demo panels (non-tool workspace content) hide when any space with tools is active.

## Steps to create or update a configuration

### 1. Define the configuration

What is this configuration for? What does the user do in it?

| Field | Example |
|---|---|
| Config key | `music` |
| Display name | `Music` |
| Source ID | `music-studio` |
| Purpose | Audio recording, mixing, MIDI control, clip management |

### 2. List the tools

Each distinct capability is its own tool (panel). Do not combine unrelated tools into one panel.

Ask: what does the user need open at the same time? Each answer is a tool.

| Tool panel ID | Title | Purpose |
|---|---|---|
| `music-audio-panel` | Audio input | Device selection, connect, input level |
| `music-midi-panel` | MIDI controller | MIDI device connection and monitoring |
| `music-transport-panel` | Transport | BPM, record, play, stop, master volume |
| `music-timeline-panel` | Timeline | Visual waveform display, region selection |
| `music-tracks-panel` | Tracks | Track list with volume, pan, mute |
| `music-samples-panel` | Samples | Load and preview audio samples |
| `music-pads-panel` | Pads | Trigger pad grid |
| `music-clips-panel` | Clips | Saved clips with tags |
| `music-bindings-panel` | Bindings | Input device binding |

### 3. Check existing tools and atoms

What do we already have that works here?

```bash
node scripts/capabilities.mjs search "audio" --limit 5
node scripts/capabilities.mjs search "transport" --limit 5
```

Review the extension registry (`dist/extensions.js`) and atom catalog (`dist/atoms/`). Reuse existing atoms — do not duplicate. If a tool from another config also belongs in this one, add its panel ID to both configs.

### 4. Build missing atoms and tools

For each tool that does not exist yet:

1. **Atoms first.** If the tool needs components that do not exist, build them in `dist/atoms/` or `dist/extensions.js`. Follow [CREATING-ATOMS.md](CREATING-ATOMS.md). Update the catalog registry and example states.

2. **Tool source.** Build the tool's logic in a file under `dist/tools/<domain>/` (e.g., `dist/tools/music/studio.js`). The tool exports a mountable section — a DOM element that goes into a panel. Add a tool registry entry in `dist/registry/tools/<tool-id>.js`.

3. **Does the atom work?** Test atoms independently before composing them into tools. `npm test` for pure behavior; browser for interaction.

4. **Panel in HTML.** Add a `<base-panel>` to `dist/index.html`:
   ```html
   <base-panel id="music-audio-panel" title="Audio input" hidden
     style="--x:40px;--y:80px;--w:360px;--h:240px"></base-panel>
   ```
   Always start `hidden` — the config system controls visibility.

5. **Mount in app.js.** Import the tool source and mount each section into its panel:
   ```javascript
   import('./components/studio.js').then(({ createStudio }) => {
     const studio = createStudio();
     for (const [key, panelId] of Object.entries(mounts)) {
       const panel = document.querySelector('#' + panelId);
       if (panel && studio.sections[key]) panel.append(studio.sections[key]);
     }
   });
   ```

6. **Does the panel work?** Start the dev server, switch to the config, verify the tool renders in its panel, responds to interaction, and cleans up on hide.

### 5. Register the space

Create a space entry in `dist/registry/spaces/<space-id>.js`:

```javascript
export default Object.freeze({
  id: 'music',
  name: 'Music',
  sourceId: 'music-studio',
  description: 'Audio recording, mixing, MIDI control, clip management.',
  tools: ['music-audio-panel', 'music-midi-panel', ...],
  layout: {panels: {
    'music-audio-panel': {x: 1, y: 7, w: 20, h: 40, edge: null, open: true},
    // ...
  }},
  tags: ['music', 'audio'],
  order: 4,
});
```

Add the import to `dist/registry/spaces/index.js` and the entry to the `SPACE_ENTRIES` array.

The native config select and `configurations` Map in `dist/app.js` are built from the space registry at startup. Set the entry's `name` and numeric `order` to control its label and position; no HTML option or manual Map entry is needed. Bars are workspace-global and defined once in `app.js`; omit `bars` from space entries.

### 6. Verify the full switch cycle

Test: Default → new config → Default → new config.

| Check | Expected |
|---|---|
| New config's tools visible | Only the listed tool panels show |
| Demo panels hidden | No demo/default panels leak through |
| Return to Default | Demo panels restore |
| Default layout | An untouched configuration shows its shipped default and the top bar reads **Default** |
| Unsaved changes | Moving panels reads **Changed**; switching away and back keeps them this session; reload drops them |
| Saved layout | **Save layout** reads **Saved** and survives reload; **↺** (second click when saved) returns to the default |
| No console errors | Clean load, no missing imports |
| Custom config inherits tools | "New configuration" copies the tool list and starts from the default layout |
| Tool toggles work | Custom configs allow adding/removing tools |

```bash
npm run check   # syntax + spine
npm test         # 650+ tests pass
```

## Porting an existing app into a configuration

Use this when the configuration copies a working app (the owner's own code, for example SlippSprite/SwatchBox for Draw). Housing comes from Panel Base; behavior comes from the source app. Do not redesign the tools while porting.

1. **Inventory every visible control.** Open the source app as it first appears. Every button, slider, select and shortcut is one function. List them in a table (see the Draw inventory below) before writing code.
2. **Find the function behind each control.** The control is only display. Follow its handler to the code that changes data (for example SlippSprite's line tool → `bres`). That code is what gets ported.
3. **Port the functions as pure core code.** Put them in `dist/core/<name>-tools.js` with no DOM, globals or storage: inputs in, points/indices/values out. Keep the source names where they are clear. Add a node test per function.
4. **Register the tools.** Export one frozen registry (`DRAW_TOOLS`: `{id, title, key, kind}`) so the buttons, shortcuts and tests come from one list.
5. **Mount Panel Base atoms that call them.** For each registry entry: an atom `button` with an icon (`registerIcon`), `aria-label` = title, `data-tool` = id, `aria-keyshortcuts` = key. The click only selects or calls the ported function. Results commit through the owning data contract (sprite drafts: `session.edit` ops with Undo/Redo/Save). Never write data from the button handler itself.
6. **House each tool group in its own panel.** The Tools panel holds only tool buttons. Per-document actions (undo/redo/save, zoom, transforms) go on that document's window header. Standard edit actions (copy/paste/select all) stay hotkeys, not buttons. Canvas body holds only the work surface; tools, colour, layers, animation, assets each get a panel/flyout. Rarely used features go under an "Advanced" accordion, not removed.
7. **Keep keyboard parity.** Source shortcuts work while the configuration's panels have focus, never while typing in a field.
8. **Verify by using it.** In a real browser, use every row of the inventory and record the result in the inventory's Status column and STATUS.md. A syntax check is not verification.

### Draw inventory (SlippSprite → Panel Base) — 2026-12-20

| SlippSprite control | Ported function (`core/pixel-tools.js` / sprite op) | Panel Base control | Status |
|---|---|---|---|
| Draw (D) | `stamp(strokePoints)` → `set-pixels` | Tools · pencil icon | Verified |
| Erase (E) | `stamp(strokePoints)` → `set-pixels` 0 | Tools · eraser icon | Verified |
| Fill (F) | `region` (selection-aware) | Tools · bucket icon | Verified |
| Select (S), Ctrl-click add | `rectIndices` | Tools · select icon; Selection panel shows size, position and selected pixels | Verified |
| Rect (R) / Circle (C) / Line (L) / Tri (T), Shift constrain | `shapePoints` (`rectP`, `circP`, `bres`, `triP`, `constrain`) | Tools · shape icons, drag preview | Verified |
| Text (A) | `textPoints` (5×7 font) | Tools · text icon + Text field | Verified |
| Pattern (P) | `patternPoints` (10 patterns) | Tools · pattern icon + Pattern select | Verified |
| Wand (W) | `region` as selection | Tools · wand icon | Verified (unit) |
| Pick colour | frame pixel → `rgbaToHex` | Tools · pick icon, Color · Pick from canvas | Wired |
| Brush size | `stamp(size)` | Tools · Brush size slider | Verified |
| Copy / Cut / Paste / Delete / Select all / Deselect | `copyPixels`, `pasteCells` | Hotkeys only: Ctrl+C/X/V/A, Delete, Esc (listed in Selection panel) | Verified |
| Arrow nudge | `shiftPixels` → `shift` op | Keyboard arrows | Verified |
| Undo / Redo / Save, Zoom in/out/Fit, Rotate/Flip | draft history, view scale, `transform` op | Each canvas header (icons; overflow into “⋯” when the window is narrow), Ctrl+Z/Y/S | Verified |
| Grid, Duplicate, Clear | render option, `createDocument` copy, `set-pixels` 0 | Canvas header icons | Verified |
| Layers (add/delete/visibility/move/merge/rename) | layer ops in `core/sprites.js` | Layers panel | Verified |
| Frames (add copy/blank/remove/move/duration/fps), play, onion skin | frame ops, `all-frame-durations` | Animation panel frame strip | Verified |
| Moving parts | `animation`/`part`/`keyframe` ops | Preview · Advanced accordion | Verified |
| Editing canvas chooser, New canvas, Export PNG / sheet | `spriteSheet`, `rasterPNG` | Canvases panel (keyboard drawing under an accordion) | Existing |

## Artwork-shaped windows and multiple sprites — 2026-12-19

Owner correction: fitting a square into a wide, maximized panel leaves unwanted blank sides. New sprite windows now use the document's aspect ratio and a normal opening size (16×16 opens with a 320×320 drawing body when space permits). Existing oversized screen-fit arrangements receive a one-time layout correction; later saved manual geometry is retained. No automatic maximize is applied.

Each opened sprite keeps its own ordinary Canvas panel, draft, undo history and version-bound Save. Creating or opening another sprite leaves earlier canvases mounted and visible. New canvas remains available in Tools, with an explicit Editing canvas selector. Drawing in a canvas selects that document's existing controls without rebinding any other draft. New windows open inside the Canvas area of Draw's layout, clear of the tool panels, shrinking to as little as half size to avoid other canvases before cascading. Window identities, saved asset references and geometry reopen on reload; unsaved edits still require Save. Closing hides a window and retains its session draft.

Each header shows a clickable width × height control. Apply size changes the actual sprite pixel dimensions (1–256 per side), preserves pixels at the top-left across all frames, and participates in the existing draft Undo/Redo and explicit Save. Shrinking that would discard painted pixels or invalidate animation parts rejects without changing the document. Window proportions update with the dimensions. Town import is deferred at the owner's request; the multi-sprite workflow remains its future context.

## Earlier full-surface implementation — 2026-12-19

The Canvas body contains only the drawing surface. Zoom, Grid, Fit artwork, Undo/Redo, Save and the artwork label live in the existing Tools panel, docked as a left flyout. Color/Layers dock right, Assets left and Animation below. Existing tabs, housing and close/detach behavior remain in use; no second workspace is introduced.

The drawing surface fills each document-shaped panel body. Viewport fitting and zoom affect presentation only; the header size form is the explicit operation that changes document dimensions. Pointer coordinates are projected into document pixels. Canvas/content remains mounted across configurations and panel moves. The earlier maximized default is superseded by the artwork-shaped windows described above.

## Draw appearance

Draw composes the existing native button, input, select, toggle, slider, stepper, color-picker, grid, stack and divider atoms. Controls opt into `data-atom` styling at construction; selection uses the existing primary button variant. The stepper's existing native children and divider carry their own atom markers. No DOM retagging pass or replacement control implementation is used. Drawing, frame editing, playback, saving and exports retain their original operations.

## Layout reset and closed panels

Close hides an existing tool panel; it does not delete the tool or its artwork. **↺** restores the current configuration's default layout (its registered tool panels at their shipped positions), hides other configurations and demo content, and retains the selected configuration. Notes, artwork and mounted editor drafts remain intact. When a layout was saved, ↺ asks for a second click and then removes that saved layout.

## Default, Changed and Saved layouts — 2026-12-20

Owner direction: configurations show only their tools and each has a default layout; the default can be changed; the top bar says whether you are running the default or a changed layout; custom configurations also start from the default and can be edited and saved. Layouts no longer autosave, so shipped layout updates reach every configuration you have not explicitly saved.

- **Default** — the configuration's shipped arrangement, built from the panel attributes in `index.html` filtered by tool membership (`core/configuration-layouts.js`). Updating those attributes updates every unsaved configuration.
- **Changed** — the arrangement differs from the one it started from (position, size, edge, bar order, visibility, minimized, groups). Flyouts opening/closing, notes, tool-membership toggles, newly opened canvases and the token preview opt-in do not count. Unsaved changes survive switching configurations within the session; reload drops them.
- **Saved** — **Save layout** stores the arrangement for that configuration (`savedLayouts` in `base-workspace-v1`, `layoutRevision: 1`). Membership still wins: a panel outside the configuration never shows from a saved layout, and panels added later appear at their defaults.

Notes keep autosaving their own panels. Layouts autosaved by earlier versions are ignored once, so every configuration opens on its current default.

Draw starts without an open artwork document. Its panels explain that state and Canvas offers **New canvas**, an explicit action using the existing sprite/asset repository. Opening Draw alone performs no asset write. Existing saved artwork opens through Assets; resetting layout never substitutes a different document. The last explicitly opened/saved Draw asset reference reopens on reload; unsaved edits still require Save, and reopening never overwrites original artwork.

## Active configurations

| Key | Display | Tools | Source ID |
|---|---|---|---|
| `default` | Default | *(none — shows demo panels)* | `base-demo` |
| `library` | Library | feature-library, feature-capabilities | `kit-catalog` |
| `features` | Features | feature-host | `local-features` |
| `game` | Game Developer | 12 game/asset/research tools | `game-project` |
| `music` | Music | 9 audio/MIDI/mixing tools | `music-studio` |
| `draw` | Draw | Canvas, Tools, Color, Layers, Animation, Assets | `draw-studio` |

Custom configurations copy an existing config's tool list, start from the default layout, and allow user editing via toggle switches in the inspector panel.

## Rules

- Each tool is its own panel. Do not combine unrelated tools.
- Configurations are selectors of tool lists, not special panels.
- Demo panels hide when a config with tools is active. Each configuration has a default layout; layouts persist only through Save layout.
- Shell panels (bar, inspector, activity, help, tray) always stay visible.
- Custom configs store their tool list in localStorage and restore on reload.
- Preset configs are not user-editable; custom configs are.
- A tool panel starts `hidden`; the config system controls visibility.
- Shared state between tools in the same config (e.g., a shared audio engine) is owned by the component source, not by individual panels.
