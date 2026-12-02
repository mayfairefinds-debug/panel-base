# World Development — recovered chat addendum (2026-11-30)

Inherits PANELBASE.md. Historical recovery evidence supporting the canonical [World Development requirements](WORLD-DEVELOPMENT-REQUIREMENTS.md). The earlier external-library prerequisite was a consolidation defect; use the repository contract for implementation. This captures later chat direction; D = explicit direction, E = exploration, O = open. No new registry IDs or finalized game balance are implied.

## Editor interaction — later owner corrections
- D (C02/C05/C08/C09/C15): The world is the continuously available working surface. The world viewer is an independent ordinary Panel-Base panel, not a nested application. Other tools are independent panels too, with ordinary movable/dockable/flyout behavior and user-owned defaults. No imposed bottom tab strip, connections map or internal window manager.
- D: Navigate the actual information hierarchy in the tree. Selecting a world piece, tree entry, definition or cell changes relevant shared context; expose its variables/settings/entries in context-sensitive editors, with granular edits. A relationship graph may be an optional different tool, not the navigation tree.
- D: Zoom in/out of the same world and change active grid level with zoom. Keep camera transform, edit density, movement/interaction resolution and segment loading distinct internally (C09/C14/C17). Exact scale thresholds, ratios and projection remain O. World-first and detail-first creation remain supported.
- D: Context selection should not copy records or write data. Use stable project/record/frame/cell IDs and revisions; all tools read/write the same authoritative project via explicit actions. Selection updates relevant views, not unrelated user arrangements. Preserve drafts and identity on context/configuration switches.
- D: Existing movable Program bar selector chooses game creator/inventory context; panel positions are first-use defaults; returning restores work. Do not build another configuration platform.
- D: Editor must be usable to actually design a connected game: create/open project, edit notes, definitions, spatial records, save, close/reopen, switch contexts, preserve references, backup/restore. Existing scene painter is only a bounded first slice.
- Acceptance: keep world view mounted during tree/cell selection; inspect and modify selected cell's own properties without modifying all cells sharing a tile; zoom changes active authoring grid without destroying authored data; independent tools can move/close/reopen; project and context recover without duplicate records. No graph or fixed tabs substituted.

## Character, companions and progression (C19, C24–C28)
- D: common base skill/character capabilities for all; specializations give additional capabilities but also impose meaningful limitations; solo play must remain viable. XP-based skill growth in spirit of OSRS, but avoid conventional point allocation. Do not make a low skill level a binary refusal merely because a player attempts a task without reaching a threshold.
- E: tank character might be allowed one tank companion, another specialization two but unable to heal. Sitting/other recovery alternatives mentioned but not specified. Exact companion slots, role rules, self-healing availability and specialization switching remain O.
- Existing direction reaffirmed: player is an active character alongside independently progressing companions; same-world parallel work (fishing, cooking, trees, mining, amulets) while team fights/heals nearby, earning useful XP/resources/money. Direct intervention remains possible; avoid constant encounters/popups and mandatory survival chores. N21–27 already cover behavior thresholds, healing, roles, horizontal and vertical growth, niche/min-max builds and environmental relationships; do not duplicate those notes.
- Authoring needs: configurable skill definitions, XP/growth rules, shared baseline actions, specialization grants and restrictions, team composition rules, recovery alternatives and solo-viability scenarios. Distinguish actual character state from authored definitions. No fixed point budget, slot count or growth curve.

## Mala crafting — concrete later user example (C04/C19/C26–C28)
- E: collect individual beads (easy/common to acquire in example), string and wax; make a 108-bead mala. Crafting is a meaningful system in itself, not a single generic recipe click.
- E: low crafting skill may increase breakage or partial material loss during assembly; player might need to collect 20 more beads and replace string/make wax. 20 is illustrative, not a loss formula. Beads occupy inventory unless a bag or string provides an alternative holding/organization mechanism. Exact stacking, capacity and container rules O.
- D/E: high-quality result should not be categorically inaccessible to a new player; unusually good outcome may be possible if player knows how, while difficult. Skill should matter without binary OSRS-style gates. Exact success/quality/failure mechanics, whether knowledge is player knowledge or character state, material properties, recipe/tool constraints and recovery probabilities O.
- Authoring needs: item/material/recipe/assembly definition bank; ordered or counted components; intermediate state, capacity/container rules, material consumption and partial loss; outcome/quality/skill relationships; test scenarios for novice and expert, failed assembly and retries. Do not settle numerical values, quality tiers or random/deterministic mechanics by default.
- Acceptance direction: author a recipe requiring 108 beads, string and wax; represent partial failure and replacement materials, compare different skill/quality outcomes and inventory handling; no mandatory character-level gate invented. This is a design test case, not a shipped game rule.

