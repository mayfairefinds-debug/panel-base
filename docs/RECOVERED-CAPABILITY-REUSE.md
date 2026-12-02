# Recovered Capability Reuse — 2026-12-01

Owner direction: recover useful capabilities from five prior projects without deciding the new game's battle, training, or runtime mechanics. This is a subordinate World Development workstream, not a new implementation layer, registry, workspace engine, or authorization to import application code wholesale. Follow AGENTS.md, PANELBASE.md, SYSTEMS.md, USE-CASE-DEVELOPMENT.md and the existing WD/CTX contracts. Preserve original N01–N27/C01–C31 requirements; recovery does not close missing original-library coverage.

## Tree and acceptance

| ID | Candidate | Sources | Gate |
|---|---|---|---|
| RR-01 | Provenance | All five ZIPs | Immutable original archives, source hashes, exact paths, licensing/credential review, explicit disposition. |
| RR-02 | Geometry | Slap _geometry.js; SlipSprite geometry.js | Discover existing capabilities first; test bounds, reversed lines, fill and clipping; consolidate only equivalent contracts. |
| RR-03 | Map editing | Slap MapEditor.jsx, squabbers-map.json | Existing world viewer/tree/inspector and source operations; explicit sample import, layer/permission mapping, validated backup and CTX isolation. Missing API adapter is not a reason for a second workspace. |
| RR-04 | Definition/asset import | Squabberdoodles seed_data.py and original art | Staged legacy records with provenance and link/collision diagnostics; explicit promotion; no player DB; existing Library blob contracts. |
| RR-05 | Battle simulation | Squabberdoodles battle/synergy engines and tests | HOLD gameplay adoption pending owner notes; preserve reference functions, assumptions and fixtures; no forced old 3v3 or turn model. |
| RR-06 | Training/progression | Squabberdoodles training/minigame engines | HOLD XP and specialization decisions; compare calculations and tests; no implicit shared budget or restrictions. |
| RR-07 | Sprite editor/export | SlipSprite canvas, transforms, exporters | Existing asset/canvas contracts first; pixel accuracy, non-square rotation, transparency, frame ordering and backup. |
| RR-08 | Animation | SlipSprite tween.js, PartsPanel, FrameStrip | Verify pivots, interpolation endpoints, clipping and deterministic export; no mandatory animation scheme. |
| RR-09 | Edit commands/replay | SwatchBox edit_command.dart, tool registration, save notifier | Existing undo/tool/persistence discovery first; inverse/replay/save failure/isolation tests; no Flutter dependency or second registry. |
| RR-10 | Runtime/client | Squabberdoodles client and contracts | HOLD engine/platform choice; document design-to-runtime boundary; no multiplayer/auth deployment. |
| RR-11 | AI asset production | Sprite Gen Worker worker.mjs | Deferred; approval/queue workflow reference; backend/export incomplete. |

Foundation: RR-01/02/09. World authoring: RR-03/04. Asset production: RR-07/08/11. Mechanics/runtime: RR-05/06/10. These are documentation categories only.

## Execution order

1. RR-01 and capability discovery; preserve originals, inspect actual owning contracts.
2. RR-02/03/04 bounded sample import and spatial/asset primitives.
3. RR-07/08 and RR-09 after existing capability inspection; parallel only where ownership is independent.
4. RR-05/06/10 comparison after new owner notes; RR-11 deferred.

## Admission and handoff

For every candidate record trigger, expected result, invariants, owning layer, discovery commands/results and IDs, source revision/hash, reuse/adapt/reject rationale, affected contracts, tests, exact candidate revision, unresolved decisions and independent review. Do not self-admit, weaken guards, regenerate protected baseline or overwrite existing development refs. The combined WD/CTX integration still has 16 root admission violations and host/SYSTEMS/mount review; recovery does not approve them. Use existing scoped bindings, project captures and Library/source operations.

A separate downloadable handoff archive contains 87 selected reference files and SHA-256 manifest, not complete runnable applications. Original ZIPs are needed for omitted assets/dependencies/backups. No source archive or runtime code committed in this documentation change. Exclude environment files, databases, caches, deployment config and old authentication; review secrets and licensing before repository import.

Codex: reconcile with latest local spine and review packet, preserve dirty work, use isolated branch from verified candidate, execute unblocked slices end-to-end, continue independent work when mechanics decisions block a slice, run focused checks plus full syntax/Node/native browser/package checks as relevant, sequentially where shared output collides. Record observed evidence and admission blockers; no promotion or deployment. Do not infer game rules from legacy code.
