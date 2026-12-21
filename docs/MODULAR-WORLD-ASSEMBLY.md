# Modular world assembly

Inherits [PANELBASE.md](../PANELBASE.md). Extends [GAME-DEVELOPER.md](GAME-DEVELOPER.md) (editor configuration) and [GAME-DESIGN.md](GAME-DESIGN.md) (playable game). This document owns the modular assembly model: how independent people build independent pieces of a game world using the same tools, and how those pieces compose into a playable whole.

Status: contract and scope definition. No implementation.

## Vision

Everyone gets the same editor. Each person builds a self-contained piece of the world — a house interior, a town layout, a character with dialogue, a dungeon, a shop. The world owner places these pieces on their map and wires them together: this door leads to John's interior because it fits best, that NPC uses Sarah's dialogue set because the tone is right. The pieces are independent but the connection points are standardized, so the story and layout still work regardless of who made what.

The reference editing experience is Advance Map. The editor is like editing a ROM, but it's a game, and anyone can contribute modules. X zooms in and out through scale layers. The whole thing runs as a website people can visit to help build the game.

This is modular assembly, not real-time collaboration. People work on their own pieces at their own pace. The world assembles from published modules selected by whoever owns that layer of the world.

## Module

A module is a self-contained, portable piece of game world. It has content and connection ports.

### Content

What's inside the module — the stuff someone actually authored:

- **Tiles and layout** — the spatial grid: floors, walls, terrain, decorations, movement permissions. Painted using the existing scene painter from [GAME-DEVELOPER.md](GAME-DEVELOPER.md).
- **Entities** — things that exist in the space: NPCs, objects, items, creatures, furniture, interactable elements. Each entity has a position within the module's local grid.
- **Rules** — scoped behaviors that apply within this module: a shopkeeper's trade rules, environmental effects, lighting, music zones, spawn conditions. Uses the existing definitions/rules system from the editor.
- **Metadata** — name, author, description, scale (which zoom layer it belongs to), tags for browsing.

A module does not contain other modules. It contains connection ports that reference other modules. The referenced modules are resolved at assembly time, not baked in.

### Scale

Every module declares which zoom layer it belongs to:

| Scale | What it contains | Example |
|---|---|---|
| World | Regions, terrain, climate, broad geography | The overworld map |
| Region | Towns, landmarks, routes between places | A forest region with three towns |
| Area | Buildings, outdoor spaces, points of interest | A town square with shops and houses |
| Interior | Rooms, indoor layouts, contained spaces | A house interior, a cave, a shop floor |

A module at one scale connects down to modules at the next scale through entrance ports. World modules connect to region modules; region modules connect to area modules; area modules connect to interior modules. This is the zoom navigation path.

### Connection ports

Typed plugs on a module that accept or provide links to other modules. Ports are how modules compose without knowing each other's internals.

| Port type | Direction | What it connects | Example |
|---|---|---|---|
| Entrance | Out → In | A position in this module leads to another module's space | A door on a building connects to an interior module |
| NPC slot | In | A position that accepts a character module | A shopkeeper position behind a counter |
| Dialogue hook | In | An NPC or trigger that accepts a conversation set | A guard's challenge dialogue |
| Trigger | Out | An event in this module that fires an action or scene change | Stepping on a tile triggers a cutscene module |
| Spawn point | In | A position that accepts entity/creature definitions | A grass patch where wild creatures appear |
| Resource node | In | A position that accepts a gatherable resource definition | A fishing spot, a mining rock, a tree |

**Out ports** are positions or events in this module that connect to other modules. **In ports** are slots in this module that accept content from other modules or definitions.

A port has a type, a position within the module's grid, and an optional label. The type determines what kind of module or definition can be connected. A door entrance accepts interior-scale modules. An NPC slot accepts character definitions. The editor validates that connected types match.

An unconnected port is valid. A door with no interior just doesn't open yet. An NPC slot with no character is an empty position. Modules work with unfilled ports; the world is always in a playable state even when incomplete.

## Layer navigation