## Routing and limits
- WD-01/03/04: prioritize actual shared-selection world viewer, tree, granular inspector and zoom-grid behavior; scene painter alone does not satisfy these.
- WD-02: project durability and complete backup, including notes/definitions/references; local single-project schema is not final world storage.
- WD-05: common character skills, specialization tradeoffs, companion constraints, XP and crafting/inventory examples above.
- WD-06: scenario validation for solo viability, parallel activity, novice crafting and scoped player creation.
- Earlier requirements remain authoritative for original ideas (2D, segmented world, terrain/climate/sky, procedural protection, reusable rooms/structures, minimal artwork, actions/effects and entity banks). Combat timing, topology, engine, exact ratios and balance remain open.
- Provenance: Nov 29–30 game design/editor discussions and later skills/crafting discussion, plus owner correction that the editor is not a connections map or separate app. Some recovered evidence is conversation summaries, not verbatim transcripts; no claim that inaccessible original messages were exhaustively checked. Original notes remain unchanged.

## Panel-Base reuse and acceptance crosswalk

This is a use-case routing aid, not a parallel architecture document, registry or gap approval. Root [PANELBASE](../PANELBASE.md), [AGENTS](../AGENTS.md), [SYSTEMS](SYSTEMS.md) and [USE-CASE-DEVELOPMENT](USE-CASE-DEVELOPMENT.md) govern all implementation. The source paths below are existing inspection candidates verified present in the system index; compatibility and exact catalog IDs must be checked against the actual revision before reuse or extension. Do not mistake a candidate for an implemented game capability.

| Slice / requirement | Existing owner or reuse candidate | Game-specific composition/data | Acceptance boundary |
|---|---|---|---|
| WD-01 / C02–C05,C15 | PanelWorkspace, BasePanel, panel-settings, existing selector and atom controls; current game-project/game-workspace host composition | Project, tile definitions, scenes and paint actions | Same mounted workspace; explicit edits, no provider writes; run existing unit/browser gates |
| WD-02 / C01,C03,C06,C14 | platform/storage.js; platform/notebooks.js; PROGRAM-NOTES.md, NOTE-WIDGET.md, PANEL-SETTINGS.md | Project repository, schema/version and references; named projects and backup policy | Layout is not project data; validated restore without overwriting unrelated data; extend backup coverage with each added type |
| WD-03 / C03,C05,C08,C15,C16 | core/data.js, display/collections.js tree, core/descriptor.js, atoms/inputs.js; INFORMATION.md, INPUT-INFORMATION.md; merchant/item-context.js as prior context pattern only | Spatial identities, hierarchy, placements, selected record/cell, schema-bound properties | One source and selection contract; distinct independent panels; selecting does not write; edits affect exact record, not shared definition by accident |
| WD-04 / C07–C17 | components/canvas.js, atoms/layout.js, image-inspector and existing input controls as inspection candidates; do not reuse workspace geometry as world geometry | Spatial provider for coordinates, extents, grid levels, fields, chunks, terrain and climate | Zoom maps to active grid level without rewriting content; unknown/unloaded distinct from zero/empty; explicit layer edits and protected generated/manual differences |
| WD-05 / C01,C04,C18–C28 | Note widget/notebooks, item-collection, collection-query, record-details, collection-builder, collection-completion, conditional-calculation and related-records; their owning SYSTEMS contracts | Entity/skill/action/item/recipe definitions and references; specialization grants/limitations; XP, assembly, inventory and quality parameters | Compose existing search, display, quantities, drafts and calculations where suitable; recipe and game rules stay in domain records/providers; no hardcoded universal progression or invented formulas |
| WD-06 / C21,C24–C31 | Existing conditional-calculation, collection-builder constraints, explicit host Apply and feature-host lifecycle/authorization contracts | Scenario inputs/results, isolated preview provider and restricted player creation | Solo and parallel-activity scenarios; novice crafting; no mutation of authoring data during preview; explicit permissions and runtime state separate |

