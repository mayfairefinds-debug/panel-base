# Panel-Base — development spine

Single development entry point. Read this first, then [AGENTS](../AGENTS.md), [PANELBASE](../PANELBASE.md) and only the mapped owning contracts. PANELBASE remains the universal architecture authority. Do not load historical receipts or scan the repository by default.

## Responsive configuration layouts — 2026-12-20

Configuration default layouts now use percentage-based positioning relative to the workspace, replacing the prior hardcoded pixel positions. Panels maintain their spatial relationships to each other and to the window at any screen size. `normalizePanel` accepts `%` for y/w/h (x already did); `applyLayoutPreset` outputs `%` strings; workspace `#rect` resolves `%` against the correct axis (width for x/w, height for y/h). `createDrawCanvasPanel` derives its start offset from workspace width instead of a fixed 170px. All six configuration presets updated. Existing saved user layouts (px) are unaffected; layout reset restores the responsive defaults. Verified: 669/669 tests, syntax clean, browser scenarios at 768×500, 1024×600, 1920×1080 and default viewport with config switching and layout reset.

## Sprite windows and editable dimensions — 2026-12-19

Owner clarified that 16×16 art needs normal document-shaped windows, no wide blank margins, and two or three sprites open simultaneously before importing another person's town to compare them. DRAW now retains independent canvas panels/drafts and uses artwork-proportioned opening geometry; the prior maximized default is superseded. Existing small-window controls remain in Tools. Each canvas header exposes its pixel dimensions and an explicit validated resize action with pixel preservation, Undo/Redo and Save. Owner deferred town importing for this change; retain that scenario as future context.

## Draw surface and screen fit — 2026-12-19

Owner requested the entire Canvas body as the drawing surface, controls outside it, and panels fitted to the screen. DRAW composition now moves the existing controls into the Tools flyout, docks auxiliary panels, and uses opt-in Canvas screen-fit presentation. Artwork projection preserves source dimensions and aspect ratio; manual layout remains available. Verification is recorded in STATUS; unfinished drawing features remain open.

## Configuration restore correction — 2026-12-19

Owner found that closing old panels and using Layout reset restored the homepage instead of the selected configuration. CFG correction resets the selected tool membership and geometry, preserves notes/artwork/editor drafts, and refreshes the panel launchers. Draw's no-document state is explicit and offers New canvas through the existing asset repository; configuration mount never creates artwork. Current verification is recorded in STATUS.

## Owner notes still outstanding — 2026-12-19 review

The handwritten session notes are retained in their existing work rows below. Current code does not complete the requested world layout (globe, separate zones/climates, 0–13 layers, zone-versus-label distinction and elements toolbar), PB Projects/working folder/file explorer, community/collaboration, clean Default-versus-Demo split or CFG-05 Pokémon configuration. These remain requirements/ideas, not shipped outcomes. Draw's Tip×Media×Apply×Stroke model is still proposed. Existing Draw brush-size input is not used by paint/stroke, and Select currently falls through to line painting; preserve these as open functionality gaps, not accepted features. The current owner request changes appearance only; it does not authorize inventing those behaviors.

## Workspace configurations — 2026-12-19

Configurations are sets of tools. Each tool is a panel. See [CONFIGURATION-DEVELOPMENT.md](CONFIGURATION-DEVELOPMENT.md) for the full development workflow: atom → tool → panel → configuration registry.

Six active configurations. Switching hides demo panels and shows only the config's tools. Each configuration runs its shipped default layout until the user clicks Save layout; the top bar shows Default, Changed or Saved. Custom configs copy a tool list, start from the default layout, and let users toggle individual tools on/off.

| Config | Tools | Notes |
|---|---|---|
| Default | *(none)* | Demo panels visible |
| Library | 2 (atom library, capability inspector) | Kit catalog |
| Features | 1 (feature host) | Local features |
| Game Developer | 12 (project, bank, scene, hierarchy, inspector, definitions, notebook, preview, dataset, flowchart, assets, sprite) | Full game editor |
| Music | 9 (audio input, MIDI, transport, timeline, tracks, samples, pads, clips, bindings) | Each tool is its own panel |
| Draw | 6 (Canvas, Tools, Color, Layers, Animation, Assets) | Existing sprite/asset tools; atom appearance and reset/reload corrected |

