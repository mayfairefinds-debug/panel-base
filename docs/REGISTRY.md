# Registry system contract

Inherits [PANELBASE.md](../PANELBASE.md) and [ARCHITECTURE.md](ARCHITECTURE.md). Owns the generic registry, tool entries and space entries.

## Registry class — `dist/registry/loader.js`

A generic frozen read-only Map built from an array of entry objects. Each entry must have a non-empty string `id`. Duplicates are rejected at construction. One loader serves tools, spaces and any future registry type.

| Method | Signature | Returns |
|---|---|---|
| `get(id)` | `string → entry \| null` | The frozen entry with that ID, or null |
| `has(id)` | `string → boolean` | Whether the ID exists |
| `list()` | `→ entry[]` | All entries in insertion order |
| `ids()` | `→ string[]` | All IDs in insertion order |
| `size` | getter | Entry count |
| `search(query)` | `string → entry[]` | Entries matching text in id/name/purpose/description/tags, sorted by relevance score |
| `filter(predicate)` | `(entry → boolean) → entry[]` | Entries matching the predicate |
| `byTag(tag)` | `string → entry[]` | Entries whose `tags` array includes the tag (case-insensitive) |

Entries are deeply frozen at construction, including nested objects and arrays. The top-level entry is copied; nested values are shared with the supplied metadata and frozen in place. Already shallow-frozen values are still traversed, and cyclic references are handled. The registry itself is not a custom element, store or singleton; application composition creates instances.

## Tool entries — `dist/registry/tools/`

One file per tool. Each file exports a frozen object as `export default Object.freeze({...})`.

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | yes | Panel element ID (e.g., `music-audio-panel`) |
| `name` | string | yes | Display name (e.g., `Audio input`) |
| `developer` | string | no | Origin (e.g., `panel-base`) |
| `purpose` | string | no | One-line description of the tool's function |
| `inputs` | string[] | no | Known data types the tool consumes (see vocabulary below) |
| `outputs` | string[] | no | Known data types the tool produces (see vocabulary below) |
| `display` | object | no | Presentation hints (e.g., `{preferred: 'floating'}`) |
| `tags` | string[] | no | Searchable domain tags (e.g., `['music', 'audio']`) |
| `implementation` | string | no | Composition module owning this panel's lifecycle, relative to `dist/` |

The barrel `dist/registry/tools/index.js` imports every tool file and exports `TOOL_ENTRIES` as a frozen array.

### Implementation and lifecycle

`implementation` identifies the composition module that owns the panel's lifecycle. Multiple panels may share one module: they are co-mounted and share the state owned by that composition. For example, Canvas and Color both reference `./tools/draw/draw-workspace.js`.

The path is relative to `dist/` and resolves to a served ES module. This field is discovery metadata; `app.js` retains its own mounting logic. An entry does not automatically import, mount or grant access to a tool.

The [PERF startup proposal](WORKSPACE-STARTUP.md) evaluates demand-driven host mounts and moving panel housing out of initial HTML. Step 2a candidate requests the existing Library/Capabilities/Features and Music composition owners on demand from the host; implementation paths remain discovery metadata, not import or mount instructions. The current metadata-only semantics and addition workflow below remain authoritative; see PERF for verification and remaining owners. The existing Music catalog demonstration also requests its own original studio only through explicit example activation; browsing or creating the Library preview does not load it.

### Input/output vocabulary

`tests/tool-registry.test.mjs` validates every declared input/output against the following vocabulary. Empty arrays mean no declared data interface; they do not establish that a tool has no internal state. These discovery labels do not define automatic wiring, runtime schemas or permissions.

| Type | Meaning |
|---|---|
| `artwork` | Editable pixel artwork used by Draw and its preview/animation panels |
| `asset-reference` | Reference to an asset opened through the asset repository |
| `game-source` | Explicit game-project source shared by game tools |
| `audio-stream` | Audio input stream used by the music composition |
| `midi-stream` | MIDI input messages used by the music composition |
| `sprite-document` | Sprite editing document |
| `audio-clip` | Recorded or supplied audio clip |
| `asset-collection` | Collection of asset records |
| `game-module` | Modular game content |
| `layout-state` | Workspace layout snapshot |