### Implementation invariants and sequence
- Use the existing configuration selector, panel instances, layout persistence and feature/composition contracts. Game Developer is a configuration in the current host, not a new entry point or new universal manifest. Initial placement is a user-overridable preference. Do not make a prescribed tab strip or group mandatory.
- Discover via the existing catalog/CLI, inspect candidate implementation and tests, and classify compose/extend/new per AGENTS. For a genuinely reusable gap, provide revision-bound evidence and independent approval under the existing review process; never self-approve or relax enforcement. Domain-specific source/renderer stays at the owning composition/provider boundary; generic atoms must not import game records or rules.
- Context is explicit identity, scope, frame/extent and revision. Selection changes only relevant read bindings. Authoritative writes are explicit validated operations owned by the project repository/provider; preserve previous committed state on failure. Shared selection must not cause passive edits or layout writes. Respect dirty drafts, stale updates, lifecycle and accessible controls. World viewport state is not workspace geometry or game simulation.
- Existing WD-01 candidate uses a bounded local single-project schema and tile-wide walkability. Do not claim it meets per-cell permissions, hierarchical world selection, zoom or multi-project storage. Its UI and package acceptance remain unexecuted. Reuse its source operations where appropriate; do not erase existing records when extending the schema.
- First verify WD-01; then WD-02 establishes bounded backup/recovery and WD-03 establishes the world-centered shared binding. WD-04 adds actual spatial layers and resolution. WD-05 authoring can progress in small definition-bank increments once identity, persistence and binding are sound. WD-06 evaluates configured rules without committing undecided mechanics.
- At every slice, map the original C requirements and later decisions to the smallest source changes and targeted negative/positive tests. Run relevant syntax/unit/native browser checks; record observed results in STATUS and update the current work row in SPINE. A source commit, registry entry or passing isolated model test is not full editor acceptance. Keep the existing architecture and guardrails unchanged.

### Decisions explicitly not made here
World shape/projection and scale thresholds; storage backend or multiplayer; simulation engine and combat timing; final skill curve, specialization slot counts, healing policy, crafting odds, loss amounts, item quality tiers and inventory capacity; final panel arrangement. These stay editable design data or open decisions, not implicit requirements.


## Independent tool delivery and concurrent contexts (owner direction 2026-11-30)

Inherit [concurrent context bindings](COMPOSABLE-WORKSPACE-DIRECTION.md#concurrent-context-bindings--owner-direction-2026-11-30). Game Developer supplies the default game binding, not an exclusive application mode. Independent tools may remain bound to another project or unrelated source in the same workspace. Do not infer scope from panel focus, placement, selected configuration or domain label. A linked tool follows its supplied shared selection; an independently bound tool retains its own context. Opening a tool must not mutate or redirect other bindings.

Develop each panel's content as an independent mount against an injected source and explicit operations; the composition only arranges tools. Project manager, hierarchy, property inspector, world viewer and definition bank are separate acceptance stages WD-03A–G below. Existing game-project data and WD-01/02 operations remain intact. Game-owned observable source adapter may use existing DataChannel, without owning generic binding infrastructure or introducing a global context singleton. Shared generic context work proceeds separately on feature/scoped-panel-context; reconcile adapter details and overlapping host changes at integration, after independent reviews of both branches. No new generic capability assumed approved. The original spatial, gameplay and crafting requirements remain unchanged.

## WD acceptance stages (current requirements, not a completion receipt)

| Stage | Required behavior / acceptance |
|---|---|
| WD-01 | Existing selector opens game project, tile bank and scene editor; actual shared project operations; switch away/back and reload retain records; invalid writes rejected. |
| WD-02 | Project import/export and validated backup round trip; safe recovery and named projects. |
| WD-03A | Game-owned source adapter: one observable scoped selection and explicit source-owned operations; independent injected consumers. |
| WD-03B | Independent project manager: create/open/backup; preserve current records and imports. |
| WD-03C | Independent hierarchy: navigate actual source hierarchy by stable identity without dependence on viewer/inspector DOM. |
| WD-03D | Independent property inspector: supplied fields, explicit target-scoped Apply; selection never mutates. |
| WD-03E | Independent world viewer: spatial view, selection separate from painting, same source identity, room-first or world-first. |
| WD-03F | Independent definition bank: search, selection, definitions and explicit operations. |
| WD-03G | Existing configuration composes verified mounts, preserves drafts and independent contexts, reconciles CTX adapter. |
| WD-04 | Active grid-level zoom, spatial layers, per-cell permissions, chunk/extent access, terrain and climate; topology/generation undecided. |
| WD-05 | Linked notebook and definition banks; entities/items/creatures, common XP skills, specialization grants/restrictions, companion rules and mala assembly/inventory/quality design; preserve open decisions. |
| WD-06 | Isolated preview, solo viability, parallel activity and novice crafting scenarios, player creation scope and runtime handoff; no engine choice assumed. |

Current work and branch revisions are in SPINE; detailed test evidence belongs in STATUS. Historical WD-01/02 model-only receipts do not establish native acceptance. Use WORLD-DEVELOPMENT-REQUIREMENTS.md for recovered coverage and explicitly unrecovered original wording; external originals are not a prerequisite.
