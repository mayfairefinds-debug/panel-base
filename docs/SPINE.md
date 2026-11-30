# Panel-Base — development spine

Single development entry point. Read this first, then [AGENTS](../AGENTS.md), [PANELBASE](../PANELBASE.md) and only the mapped owning contracts. PANELBASE remains the universal architecture authority. Do not load historical receipts or scan the repository by default.

## Resume
Repository: mayfairefinds-debug/panel-base. Accepted shared branch and stable entry URL: [development/consolidated](https://github.com/mayfairefinds-debug/panel-base/blob/development/consolidated/docs/SPINE.md). Current combined test candidate: integration/spine-single-entry. After combined acceptance, fast-forward the accepted branch to the reviewed candidate and update this Resume/ledger there; the stable entry then becomes this spine directly. Until then the accepted branch has only a pointer. Check live remote heads and local status; unpushed work is not visible. This candidate is not accepted. Do not overwrite active branches. No production deployment or provider action.

## Current priority — owner direction 2026-11-30

Complete the shared WD/DE/FC reuse audit, DE-01 and FC-01 bounded descriptive implementation first, then integrate into WD and finish its spatial/domain work. World records are an immediate consumer; Pokémon and unrelated inventory fixtures establish generality. FC execution, advanced DE analysis and AI remain deferred; MCP may proceed independently. Preserve CTX and newer local WD work. The separate feature/dataset-flowchart-world-reuse branch is an unaccepted candidate; see [reuse findings](WD-DE-FC-REUSE.md).

## Work index
States: idea, planned, active, candidate (code exists), verified (revision-bound acceptance evidence), integrated (accepted into shared development). Unknown is not success. Work IDs are not runtime capability IDs.

| ID | Work / aliases | State | Owning contract / evidence | Next gate |
|---|---|---|---|---|
| CFG | Configuration, config selector, Program bar, CFG-03, CF03, CF-03 | Candidate; CFG-01/02 owner-tested earlier; CFG-03/04 partial | [Workspace direction](COMPOSABLE-WORKSPACE-DIRECTION.md), [prior receipt](https://github.com/mayfairefinds-debug/panel-base/blob/e4bcab4f4ffb344e97386a6a5373837b4835af71/docs/SPINE.md) | CFG-03 real source binding; CFG-04 save/rename; CFG-05 Pokémon composition |
| CTX | Scoped context, shared/independent binding | Candidate | [Feature contract](FEATURE-CONTRACT.md), [receipt](https://github.com/mayfairefinds-debug/panel-base/blob/050afadbe93703daa211b85bb0f7d49bc94128ac/docs/SPINE.md) | Rerun uninstall fix; full regression; native isolation; independent review and combined WD acceptance |
| WD | World development, game creator, game developer, world editor | Active; pinned snapshot | [World addendum](WORLD-DEVELOPMENT-CHAT-ADDENDUM.md), [historical WD receipt](https://github.com/mayfairefinds-debug/panel-base/blob/e4bcab4f4ffb344e97386a6a5373837b4835af71/docs/SPINE.md) | WD-01/02 native and backup acceptance; WD-03A–G tool-by-tool; WD-04–06 open (stage requirements in owning contract) |
| PT | Panel-tool standard, add tool | Active; initial cross-tool audit recorded | [Standard](PANEL-TOOL-DEVELOPMENT.md) | PT-02/03 reuse audit and independent review; PT-05/06 verification and records |
| FC | Flowchart, pools, workflows | Candidate on separate feature branch; acceptance open | [Flowchart](FLOWCHART-TOOL.md) | FC-01 descriptive tool; FC-02 references; FC-03 execution; FC-04 negative analysis |
| DE | Dataset Explorer, data explorer, combinations | Candidate on separate feature branch; acceptance open | [Dataset Explorer](DATASET-EXPLORER-TOOL.md) | DE-01 conventional explorer; DE-02 references/results; DE-03 analysis; DE-04 negative analysis |
| UC | Universal hobby/TCG capabilities UC-01–20 | Mixed; UC-20 deferred | [TCG plan](USE-CASE-TCG-PLAN.md), [capability queue](CAPABILITY-QUEUE.md), [receipts](https://github.com/mayfairefinds-debug/panel-base/blob/e4bcab4f4ffb344e97386a6a5373837b4835af71/docs/SPINE.md) | Preserve earlier foundation checkpoint; verify individual scope; UC-20 paid-account access pending |
| PB-EM | Website addon, embed, Square pilot | PB-EM-001–006 historically verified locally; external gate open | [Embed](UNIVERSAL-EMBED.md), [Status](STATUS.md) | Owned site/plan/CSP; commerce/removal acceptance |
| SHOP | Shopify theme, Mantis Gaming Studios | Existing native delivery; pilot open | [Theme](SHOPIFY-THEME.md) | Independent native adapter and consented pilot |
| MAY | MayFaire site, inventory, branding | Mixed backlog | [Update queue](PANEL-BASE-UPDATE-QUEUE.md), [MayFaire](MAYFAIRE-FIRE.md) | Promote one verified assembly at a time |
| MER | Merchant’s Square, Whatnot, intake | Existing application; scoped backlog | [Merchant](MERCHANTS-SQUARE.md), [Systems](SYSTEMS.md) | Follow owning system; no automatic provider writes |
| DEV | Development Pulse, Panel-Base Developer, Agent Guild, progress | Proposed | [Development Pulse](DEVELOPMENT-PULSE.md) | Reuse existing contracts; Guild owns tickets |
| OVERLAY | Desktop/mobile overlay, extension, headless | Proposed | [Workspace direction](COMPOSABLE-WORKSPACE-DIRECTION.md) | Host-specific feasibility |
| PROVIDER | Alerts, MCP, hosted config, marketing | Deferred/independent | [Connectors](CONNECTORS.md), [Marketing](MARKETING-DISCOVERY.md) | Explicit authorization |
| DELIVERY | Packaging, publication, outreach, Maine Vintage Toys | Independent; acceptance open | [Distribution](DISTRIBUTION.md), [Publishing](PUBLISHING.md) | Local testing; owner authorization for external actions |

## Branch ledger
| Track | Branch | Inspected revision | State |
|---|---|---|---|
| Shared base | historical checkpoint | e4bcab4f4ffb344e97386a6a5373837b4835af71 | CFG and early WD candidate |
| CTX | feature/scoped-panel-context | 050afadbe93703daa211b85bb0f7d49bc94128ac | Included; prior 13 focused pass, full 478 pass / 9 fail / 1 skip; fixes awaiting rerun |
| WD | feature/workspace-configuration-switch | e603731cfa5b8295315e8059fa56be108f71a6d6 | Included snapshot; Codex may have newer work |
| PT | docs/panel-tool-standard | e9f34ee34e5c3379aa37ea14f2330194af48742e | Three specifications included unchanged |
| Accepted prior | development/consolidated | cddc957b2498fb5888f2e9cfc5b3d24e8ce39808 | Prior accepted baseline |

CTX and WD use DataChannel and explicit injected sources; configuration provides defaults, not exclusive context. Groups, context, information flow and visual ownership are distinct. Before acceptance compare exact diffs, reconcile adapter shape, run combined native isolation/game regression and packaging. Do not merge to accepted development until gates pass.

## Term routing

Local deterministic lookup: `npm run spine:find -- "flyin"` (also supports work IDs and SYSTEMS row names). Remote agents can read the same table; no secondary registry or repository scan.
| Term | Owning contract | Source / discovery |
|---|---|---|
| Atom, capability, catalog, library, Explorer | [ATOMS](ATOMS.md), [ATOM-CAPABILITIES](ATOM-CAPABILITIES.md) | dist/capability-catalog.js; dist/checklist.js; dist/extensions.js; scripts/capabilities.mjs |
| Panel, flyout, flyin, housing, docking | [PANELS-FLYOUTS](PANELS-FLYOUTS.md), [PANEL-OWNERSHIP](PANEL-OWNERSHIP.md) | dist/components/panels.js; workspace.js; panel-ownership.js; dist/core/panel-geometry.js |
| Group, tabs, function area | [PANEL-GROUPS](PANEL-GROUPS.md) | dist/core/panel-groups.js; dist/components/panel-group-tabs.js |
| Workspace, arrangement, geometry, layout | [PANEL-SETTINGS](PANEL-SETTINGS.md) | dist/components/workspace.js; dist/core/panel-settings.js; dist/platform/panel-settings.js |
| Configuration, source, context, binding, DataChannel, FeatureHost | [FEATURE-CONTRACT](FEATURE-CONTRACT.md), [Workspace direction](COMPOSABLE-WORKSPACE-DIRECTION.md) | dist/feature-workspace.js; dist/core/data.js; dist/components/feature-host.js; dist/app.js |
| Panel-tool, independent tool | [PANEL-TOOL-DEVELOPMENT](PANEL-TOOL-DEVELOPMENT.md), [BUILDING-TOOLS](BUILDING-TOOLS.md) | Discover existing tools first; no new panel class or registry |
| Flowchart, pool, graph, execution | [FLOWCHART-TOOL](FLOWCHART-TOOL.md) | Planned; discover collections and capabilities |
| Dataset explorer, combinations, negative analysis | [DATASET-EXPLORER-TOOL](DATASET-EXPLORER-TOOL.md) | Planned; discover descriptors, collections, charts and calculations |
| Notes, notebook, connected notes | [NOTE-WIDGET](NOTE-WIDGET.md), [PROGRAM-NOTES](PROGRAM-NOTES.md) | [SYSTEMS](SYSTEMS.md) maps source/tests |
| World viewer, hierarchy, scene, tiles, definition bank, project manager | [World addendum](WORLD-DEVELOPMENT-CHAT-ADDENDUM.md) | dist/game-project.js; dist/game-source.js; dist/game-workspace.js; dist/game-*-panel.js |
| Inventory, item viewer, Queue, intake, Shows | [INVENTORY](INVENTORY.md), [ITEM-VIEWER](ITEM-VIEWER.md), [QUEUE](QUEUE.md), [SHOWS](SHOWS.md) | [SYSTEMS](SYSTEMS.md) maps Merchant source/tests |
| Collection, matching, completion, builder, comparison | [COLLECTIONS](COLLECTIONS.md), [LIST-MATCHING](LIST-MATCHING.md), [COLLECTION-COMPLETION](COLLECTION-COMPLETION.md), [COLLECTION-BUILDER](COLLECTION-BUILDER.md), [RECORD-COMPARISON](RECORD-COMPARISON.md) | [SYSTEMS](SYSTEMS.md) maps source/tests |
| Development, tickets, spine, progress | [AGENTS](../AGENTS.md), [DEVELOPMENT-PULSE](DEVELOPMENT-PULSE.md) | This spine owns task routing; no duplicate registry |

Other terms: use [SYSTEMS](SYSTEMS.md) row names, then [capability discovery](ATOM-CAPABILITIES.md). Search only mapped owners and references. If no match, state the gap and register a proposed requirement rather than silently redefining terms.

## Maintenance
Each new idea resolves to an existing row/contract or gets one stable ID, aliases, state, owner and next gate. Preserve decisions, exploratory ideas and open questions separately in the owner contract. Update the row, not a transcript. Evidence belongs in [STATUS](STATUS.md); capability discovery in the canonical catalog; history in Git. Existing detailed queues remain subordinate requirements sources, not independent current-work indexes. Checkpoint changes update the work row and branch ledger; reconcile centrally at integration. Record exact revision and verification limitations. A new conversation saying continue uses this index, not memory. Run `npm run spine:check` (also part of `npm run check`). It validates structural routing, IDs, branch revision format and local links; it cannot establish semantic uniqueness, evidence truth, or detect all unregistered work. Independent review and actual branch/test inspection remain required.

Immutable historical receipts: [shared](https://github.com/mayfairefinds-debug/panel-base/blob/e4bcab4f4ffb344e97386a6a5373837b4835af71/docs/SPINE.md), [CTX](https://github.com/mayfairefinds-debug/panel-base/blob/050afadbe93703daa211b85bb0f7d49bc94128ac/docs/SPINE.md), [WD](https://github.com/mayfairefinds-debug/panel-base/blob/e603731cfa5b8295315e8059fa56be108f71a6d6/docs/SPINE.md), [PT](https://github.com/mayfairefinds-debug/panel-base/blob/e9f34ee34e5c3379aa37ea14f2330194af48742e/docs/SPINE.md). Private/local originals untouched. WD's external 27-note notebook and C01–C31 requirements baseline remain authoritative; recover relevant originals when implementing WD, not on every task.
