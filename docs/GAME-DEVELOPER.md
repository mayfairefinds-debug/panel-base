# Game Developer — panel-base configuration

Inherits [PANELBASE.md](../PANELBASE.md) and [COMPOSABLE-WORKSPACE-DIRECTION.md](COMPOSABLE-WORKSPACE-DIRECTION.md). The Game Developer is a panel-base workspace configuration for authoring game content. It is not a separate application or engine. The playable game is a separate program described in [GAME-DESIGN.md](GAME-DESIGN.md).

## Purpose

A configured panel-base workspace that provides game authoring tools: map/scene editing, tile banks, hierarchy trees, entity/rule definitions, field schemas, preview and world maps. The developer creates game content using these tools; a separate game runtime consumes that content as a playable experience.

Advance Map is the reference for the editing experience, not the game itself. The editor must eventually support inspecting and changing game data without rewriting code.

## Configuration identity

Registered as the `'game'` configuration in `app.js` with `sourceId: 'game-project'`. Mounts alongside the existing `'default'`, `'library'` and `'features'` configurations in the same workspace. User-created custom configurations can reference the same `game-project` source.

## Authoring tools

Each tool is an independent panel mounted in the existing workspace. Tools accept their source through injection, not global state.

| Tool | Panel | Responsibility |
|---|---|---|
| Project | game-project-panel | Named projects, persistence, validated backup import/export |
| Tile bank | game-bank-panel | Reusable tile/sprite definitions, bank-before-assets discipline |
| Scene painter | game-scene-panel | Grid painting from bank, movement permissions, event placement |
| Hierarchy | game-hierarchy-panel | Map tree, scene relationships, connections, zoom levels |
| Definitions | game-definitions-panel | Entity types, attributes, conditions, action schemas |
| Rules | (within definitions) | Scoped behavior rules, system overrides, precedence |
| Inspector | game-inspector-panel | Selected element properties, field editing |
| Preview | game-preview-panel | Live rendered preview of authored content |
| World map | (within hierarchy) | Coarse world view, region/terrain relationships |
| Notebook | game-notebook-panel | Design notes using existing Notes program |

## Editor-first principles

From the design notes (02, 05, 19, 20):

- **Build the creation tools before committing to the game.** The same editor that makes a Pokémon-style world should be able to make something very different.
- **Design the bank before creating assets.** Store reusable definitions and compositions: graphics, tiles, animations, effects, actions, attributes, conditions, entities, structures, terrain, systems and scenes.
- **A building references rooms, tiles, doors and behaviors rather than duplicating them.** Each placement can have local settings.
- **Top-down and bottom-up creation.** A room can be designed first and placed later. Start with a world/planet and shape it, or start with a detailed scene and place it.
- **Player creation is desirable.** Expose selected developer creation capabilities to players through appropriate permissions, asset access and validation. Exact scope undecided.

## Spatial editing model

From the design notes (03, 04, 06, 09, 11):

- **Multi-scale editing.** World, region, local, building and room scales. Coarse grids for terrain/systems at world scale; finer grids for walkability and movement; dense interaction grids for positioning and combat.
- **World sculpting.** Start with a planet/globe representation. Raise/lower terrain, designate mountains/oceans/volcanoes/climate zones. Zoom in to place towns; zoom out to see relationships. The globe is an editor concept, not 3D gameplay.
- **Spatial information layers.** The grid stores typed data at independent resolutions: elevation, wind, moisture, water, geology, vegetation, lighting, movement, territory, population. Layers can be painted, calculated or mixed. New data fields do not automatically implement behaviors.
- **Procedural generation as a creative tool.** Generation reveals interesting places; the developer can override generated details. Protect manual work and locked regions during regeneration.
- **Camera zoom, editing grid density, physical interaction resolution and chunk size are separate concerns.**

## Scoped systems and overrides

From the design notes (07, 08):

- Systems can apply globally or within regions, zones and scenes. Example: global seasons, mountain temperature, volcanic local heat, indoor climate.
- Define inheritance, overlap and precedence explicitly. Overlapping zones need not form a strict tree.
- Climate layers (wind, temperature, moisture) are editable at world scale; local systems can override or combine them.

## Reuse of panel-base capabilities

From note 19 and [FEATURE-CONTRACT.md](FEATURE-CONTRACT.md):

- **Tree** — existing hierarchy/collection tree components
- **Banks** — existing record/collection systems for reusable definitions
- **Properties** — existing input-information for field editing
- **Panels/flyouts** — existing workspace housing
- **Drafts/validation** — existing builder draft/Apply/History lifecycle
- **Notes** — existing Notes program for design documentation within the workspace
- **Persistence** — existing browser-local storage; durable persistence deferred

Specialized game canvas and runtime remain separate responsibilities. Verify reuse against actual contracts before choosing integration.

## Existing implementation

Partial implementation exists on feature branches (not on `development/consolidated`). Key commit: `a46786a` ("Assemble independent game authoring tools and restore configuration delivery").

Source files: `dist/game-{project,source,workspace,bank-panel,scene-panel,hierarchy-panel,project-panel,definitions-panel,definitions,fields,inspector-panel,preview-panel,preview,rule-form,rule,world-map}.js`

Tests: `tests/game-authoring.test.mjs`, `scripts/game-scenarios.mjs`

Contracts: `WORLD-DEVELOPMENT-IMPLEMENTATION.md`, `WORLD-DEVELOPMENT-CHAT-ADDENDUM.md`

These must be reconciled with current `development/consolidated` (UC-01–19 accepted) before further development. The configuration system, feature host and workspace composition on those branches predate the current foundation cycle.

## What the editor produces

The editor produces structured game data — projects containing banks, scenes, hierarchies, definitions, rules and spatial information. This data is consumed by:

1. The editor's own preview panel (immediate feedback)
2. The playable game runtime (see [GAME-DESIGN.md](GAME-DESIGN.md))
3. Potential export to other formats/platforms

Data format, versioning and the boundary between editor data and runtime data are undecided. The editor should not assume one specific game runtime.

## Open decisions

| Area | Status |
|---|---|
| Data format and schema versioning | Undecided |
| Editor-to-runtime data boundary | Undecided |
| Player creation permissions and scope | Undecided |
| Reconciliation with development/consolidated | Required before further work |
| Durable persistence (beyond browser-local) | Deferred (same as panel-base UC-11) |
| Multi-user editing | Undecided |
| Asset pipeline (sprites, audio) | Undecided; bank structure first |

## Source notes

Derived from the world design notebook notes 02, 03, 04, 05, 06, 07, 08, 09, 11, 17, 19, 20. Original notes and handwritten photographs preserved in `world-design-notebook-updated.zip`. This document is a consolidation, not a replacement for the modular notes.