The editor provides scale-based zoom navigation. The reference interaction is the X key (or equivalent control) to move between scales.

- **Zoom out** from an interior to see the building it belongs to in its area. Zoom out again to see the area in its region. Again to see the region in the world.
- **Zoom in** to an entrance port to open the connected module at the next scale. Zoom into a door to enter the interior. Zoom into a town marker to see the town layout.
- **Camera zoom** (magnification) and **scale zoom** (layer navigation) are separate. Camera zoom changes how big things look. Scale zoom changes which module you're editing. These already exist as separate concerns in [GAME-DEVELOPER.md](GAME-DEVELOPER.md).

The current editing context is always one module at one scale. The editor shows the current module's content, its ports, and indicators for which ports are connected. Navigation between scales follows port connections.

## Module browser

The module browser is how you find and select other people's work to wire into your connection ports.

- **Browse by type** — filter available modules by scale, by port compatibility, by tags, by author.
- **Preview** — see a module's content, layout and metadata before selecting it.
- **Select and wire** — choose a module and connect it to an open port. "Use John's interior for this house" is: select the house's door entrance port, browse interior modules, pick John's, wire it.
- **Replace** — swap one connected module for another at the same port. The port type constraint ensures the replacement is compatible.
- **Disconnect** — remove a module from a port without deleting either module.

The browser shows modules that are available to you: your own, plus anything others have published. The module itself is not copied into your module; the connection is a reference. If John updates his interior, your world sees the update (version/pinning decisions are open).

## Publishing

Making a module available for others to use.

- **Local** — modules exist in your editor session, usable by you. This is the default starting state.
- **Published** — a module is made available for others to browse and reference. The author retains ownership. Publishing makes the module visible in the module browser for others; it does not transfer or copy the module's content into someone else's project.
- **Format** — a published module is a portable data package: its content, ports, metadata and a stable identity. The exact serialization format is undecided but must support import/export as a file (JSON or similar) independent of any specific hosting.

Publishing does not grant editing rights. The author edits their module; others can only reference it through ports. If the author unpublishes, existing references become unconnected ports (the door stops opening, the NPC slot empties). The referencing module remains valid.

## Hosting

"Just go to this website and you can help me make the game." The editor runs as a hosted web application where multiple people can access the same project, each working on their own modules using the same tools.

This requires:

- **Shared module registry** — a place where published modules are listed and browsable by all project participants.
- **User identity** — knowing who authored what, without requiring heavy account infrastructure. Lightweight identification is preferred.
- **Project scope** — a boundary around which modules belong to this game/world. Multiple projects can exist independently.
- **Persistence** — modules survive beyond a browser session. The existing panel-base UC-11 session-only persistence is insufficient; durable storage is required.

Hosting decisions (provider, authentication model, storage, real-time vs async updates, conflict handling) are open. The editor must work locally first; hosting extends it rather than replacing local capability. This aligns with the game design's "local first, multiplayer optional" principle from [GAME-DESIGN.md](GAME-DESIGN.md).

## Reuse of panel-base foundation

The editor is a panel-base workspace configuration. These existing capabilities are direct reuse:

| Foundation capability | Use in game editor |
|---|---|
| Workspace panels/flyouts/groups | Editor tool panels: scene painter, hierarchy, bank, inspector, browser |
| Collections with IDs and ordering | Module inventories, entity lists, port registries |
| Builder lifecycle (drafts, Apply, History) | Module editing with undo/redo and explicit save |
| Session collections | Multiple open modules with named tabs |
| Records with typed fields | Entity definitions, module metadata, port configurations |
| Related records (one-hop references) | Port connections between modules |
| Canvas pan/zoom/selection | Spatial editing surface for tile painting and entity placement |
| Image inspection | Asset preview for tiles, sprites, visual content |
| Notes program | Design documentation alongside editing |
| Input information / field editing | Inspector panel for selected element properties |
| Conditional calculations | Rule evaluation for scoped systems and entity attributes |
| List matching | Matching authored content against definition banks |
| Public sharing | Sharing module links for the browser |