The last five labels are reserved vocabulary, not claims of existing declared interfaces. Extend the vocabulary and its documentation together when a real interface needs another type; do not rewrite existing entry metadata merely to fit this list.

### Adding a new tool

1. Create `dist/registry/tools/<tool-id>.js` exporting a frozen entry object.
2. Add the import and array entry to `dist/registry/tools/index.js`.
3. Add the tool's implementation file under `dist/tools/<domain>/` if it is composition/UI code. Pure data models stay in `dist/core/`; platform adapters stay in `dist/platform/`.
4. Add the `<base-panel>` element to `dist/index.html`.
5. Mount the tool in `dist/app.js`.
6. Add the tool's panel ID to the relevant space entry in `dist/registry/spaces/`.
7. Update the architecture baseline: `npm test` runs the check.

## Space entries — `dist/registry/spaces/`

One file per space (formerly "configuration"). Each file exports a frozen object as `export default Object.freeze({...})`.

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | yes | Space key (e.g., `draw`) |
| `name` | string | yes | Display name (e.g., `Draw`) |
| `sourceId` | string | yes | Configuration source identifier |
| `description` | string | no | One-line description |
| `tools` | string[] | yes | Panel IDs of the tools in this space |
| `layout` | object \| null | yes | Default panel geometry (`{panels: {panelId: {x, y, w, h, edge, open}, ...}}`) with percentage values, or null for no layout |
| `tags` | string[] | no | Searchable tags |
| `order` | number | no | Display order in the space selector |

The barrel `dist/registry/spaces/index.js` imports every space file and exports `SPACE_ENTRIES` as a frozen array.

Layout position values are percentages: `x` and `w` use workspace width; `y` and `h` use workspace height. `core/configuration-layouts.js` applies these values as percentage strings. It owns layout logic; the former duplicate data file `presets/configuration-layouts.js` has been removed.

Bars are workspace-global. `app.js` defines the shared tool-layout bars once (`bar-brand`, `bar-clock`, `bar-personal`). Space entries do not carry `bars`; per-space bars remain a future capability. Default retains its existing demo arrangement.

### Adding a new space

1. Create `dist/registry/spaces/<space-id>.js` exporting a frozen entry object. List the tool panel IDs in `tools` and define a `layout` with percentage-based positions.
2. Add the import and array entry to `dist/registry/spaces/index.js`.
3. Set `name` and numeric `order`; `app.js` populates the existing native selector from the registry in ascending order. No HTML option is needed.
4. All tools referenced by the space must already exist in the tool registry.

## How app.js uses the registries

```javascript
import {TOOL_ENTRIES} from './registry/tools/index.js';
import {SPACE_ENTRIES} from './registry/spaces/index.js';
import {Registry} from './registry/loader.js';

const toolRegistry = new Registry(TOOL_ENTRIES);
const spaceRegistry = new Registry(SPACE_ENTRIES);
const configurations = new Map(
  spaceRegistry.list().map(space => [space.id, {tools: [...space.tools], sourceId: space.sourceId}])
);
const configurationToolIds = new Set(toolRegistry.ids());
```

The `configurations` Map and `configurationToolIds` set are derived from the registries at startup. The workspace selector's values, names and order also come from the space registry. Custom user configurations still store their tool lists in localStorage and append their options through the existing host logic.

## File organization

```
dist/registry/
  loader.js              — generic Registry class
  tools/
    index.js             — barrel exporting TOOL_ENTRIES
    <tool-id>.js          — one file per tool (33 entries)
  spaces/
    index.js             — barrel exporting SPACE_ENTRIES
    <space-id>.js         — one file per space (6 entries)
dist/tools/
  assets/                — asset browser, thumbnails, sprite draft, sprite editor
  draw/                  — draw tools, draw workspace
  game/                  — game project, source, workspace, all game panels
  music/                 — audio engine, studio, MIDI, song builder
```

