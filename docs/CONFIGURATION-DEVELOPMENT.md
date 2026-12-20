# Configuration development — how to add or change a workspace configuration

Inherits [PANELBASE.md](../PANELBASE.md), [COMPOSABLE-WORKSPACE-DIRECTION.md](COMPOSABLE-WORKSPACE-DIRECTION.md) (CFG-01–06), [PANEL-TOOL-DEVELOPMENT.md](PANEL-TOOL-DEVELOPMENT.md). A configuration is a set of tools. A tool is a panel. An atom is a component inside a tool.

## Pipeline: atom → tool → configuration

```
Atom (component)  →  Tool (panel)  →  Configuration (set of tools)
atoms/inputs.js       <base-panel>      configurations Map in app.js
atoms/layout.js       id, title         tools: [panelId, ...]
atoms/ui.js           own content       sourceId
```

**Atoms** are reusable components: buttons, sliders, toggles, layout stacks, text elements. They live in `dist/atoms/` and the extension registry (`dist/extensions.js`). The 194 baseline IDs are in the kit catalog; additions use the extension mechanism.

**Tools** are panels. Each tool is a `<base-panel>` element in `dist/index.html` with its own `id` and `title`. A tool composes atoms and domain logic into a usable interface. The panel system handles housing, movement, docking, minimizing, flyouts and lifecycle.

**Configurations** are sets of tool panel IDs. The `configurations` Map in `dist/app.js` lists each config's tools. Switching configs hides the previous tools and shows the new ones. Demo panels (non-tool workspace content) hide when any config with tools is active.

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

2. **Tool source.** Build the tool's logic in a component file (e.g., `dist/components/studio.js`). The tool exports a mountable section — a DOM element that goes into a panel.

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

### 5. Register the configuration

Add the config to the `configurations` Map in `dist/app.js`:

```javascript
['music', {
  tools: ['music-audio-panel', 'music-midi-panel', ...],
  sourceId: 'music-studio'
}],
```

Add the `<option>` to the config select in `dist/index.html`:

```html
<option value="music">Music</option>
```

### 6. Verify the full switch cycle

Test: Default → new config → Default → new config.

| Check | Expected |
|---|---|
| New config's tools visible | Only the listed tool panels show |
| Demo panels hidden | No demo/default panels leak through |
| Return to Default | Demo panels restore |
| Layout preserved | Panel positions saved and restored on return |
| No console errors | Clean load, no missing imports |
| Custom config inherits tools | "Save as configuration" copies the tool list |
| Tool toggles work | Custom configs allow adding/removing tools |

```bash
npm run check   # syntax + spine
npm test         # 650+ tests pass
```

## Artwork-shaped windows and multiple sprites — 2026-12-19

Owner correction: fitting a square into a wide, maximized panel leaves unwanted blank sides. New sprite windows now use the document's aspect ratio and a normal opening size (16×16 opens with a 320×320 drawing body when space permits). Existing oversized screen-fit arrangements receive a one-time layout correction; later saved manual geometry is retained. No automatic maximize is applied.

Each opened sprite keeps its own ordinary Canvas panel, draft, undo history and version-bound Save. Creating or opening another sprite leaves earlier canvases mounted and visible. New canvas remains available in Tools, with an explicit Editing canvas selector. Drawing in a canvas selects that document's existing controls without rebinding any other draft. Window identities, saved asset references and geometry reopen on reload; unsaved edits still require Save. Closing hides a window and retains its session draft.

Each header shows a clickable width × height control. Apply size changes the actual sprite pixel dimensions (1–256 per side), preserves pixels at the top-left across all frames, and participates in the existing draft Undo/Redo and explicit Save. Shrinking that would discard painted pixels or invalidate animation parts rejects without changing the document. Window proportions update with the dimensions. Town import is deferred at the owner's request; the multi-sprite workflow remains its future context.

## Earlier full-surface implementation — 2026-12-19

The Canvas body contains only the drawing surface. Zoom, Grid, Fit artwork, Undo/Redo, Save and the artwork label live in the existing Tools panel, docked as a left flyout. Color/Layers dock right, Assets left and Animation below. Existing tabs, housing and close/detach behavior remain in use; no second workspace is introduced.

The drawing surface fills each document-shaped panel body. Viewport fitting and zoom affect presentation only; the header size form is the explicit operation that changes document dimensions. Pointer coordinates are projected into document pixels. Canvas/content remains mounted across configurations and panel moves. The earlier maximized default is superseded by the artwork-shaped windows described above.

## Draw appearance

Draw composes the existing native button, input, select, toggle, slider, stepper, color-picker, grid, stack and divider atoms. Controls opt into `data-atom` styling at construction; selection uses the existing primary button variant. The stepper's existing native children and divider carry their own atom markers. No DOM retagging pass or replacement control implementation is used. Drawing, frame editing, playback, saving and exports retain their original operations.

## Layout reset and closed panels

Close hides an existing tool panel; it does not delete the tool or its artwork. Layout reset restores the current configuration's registered tool panels and default positions, hides other configurations and demo content, and retains the selected configuration. Notes, artwork and mounted editor drafts remain intact. The repaired arrangement is saved for the next visit.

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

Custom configurations copy an existing config's tool list and allow user editing via toggle switches in the inspector panel.

## Rules

- Each tool is its own panel. Do not combine unrelated tools.
- Configurations are selectors of tool lists, not special panels.
- Demo panels hide when a config with tools is active.
- Shell panels (bar, inspector, activity, help, tray) always stay visible.
- Custom configs store their tool list in localStorage and restore on reload.
- Preset configs are not user-editable; custom configs are.
- A tool panel starts `hidden`; the config system controls visibility.
- Shared state between tools in the same config (e.g., a shared audio engine) is owned by the component source, not by individual panels.