Specialized game canvas rendering, game runtime and asset pipeline are separate responsibilities not covered by foundation reuse.

## Reuse of existing game editor work

[GAME-DEVELOPER.md](GAME-DEVELOPER.md) describes editor panels that partially exist on feature branches. These require reconciliation with `development/consolidated` before use:

- **Tile bank** — reusable tile/sprite definitions. Becomes the asset source for module content.
- **Scene painter** — grid painting from bank. Becomes the spatial editor for module layout.
- **Hierarchy** — map tree and scene relationships. Extends to support module-scale connections.
- **Definitions** — entity types, attributes, conditions, action schemas. Directly reusable for module entity definitions.
- **Inspector** — selected element properties. Directly reusable.
- **Preview** — live rendered preview of authored content. Extends to show connected modules.
- **World map** — coarse world view. Becomes the world-scale editing layer.

The existing editor's spatial editing model (multi-scale grids, information layers, procedural generation as a creative tool, scoped systems with overrides) aligns directly with the modular assembly model. Modules formalize what the editor already treats as "scenes at different scales connected by a hierarchy."

## What this contract adds to the game editor

The existing [GAME-DEVELOPER.md](GAME-DEVELOPER.md) editor already has scenes, hierarchy, banks and multi-scale editing. This contract adds:

1. **Module as the unit of work** — formalizing a scene plus its connection ports as a portable, referenceable, publishable package.
2. **Typed connection ports** — standardized plugs that make modules composable without internal knowledge of each other.
3. **Module browser** — a discovery and selection interface for wiring other people's published modules into your ports.
4. **Publishing model** — making modules available to others as references, not copies.
5. **Hosting** — running the editor as a shared website so multiple people can contribute to the same world.

The game design ([GAME-DESIGN.md](GAME-DESIGN.md)) already describes a world that "loads in sections but should feel continuous" with "broad terrain, walking and precise battle placement" at different grid sizes. Modules are those sections. The design's "player creation is desirable" and "building and home" goals align with giving players the same editor tools to contribute modules.

## Open decisions

| Area | Status |
|---|---|
| Module data format and schema | **Decided.** JSON validated by `gameModule()` in `dist/core/game-module.js`. Portable via `game-publish.js` package format v1.0.0. |
| Port type catalog | **Decided.** Six types: entrance (out), npc-slot (in/character), dialogue-hook (in/dialogue), trigger (out/action), spawn-point (in/creature), resource-node (in/resource). Validated by `PORT_TYPES`. |
| Version pinning vs live references | When John updates his interior, do existing references see the update immediately or pin to a version? |
| Conflict resolution | What happens when two modules define contradictory rules at the same position? |
| Module permissions | Can you restrict who references your module? Can ports restrict which authors? |
| Hosting provider and architecture | No provider, database, auth system or deployment chosen |
| Real-time vs async | Do people see each other's changes live, or only after publish? |
| Asset pipeline | How sprites, audio and visual content enter the editor and attach to modules |
| Game runtime consumption | How the playable game loads and renders a world assembled from modules |
| Player creation scope | Which editor capabilities are exposed to players vs reserved for developers |
| Scale flexibility | Can a module span multiple scales, or strictly one? |
| Maximum module size | **Decided.** `MODULE_LIMITS`: 64 ports, 512 entities, 128 rules, 4096 tiles, 256×256 grid, 16 tags. `ASSEMBLY_LIMITS`: 256 modules, 512 definitions. |
| Module dependencies | Can a module require specific definition banks or rule sets? |

## Implementation sequence

Proposed order, not committed. Each step requires its own approved contract before implementation.

1. **Module format** — define the schema, ports, metadata and serialization. Pure data, no editor changes yet.
2. **Port system** — typed connections with validation. Extend the existing hierarchy to support port wiring.
3. **Layer navigation** — scale zoom through port connections in the existing editor canvas.
4. **Module browser** — discovery and selection UI as a panel in the existing workspace.
5. **Local publishing** — export/import modules as files for sharing outside the editor.
6. **Hosted registry** — shared module storage and browsing for a project.
7. **Hosted editor** — the full editor running as a website with user identity and persistence.