## Query API — `dist/registry/query.js`

Single query surface for tools and spaces. Pure — no DOM, no side effects. Usable by application code, scripts, and future MCP servers.

| Function | Signature | Returns |
|---|---|---|
| `queryTools(opts?)` | `{search?, tags?, space?, limit?} → entry[]` | Tools matching all filters; scored if search is given |
| `querySpaces(opts?)` | `{search?, tags?, tool?, limit?} → entry[]` | Spaces matching all filters |
| `toolDetail(id)` | `string → entry \| null` | Tool entry with `spaces` array listing which spaces include it |
| `spaceDetail(id)` | `string → entry \| null` | Space entry with `resolvedTools` array giving name/purpose for each tool |

Filters combine with AND. `tags` accepts a string or array; `space` and `tool` are single IDs. `limit` defaults to 20, capped at 100. No filters returns all entries.

### CLI — `scripts/registry-query.mjs`

```
node scripts/registry-query.mjs tools [--search "query"] [--tags tag1,tag2] [--space id] [--limit N]
node scripts/registry-query.mjs spaces [--search "query"] [--tags tag1,tag2] [--tool id] [--limit N]
node scripts/registry-query.mjs tool <id>
node scripts/registry-query.mjs space <id>
```

The exported `registryCommand(args)` function is importable by other scripts.

## Rules

Related proposals: the [connector/WAPI design review](REGISTRY-CONNECTOR-DESIGN-REVIEW.md) distinguishes this shipped-entry catalog from live workspace state and external operation eligibility. It documents query limit/validation discrepancies and recommends scoped discovery projections and host-owned commands. It adds no registry type, command API or execution behavior to this contract.

- One file per entry. No combined multi-entry files.
- Entries are shallow-frozen at export. The registry deeply freezes them at construction.
- The registry is read-only. Runtime changes to configurations (custom user spaces) happen in app.js, not in the registry.
- Tool implementation files live in `dist/tools/<domain>/`. Pure data models (`sprites.js`, `pixel-tools.js`) stay in `dist/core/`; platform adapters (`sprite-images.js`) stay in `dist/platform/`.
- Cross-domain tool imports permit Draw → Assets and Game → Assets only. Assets and Music do not import other tool domains. `tools/music/audio-engine.js` and `tools/music/midi.js` may be imported only within Music. `tests/layers.test.mjs` checks static imports/re-exports and literal dynamic imports alongside dependency direction and cycles.
- Core never imports from `dist/tools/` or `dist/registry/`. Only application composition (`app.js`) uses the registries.
- The 194 baseline atom IDs ([ATOMS.md](ATOMS.md)) are unchanged. Registry entries are tool/space metadata, not atom IDs.

## Current entries

### Spaces (6)

| ID | Name | Tools | Source ID |
|---|---|---|---|
| `default` | Default | *(none — shows demo panels)* | `base-demo` |
| `library` | Library | feature-library, feature-capabilities | `kit-catalog` |
| `features` | Features | feature-host | `local-features` |
| `game` | Game Developer | 12 game/asset/research tools | `game-project` |
| `music` | Music | 9 audio/MIDI/mixing tools | `music-studio` |
| `draw` | Draw | 9 draw/pixel-art tools | `draw-studio` |

### Tools (33)

Feature: feature-library, feature-capabilities, feature-host.
Game: game-project-panel, game-bank-panel, game-scene-panel, game-hierarchy-panel, game-inspector-panel, game-definitions-panel, game-notebook-panel, game-preview-panel, game-dataset-panel, game-flowchart-panel, asset-browser-panel, sprite-editor-panel.
Music: music-audio-panel, music-midi-panel, music-transport-panel, music-timeline-panel, music-tracks-panel, music-samples-panel, music-pads-panel, music-clips-panel, music-bindings-panel.
Draw: draw-canvas-panel, draw-tools-panel, draw-color-panel, draw-layers-panel, draw-animation-panel, draw-preview-panel, draw-assets-panel, draw-canvases-panel, draw-selection-panel.