Merged `integration/recovery-accepted` into `development/consolidated`. Project is free and open source — landing page updated, purchase gate removed.

## Modular world assembly — contract and scope definition, 2026-12-18

- Owner direction: scope the game editor as a modular world-building system. Everyone gets the same editor tools; each person builds self-contained modules (interiors, town layouts, characters, dialogue); the world owner wires them together through typed connection ports. Reference experience: Advance Map. X key navigates zoom layers (world → region → area → interior). "Just go to this website and you can help me make the game."
- Contract written: [MODULAR-WORLD-ASSEMBLY.md](MODULAR-WORLD-ASSEMBLY.md). Defines module format (content + typed ports + metadata + scale), six initial port types (entrance, NPC slot, dialogue hook, trigger, spawn point, resource node), layer navigation, module browser/selector, publishing model and hosting objective. Explicit reuse mapping to 15 existing foundation capabilities and the feature-branch game editor panels.
- **Steps 1–5 implemented.** All core modular assembly systems built as pure-data modules. No DOM, I/O, registry entries or existing API changes. 112 targeted tests.

## Resume
Local accepted development baseline: **`integration/recovery-accepted`** at `/tmp/panel-base-architecture-acceptance`. Verified source/admission commit **`c238a9948b4f43a6729ee4c291d2b7172ce7d3ae`**; runtime remains **`11f7338047c2918eb4d48cb289c2c3ac8b8724bb`**. The branch's final receipt commit is documentation-only; use its actual Git HEAD as the accepted handoff checkpoint. [Owner approval](reviews/recovery-acceptance/owner-admission/owner-approval.json) applies the exact sixteen-entry reviewed patch; [final acceptance evidence](reviews/recovery-acceptance/owner-admission/accepted-verification.json) records architecture/spine/syntax pass, **537 Node passes / 0 failures / 1 Windows skip**, **27/27 native scenarios** and standalone package pass. Start subsequent local development here, not at the preserved older recovery worktree. Accepted remote `development/consolidated` is unchanged; this local acceptance is not a push or deployment. Original branches, AIC/efficiency and commercial/private dirty work remain preserved.

## Recovered Capability Reuse — accepted bounded baseline

RR-04/07/08/09 artwork import/versioning, stable game references, pixel/frame/part editing and export are included, with independent corrected semantic review and explicit owner admission complete. Library remains the capability catalog. Assets use the extracted existing Notebook transaction owner without notebook ownership; tools use ordinary panels and existing History/context. [Asset contract](ASSET-EDITING.md), [status](STATUS.md), [owner disposition](reviews/recovery-acceptance/owner-admission/README.md). RR-05/06/10 remain reference-only; RR-11 deferred. Advanced WD scope and CFG membership remain incomplete requirements, not blockers to this bounded acceptance.

## Current priority — owner direction 2026-12-02

Owner-approved delivery order: **APK → Merchant Base → game / World Development.** Recovery architecture acceptance is complete locally at the checkpoint above. Preserve independent admission gates for future changes and all original branches; do not restart from an older runtime.