Steps 1–4 are the core modular editing experience, achievable locally. Steps 5–7 add the "just go to this website" sharing model.

## Implementation — module format (step 1)

Source: `dist/core/game-module.js`. Tests: `tests/game-module.test.mjs`.

Public exports:

- `gameModule(input)` — validates and returns a frozen module object with id, name, author, description, scale, tags, version, grid, tiles, entities, ports and rules. All content is copied and deeply frozen; the input is not mutated.
- `connectPort(module, portId, targetModuleId)` — returns a new frozen module with the specified output port wired to a target module ID. Input ports reject. Self-connections reject.
- `disconnectPort(module, portId)` — returns a new frozen module with the port's connection cleared.
- `validateConnection(sourceModule, portId, targetModule)` — returns `{valid, reason}`. Checks port existence, direction, self-link and scale compatibility (entrances require the target to be one scale deeper).
- `serializeModule(module)` / `deserializeModule(json)` — JSON round-trip. Deserialization re-validates through `gameModule`.

Constants: `SCALES` (world, region, area, interior), `PORT_TYPES` (entrance, npc-slot, dialogue-hook, trigger, spawn-point, resource-node with direction and accepted content type), `MODULE_LIMITS` (bounds for ports, entities, rules, tiles, grid dimensions, tags, text lengths).

Verification: **30 targeted tests passed**; full Node **502 passed / 1 skip / 0 failed**; syntax **432 files**. No existing test, registry entry, public API or capability changed.

## Implementation — port system / assembly graph (step 2)

Source: `dist/core/game-assembly.js`. Tests: `tests/game-assembly.test.mjs`.

Multi-module assembly graph with typed connections. An assembly holds modules, definitions and bindings.

Public exports:

- `createAssembly(input)` — creates a frozen empty assembly with id, name, author, description.
- `addModule(assembly, module)` / `removeModule(assembly, moduleId)` — add or remove modules. Removal clears all connections pointing to the removed module and all its port bindings.
- `replaceModule(assembly, module)` — swap a module in-place (same id, new content).
- `addDefinition(assembly, def)` / `removeDefinition(assembly, defId)` — manage definitions (character, dialogue, creature, resource, action). Removal clears bindings.
- `wirePort(assembly, moduleId, portId, targetModuleId)` — connect an output port to another module with full scale validation via `validateConnection`.
- `unwirePort(assembly, moduleId, portId)` — disconnect an output port.
- `bindPort(assembly, moduleId, portId, definitionId)` — bind an input port to a definition with type compatibility check (npc-slot accepts character, dialogue-hook accepts dialogue, etc.).
- `unbindPort(assembly, moduleId, portId)` — remove a binding.
- `getConnections(assembly, moduleId)` — returns `{outgoing, incoming, inbound}` for a module.
- `resolvePort(assembly, moduleId, portId)` — returns the target module or definition.
- `validateAssembly(assembly)` — checks for dangling connections, incompatible scales, and entrance cycles.
- `getModulesByScale(assembly, scale)` / `findUnconnectedPorts(assembly)` — query helpers.

Constants: `ASSEMBLY_LIMITS` (256 modules, 512 definitions), `DEFINITION_TYPES` (character, dialogue, creature, resource, action).

Verification: **28 targeted tests passed**. No existing code changed.

## Implementation — layer navigation (step 3)

Source: `dist/core/game-navigation.js`. Tests: `tests/game-navigation.test.mjs`.

Scale-based zoom navigation through assembly entrance ports. Pure data context tracking.

Public exports:

- `createContext(assembly, moduleId)` — start navigation at a module. Returns `{assemblyId, path, current}`.
- `navigateIn(context, assembly, portId)` — zoom into an entrance port's target. Appends to path.
- `navigateOut(context)` — zoom out one level. Pops from path.
- `canNavigateOut(context)` / `canNavigateDeeper(context, assembly)` — navigation availability.
- `getBreadcrumbs(context, assembly)` — full path with module names and scales.
- `getAvailableEntrances(context, assembly)` — connected entrances from current module with target info.
- `getCurrentModule(context, assembly)` / `getCurrentScale(context, assembly)` — current state.
- `findParentModules(assembly, moduleId)` — reverse lookup: which modules have entrances pointing here.
- `getScaleDepth(context, assembly)` — SCALES index (0=world, 3=interior).

Navigation enforces: entrance ports only, connected ports only, target exists in assembly. The X-key zoom concept maps to `navigateIn`/`navigateOut`.

Verification: **16 targeted tests passed**. No existing code changed.

## Implementation — module browser (step 4)

Source: `dist/core/game-browser.js`. Tests: `tests/game-browser.test.mjs`.

Module filtering, search and compatibility matching. Pure data operations for a future panel UI.

Public exports:

- `filterModules(modules, filters)` — filter by scale, author, tags, hasPortType. Filters combine (AND). Case-insensitive author and tag matching.
- `searchModules(modules, query)` — text search across id, name, author, description, tags. Multi-term scoring with relevance ranking.
- `findCompatibleModules(modules, sourceModule, portId)` — find modules that can connect to a specific output port. For entrances, filters by target scale (area→interior, region→area, etc.).
- `findCompatibleDefinitions(definitions, portType)` — find definitions matching an input port's accepted type.
- `searchDefinitions(definitions, query)` — text search across definitions.
- `summarizeAssembly(assembly)` — counts: modules by scale, connected/unconnected ports, bound/unbound ports.

Constants: `BROWSER_LIMITS` (100 max results, 200 max query length).

Verification: **21 targeted tests passed**. No existing code changed.

## Implementation — local publishing (step 5)

Source: `dist/core/game-publish.js`. Tests: `tests/game-publish.test.mjs`.

Portable package format for sharing modules, definitions and assemblies as JSON files.

Public exports:

- `exportModule(module)` / `exportDefinition(definition)` / `exportAssembly(assembly)` — create portable packages with format version, kind, timestamp and content.
- `serializePackage(pkg)` — JSON string.
- `importPackage(json)` — validates and imports from JSON string or object. Re-validates all modules through `gameModule`. Assembly import rebuilds the graph, skipping invalid bindings gracefully.
- `validatePackageJSON(json)` — returns `{valid, error}` without throwing.

Package format `1.0.0` supports three kinds: `module`, `definition`, `assembly`. Forward-compatible: imports accept any `1.x` format version.

Verification: **17 targeted tests passed**. No existing code changed.

**Combined verification: 112 new tests total (30+28+16+21+17), all passed. Full suite: 584 passed / 1 skip / 0 fail. Syntax: 440 files.**

## Boundaries

- This contract does not implement or choose a game engine, rendering technology or asset format.
- Module assembly is editor-time composition, not runtime linking. The game runtime's module loading strategy is a separate decision.
- Real-time collaborative editing (multiple cursors in the same module) is not part of this model. People work on separate modules; assembly is by reference.
- This contract does not change existing panel-base foundation capabilities or registry entries. New capabilities required for the game editor follow the existing extension and registration process.
- Hosting and account decisions are prerequisites for steps 5–7 but do not block local modular editing (steps 1–4).
- The existing feature-branch game editor code requires reconciliation with `development/consolidated` before this work begins. That reconciliation is a separate task.

## Source notes

Owner direction from conversation, 2026-12-18. Reference experience: Advance Map. The modular assembly concept and all connection port types are owner-described design intent, not inferred requirements. The "just go to this website" hosting goal is an owner objective with no provider or architecture commitment. Existing game design notes (world-design-notebook-updated.zip) and the consolidated [GAME-DESIGN.md](GAME-DESIGN.md) / [GAME-DEVELOPER.md](GAME-DEVELOPER.md) documents are prior art. This contract is additive; it does not replace or modify those documents.