1. APK: reusable Panel-Base Android packaging, not a one-off merchant wrapper. Produce an installable, testable package from a selected configuration; verify camera/files, persistence, lifecycle, mobile navigation and signing/distribution readiness.
2. Merchant Base: first commercial APK, target $0.99 one-time purchase. Reuse the existing merchant implementation and Shopify connector; simplify default mobile workflow, not working capabilities. Capture photos and purchase cost, inventory, research/listing preparation, review/approve, Shopify publishing and existing supported merchant features. Audit actual reusable functionality before implementation; verify merchant-specific authorization, tenant isolation, secure credentials, explicit publish approval, and sustainable AI/service costs. Test against owner-controlled MayFaire stores only with consent; prepare distribution without automatic release. No forced feature expansion or duplicate merchant codebase. Owner-confirmed commercial differentiator: on-demand Shopify-to-Etsy cross-listing via independent reusable marketplace adapters and existing Merchant product/context services; no pair-specific connector, storefront/theme dependency or recurring transfer subscription. Start with explicitly approved Etsy drafts and separate live publication; continuous synchronization remains a distinct later capability. See [marketplace direction](MARKETPLACE-ARCHITECTURE.md#owner-direction--merchant-base-cross-listing-2026-12-02).
3. Resume WD/game from preserved recovery checkpoint and existing requirements; no game work discarded. CraveWave remains a later APK consumer; AIC and other tracks retain their existing boundaries.

The accepted Panel-Base baseline is established. This handoff stops at a verified APK-development starting point; Android implementation is a subsequent task. Target introductory price is approximately $0.99; remote product wording records the proposed one-time purchase, not authorization to charge.

### Preserved World Development requirements

Exact independent admission of the bounded RR/WD/CTX/DE/FC candidate is complete. Preserve the recovered [World Development acceptance/coverage contract](WORLD-DEVELOPMENT-REQUIREMENTS.md). DE-01/FC-01 now have native candidates, project-owned graph persistence and multi-domain scenarios; advanced WD work remains explicitly incomplete. World records are an immediate consumer; Pokémon and unrelated inventory fixtures establish generality. FC execution, advanced DE analysis and AI and advanced MCP remain deferred. Preserve CTX and newer local WD work. The separate feature/dataset-flowchart-world-reuse branch is preserved and reconciled into the current candidate; see [reuse findings](WD-DE-FC-REUSE.md).

## Work index
States: idea, planned, active, candidate (code exists), verified (revision-bound acceptance evidence), integrated (accepted into shared development). Unknown is not success. Work IDs are not runtime capability IDs.

| ID | Work / aliases | State | Owning contract / evidence | Next gate |
|---|---|---|---|---|
| RR | Recovered capability reuse RR-01–11; artwork/assets/sprite/tile/frame/part animation, legacy recovery, History | Integrated locally; bounded scope independently reviewed and owner-admitted at c238a99 | [Recovery contract](RECOVERED-CAPABILITY-REUSE.md), [asset ownership/tool contract](ASSET-EDITING.md), [final acceptance](reviews/recovery-acceptance/owner-admission/accepted-verification.json) | Independent review and exact sixteen-entry owner admission complete; RR-05/06/10 reference-only, RR-11 deferred |
| CFG | Configuration, config selector, Program bar, CFG-03, CF03, CF-03, CFG-06, Demo, Default, Music, Draw | Candidate; six configs active (Default, Library, Features, Game Developer, Music, Draw) with tool membership; each tool is its own panel; config switching hides demo panels; default/changed/saved layouts with explicit Save layout (2026-12-20); responsive %-based default layouts (2026-12-20); custom configs editable | [Workspace direction](COMPOSABLE-WORKSPACE-DIRECTION.md), [config development](CONFIGURATION-DEVELOPMENT.md) | CFG-06 membership implemented; CFG-05 Pokémon configuration remains open |
| CTX | Scoped context, shared/independent binding | Integrated locally at c238a99 | [Feature contract](FEATURE-CONTRACT.md), [receipt](https://github.com/mayfairefinds-debug/panel-base/blob/050afadbe93703daa211b85bb0f7d49bc94128ac/docs/SPINE.md), [final acceptance](reviews/recovery-acceptance/owner-admission/accepted-verification.json) | Accepted bounded implementation; final combined native isolation/lifetime/configuration pass; future changes retain review gates |
| WD | World development, game creator, game developer, world editor, zones, climates, world layers | Integrated locally for bounded scope; further implementation deferred until APK/Merchant Base; partial requirements at c238a99; owner world editor layout notes 2026-12-19 (globe, zones panel, climates panel, 0–13 layers, zone-vs-label distinction, shared Draw tools, elements toolbar) | [Canonical requirements/coverage](WORLD-DEVELOPMENT-REQUIREMENTS.md), [implementation](WORLD-DEVELOPMENT-IMPLEMENTATION.md), [game design](GAME-DESIGN.md), [game developer](GAME-DEVELOPER.md), [modular assembly](MODULAR-WORLD-ASSEMBLY.md), [historical WD receipt](https://github.com/mayfairefinds-debug/panel-base/blob/e4bcab4f4ffb344e97386a6a5373837b4835af71/docs/SPINE.md), [final acceptance](reviews/recovery-acceptance/owner-admission/accepted-verification.json) | Bounded admission complete; artwork/versioning/editor/backup implemented; after APK/Merchant Base finish notebook links, terrain stacks, structure geometry, crafting transitions and constraints per coverage audit; world editor layout from owner notes pending contract |
| PT | Panel-tool standard, add tool | Active; initial cross-tool audit recorded | [Standard](PANEL-TOOL-DEVELOPMENT.md) | Initial reusable tool audit and native scenarios accepted; continue broader tool coverage separately |
| FC | Flowchart, pools, workflows | Integrated locally for bounded reviewed scope at c238a99 | [Flowchart](FLOWCHART-TOOL.md), [final acceptance](reviews/recovery-acceptance/owner-admission/accepted-verification.json) | Pure-model/path admission complete; richer source-reference UI partial; execution/negative analysis deferred |
| DE | Dataset Explorer, data explorer, combinations | Integrated locally for bounded reviewed scope at c238a99 | [Dataset Explorer](DATASET-EXPLORER-TOOL.md), [final acceptance](reviews/recovery-acceptance/owner-admission/accepted-verification.json) | Composition admission complete; multi-source/results/advanced analysis deferred |
| UC | Universal hobby/TCG capabilities UC-01–20 | Mixed; UC-20 deferred | [TCG plan](USE-CASE-TCG-PLAN.md), [capability queue](CAPABILITY-QUEUE.md), [receipts](https://github.com/mayfairefinds-debug/panel-base/blob/e4bcab4f4ffb344e97386a6a5373837b4835af71/docs/SPINE.md) | Preserve earlier foundation checkpoint; verify individual scope; UC-20 paid-account access pending |
| PB-EM | Website addon, embed, Square pilot | PB-EM-001–006 historically verified locally; external gate open | [Embed](UNIVERSAL-EMBED.md), [Status](STATUS.md) | Owned site/plan/CSP; commerce/removal acceptance |
| SHOP | Shopify theme, Mantis Gaming Studios | Existing native delivery; pilot open | [Theme](SHOPIFY-THEME.md) | Independent native adapter and consented pilot |
| MAY | MayFaire site, inventory, branding | Mixed backlog | [Update queue](PANEL-BASE-UPDATE-QUEUE.md), [MayFaire](MAYFAIRE-FIRE.md) | Promote one verified assembly at a time |
| MER | Merchant’s Square, Whatnot, intake | Existing application; scoped backlog | [Merchant](MERCHANTS-SQUARE.md), [Systems](SYSTEMS.md) | Follow owning system; no automatic provider writes |
| DEV | Development Pulse, Panel-Base Developer, Agent Guild, progress | Candidate local efficiency workflow at 7ac7d99; Pulse/Guild integration proposed | [Development Pulse](DEVELOPMENT-PULSE.md) | Reuse existing contracts; Guild owns tickets |
| APK | Android packaging, APK factory, reusable mobile host | Planned; reuse audit complete, implementation unopened | [Android starting point](ANDROID-PACKAGING.md), [Distribution](DISTRIBUTION.md) | Accepted baseline ready; next authorized implementation task is shared host and two-configuration package proof |
| MB | Merchant Base, commercial merchant APK, cross-listing | Planned; first commercial Android consumer; target introductory ~$0.99 | [Merchant product](MERCHANT-PRODUCT.md), [Marketplace architecture](MARKETPLACE-ARCHITECTURE.md), [Android starting point](ANDROID-PACKAGING.md) | Reuse Merchant/Shopify; simplify workflow; Etsy draft transfer remains unimplemented and separately authorized; no provider actions |
| AIC | AI Chat Builder, personal AI, offline chatbot, Android APK, conversational learning | Independent candidate; not integrated or reverified here | [AI Chat Builder](AI-CHAT-BUILDER.md) | Phone acceptance and independent admission on its own branch |
| DRAW | Draw, Art, pixel art, sprite editor, asset creation, pixel canvas | Candidate; 8 panels (Canvas windows, Tools = tool buttons only, Canvases, Selection, Color, Layers, Animation, Assets); per-canvas header actions; SlippSprite tools ported as pure functions (`core/pixel-tools.js`, `DRAW_TOOLS` registry) behind icon atom buttons; brush size, drag shapes with Shift constrain, select/wand/copy/cut/paste, text, pattern, pick, nudge, shortcuts; real layers; frame strip with play and onion skin, parts under Advanced; asset folders, thumbnails, Duplicate; Game tile art on maps. Next gate: owner hands-on review on development/consolidated | Owner notes (handwritten); follows [config development](CONFIGURATION-DEVELOPMENT.md) pipeline; existing sprite tools in [ASSET-EDITING](ASSET-EDITING.md); SwatchBox.io source reference | SwatchBox has combinatorial dimensions (Tip×Media×Apply×Stroke) for future tool model evolution; needs dedicated contract |
| PROJ | PB Projects, working folder, file explorer, shared projects | Idea; owner notes 2026-12-19 describe three project types (offline/shared/community), working folder concept, live collaboration awareness | Owner notes (handwritten); existing game project panel in [WD tools](WORLD-DEVELOPMENT-IMPLEMENTATION.md); Supabase for shared | Needs contract; distinguish from game-project-panel; define project/working-folder/file-explorer panel |
| COMM | Community, friends, groups, teams, forum, child safety | Idea; owner notes 2026-12-19 describe accounts, friends, skill-gated contributions, forum, family permissions, report system; deferred | Owner notes (handwritten); existing profile/communications in [PROFILE-COMMUNICATIONS](PROFILE-COMMUNICATIONS.md) | Deferred; 18+ default; needs account/identity decisions before implementation |
| OVERLAY | Desktop/mobile overlay, extension, headless | Proposed | [Workspace direction](COMPOSABLE-WORKSPACE-DIRECTION.md) | Host-specific feasibility |
| PROVIDER | Alerts, MCP, hosted config, marketing | Deferred/independent | [Connectors](CONNECTORS.md), [Marketing](MARKETING-DISCOVERY.md) | Explicit authorization |
| DELIVERY | Packaging, publication, outreach, Maine Vintage Toys | Independent; acceptance open | [Distribution](DISTRIBUTION.md), [Publishing](PUBLISHING.md) | Local testing; owner authorization for external actions |

## Branch ledger
| Track | Branch | Inspected revision | State |
|---|---|---|---|
| Accepted remote | development/consolidated | 0c37e547c5cd5d668aa85bf6a306958f59005bfa | Accepted runtime cddc957 plus documentation pointer; unchanged |
| Local base | development/consolidated | cddc957b2498fb5888f2e9cfc5b3d24e8ce39808 | Commercial/private dirty work preserved; misleading upstream points at architecture baseline |
| CTX | feature/scoped-panel-context | 050afadbe93703daa211b85bb0f7d49bc94128ac | Included via combined integration; native lifetime/isolation rerun passed |
| WD remote | feature/workspace-configuration-switch | e603731cfa5b8295315e8059fa56be108f71a6d6 | Original remote preserved |
| WD local | feature/workspace-configuration-switch | a46786a0991ba35a79633b13f10db0f5474f4a9f | One local commit beyond remote, included via combined integration |
| Prior combined | integration/world-development-scoped-context | 173925905fe609329635046e35c773ab85f3e2ff | Prior native/package verification; 16 admission violations retained |
| Admission packet | review/world-development-context-admission-1739259 | 717e643390f7e40d32426ff77e2889a19e45022d | Included; original branch preserved |
| DE/FC | feature/dataset-flowchart-world-reuse | 6f8080b87e9e07a10f32996c6cfea6ff5e1e8f50 | Merged with conflict reconciliation, not wholesale replacement |
| Central spine latest | integration/spine-single-entry | d78944bad340014bc96f8166ebcd96565c723894 | Merchant priority, product and cross-listing changes reconciled additively; corrected recovery runtime and AIC candidate receipts retained |
| Local accepted source | integration/recovery-accepted | c238a9948b4f43a6729ee4c291d2b7172ce7d3ae | Owner-approved exact path admission; final architecture/check/Node/native/package pass; subsequent receipt commit documentation-only |
| Reviewed corrected runtime | review/recovery-architecture-acceptance | 11f7338047c2918eb4d48cb289c2c3ac8b8724bb | Corrected semantic review accepted by owner; runtime unchanged in local accepted baseline |
| Acceptance tested candidate | integration/recovery-acceptance | 3775b20bd6b9b2927023e6cb77db84026140077b | Runtime53 retained; 24 native pass; 536 Node pass/1 admission fail/1 skip; final docs-only receipt follows |
| AI independent | ai-chat-builder | f013a486eadff7385a463878f37b588aec957ff3 | Separate Android candidate; phone gate open; runtime excluded |
| Artwork implementation | recovery/assets-sprites-animation | 53f63065c5463838a56328ff43f8dc0e47e80445 | Independent assets/shared blob extraction, sprite/frame/part editing, game pins/backup; 536 Node pass/1 admission fail/1 skip; 23 native pass and exact ZIP verified; admission open |
| Preserved recovery checkpoint | recovery/capability-reuse | 548d9fdeccf2339481a7cc1749c8e57c365920c9 | Original branch retained unchanged; base for artwork continuation |
| Recovery implementation | recovery/capability-reuse | afbd26c5011249c1bbe3fa926856baffe18e32ef | Atomic grid tools, separate-project map/seed reference recovery, session History; 525 Node pass/1 admission fail/1 skip, native/package verified; independent admission open |
| Latest spine reconciliation | docs/world-tools-spine-reconciliation-20261130 | 91a41dfd4045b99e945583d21e889d0fe31f8f64 | Newer checkpoint/push receipt and independent review metadata preserved; runtime not taken from this documentation branch |
| Combined checkpoint | integration/world-tools-reconciliation-20261130 | 93b79809592a3bcc7f19261643aa0a32b436aec5 | Code plus completed review/verification packet; not accepted |
| Tested runtime | integration/world-tools-reconciliation-20261130 | 236ca6c6200d37749eadd6b0857e510858d0353d | Runtime byte-equals checkpoint; 17 native and 5 extracted-world pass; Node 517 pass/1 admission fail/1 skip |
| Configuration requirement | docs/configuration-demo-default | 5020d34d50831b8a41daf3f32fe287f4d57346f7 | CFG-06 owner requirement retained in workspace direction; runtime open |
| Efficiency local | feature/development-efficiency | 7ac7d99aea7b2cc8f5f45073d5f52804c92456c6 | Local workflow track; not integrated or independently accepted here |


CTX and WD use DataChannel and explicit injected sources; configuration provides defaults, not exclusive context. Groups, context, information flow and visual ownership are distinct. The bounded integration passed exact admission and final combined native isolation/game/package verification. Future changes retain these gates; advanced requirements are not implicitly accepted.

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
| Flowchart, pool, graph, execution | [FLOWCHART-TOOL](FLOWCHART-TOOL.md) | dist/components/flowchart.js; dist/core/descriptive-graph.js; project-owned document saves |
| Dataset explorer, combinations, negative analysis | [DATASET-EXPLORER-TOOL](DATASET-EXPLORER-TOOL.md) | dist/components/dataset-explorer.js; existing descriptor/table/query/chart composition |
| Artwork, assets, sprite, tile art, animation, parts, frames | [Assets and sprite tools](ASSET-EDITING.md) | core/assets.js, sprites.js, sprite-draft.js; platform/assets.js, blob-records.js; components/asset-browser.js, sprite-editor.js |
| Notes, notebook, connected notes | [NOTE-WIDGET](NOTE-WIDGET.md), [PROGRAM-NOTES](PROGRAM-NOTES.md) | [SYSTEMS](SYSTEMS.md) maps source/tests |
| World viewer, hierarchy, scene, tiles, definition bank, project manager | [World requirements](WORLD-DEVELOPMENT-REQUIREMENTS.md), [implementation](WORLD-DEVELOPMENT-IMPLEMENTATION.md) | dist/game-project.js; dist/game-source.js; dist/game-workspace.js; dist/game-*-panel.js |
| Inventory, item viewer, Queue, intake, Shows | [INVENTORY](INVENTORY.md), [ITEM-VIEWER](ITEM-VIEWER.md), [QUEUE](QUEUE.md), [SHOWS](SHOWS.md) | [SYSTEMS](SYSTEMS.md) maps Merchant source/tests |
| Collection, matching, completion, builder, comparison | [COLLECTIONS](COLLECTIONS.md), [LIST-MATCHING](LIST-MATCHING.md), [COLLECTION-COMPLETION](COLLECTION-COMPLETION.md), [COLLECTION-BUILDER](COLLECTION-BUILDER.md), [RECORD-COMPARISON](RECORD-COMPARISON.md) | [SYSTEMS](SYSTEMS.md) maps source/tests |
| APK, Android packaging, reusable mobile host | [Android starting point](ANDROID-PACKAGING.md), [Distribution](DISTRIBUTION.md) | APK work row; existing AIC host/build on isolated ai-chat-builder branch; no runtime integration yet |
| Merchant Base, merchant APK, Shopify to Etsy, cross-listing | [Merchant product](MERCHANT-PRODUCT.md), [Marketplace architecture](MARKETPLACE-ARCHITECTURE.md), [Connectors](CONNECTORS.md) | MB work row; existing Merchant composition and connector manager |
| AI Chat Builder, offline chatbot, AIC APK | [AI Chat Builder](AI-CHAT-BUILDER.md) | Separate ai-chat-builder branch |
| Draw, pixel art, pixel canvas, art config, asset creation | DRAW work row; follows [config development](CONFIGURATION-DEVELOPMENT.md); existing sprite tools in [ASSET-EDITING](ASSET-EDITING.md) | 6 panels implemented; config switch verified; SwatchBox.io combinatorial tool model for future |
| Projects, working folder, file explorer, shared projects | PROJ work row; existing game project panel in [WD tools](WORLD-DEVELOPMENT-IMPLEMENTATION.md) | Panel concept: working folder (top) + project files (bottom) in one panel; shared via Supabase |
| Community, friends, groups, teams, forum, family | COMM work row; existing [PROFILE-COMMUNICATIONS](PROFILE-COMMUNICATIONS.md) for identity shell | Deferred; accounts/friends/skill-gated contributions/child safety; 18+ default |
| Bottom bar, bottom header, screen split, smart snap | [PANELS-FLYOUTS](PANELS-FLYOUTS.md) | dist/core/panel-geometry.js; dist/core/docking.js; additional bar areas not yet implemented |
| Development, tickets, spine, progress | [AGENTS](../AGENTS.md), [DEVELOPMENT-PULSE](DEVELOPMENT-PULSE.md) | This spine owns task routing; no duplicate registry |

Other terms: use [SYSTEMS](SYSTEMS.md) row names, then [capability discovery](ATOM-CAPABILITIES.md). Search only mapped owners and references. If no match, state the gap and register a proposed requirement rather than silently redefining terms.

## Maintenance
Each new idea resolves to an existing row/contract or gets one stable ID, aliases, state, owner and next gate. Preserve decisions, exploratory ideas and open questions separately in the owner contract. Update the row, not a transcript. Evidence belongs in [STATUS](STATUS.md); capability discovery in the canonical catalog; history in Git. Existing detailed queues remain subordinate requirements sources, not independent current-work indexes. Checkpoint changes update the work row and branch ledger; reconcile centrally at integration. Record exact revision and verification limitations. A new conversation saying continue uses this index, not memory. Run `npm run spine:check` (also part of `npm run check`). It validates structural routing, IDs, branch revision format and local links; it cannot establish semantic uniqueness, evidence truth, or detect all unregistered work. Independent review and actual branch/test inspection remain required.

Immutable historical receipts: [shared](https://github.com/mayfairefinds-debug/panel-base/blob/e4bcab4f4ffb344e97386a6a5373837b4835af71/docs/SPINE.md), [CTX](https://github.com/mayfairefinds-debug/panel-base/blob/050afadbe93703daa211b85bb0f7d49bc94128ac/docs/SPINE.md), [WD](https://github.com/mayfairefinds-debug/panel-base/blob/e603731cfa5b8295315e8059fa56be108f71a6d6/docs/SPINE.md), [PT](https://github.com/mayfairefinds-debug/panel-base/blob/e9f34ee34e5c3379aa37ea14f2330194af48742e/docs/SPINE.md). Private/local originals untouched. World Development requirements are repository-owned in WORLD-DEVELOPMENT-REQUIREMENTS.md. Missing original N/C wording is documented there; external documents or prior conversations are not prerequisites.
