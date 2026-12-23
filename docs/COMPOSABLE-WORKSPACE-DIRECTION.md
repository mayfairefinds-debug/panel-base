# PanelBase — user-owned composition direction

Inherits [PANELBASE.md](../PANELBASE.md). Preserved owner decision record and future direction; current work and observed verification are routed through SPINE, STATUS and SYSTEM-CONSOLIDATION.

Decision record: 2026-11-23. Confirmed by the owner. This is target architecture, not a claim that migration is complete.

## Ownership and interaction

```mermaid
flowchart TD
 H[Human] --> D[Do it myself]
 H --> T[Talker — Guild conversational interface]
 T --> P[Planner — Guild planning role]
 D --> U[PanelBase UI]
 U --> L[Library / Capability Explorer]
 U --> W[User-composed workspace]
 P --> G[Agent Guild]
 G --> M[MCP / authorized transport]
 L --> C[Shared capabilities]
 W --> C
 M --> C
 C --> F[Independent functions and operations]
 F --> R[Data, resources and connectors]
```

Human owns intent, decisions and composition. AI is an optional delegated route under the human, not a parallel authority or a prerequisite for PanelBase. Agent Guild owns Talker, Planner, Resolver, Workers, Workshop, tickets, verification and AI progression. The human speaks to Talker, which relays to Planner; Planner proposes, Resolver enforces approved operations, and workers voluntarily claim work. Talker and Planner may share a model but retain distinct roles. See [Guild architecture](https://github.com/mayfairefinds-debug/agent-guild/blob/main/docs/ARCHITECTURE.md). Human can switch between direct action and delegation at any point. Both routes use the same underlying operations, with appropriate authorization. Guild does not own PanelBase composition.

## Library and workspace

Library is a usable inventory of available atoms, renderers, components, functions, capabilities, features and presets, not merely developer documentation. Capability Explorer is the human-facing discovery surface; an eventual MCP projection provides machine discovery of permitted operations. Catalog metadata is not proof of a runnable capability or permission.

The user chooses functions, names panels, groups items, places them and saves arrangements. Think of a user-created list with a title and purpose: the list is a panel, the entries are functions. This is a composition metaphor, not a mandated layout or taxonomy. Do not pre-group functionality on the user's behalf or force a workflow. Existing panels, flyouts, groups, atoms, layout and persistence are the foundation; do not build a competing workspace engine. Support direct use of functionality as well as placement in a workspace.

## Merchant's Square

Merchant's Square is the practical example of a composed PanelBase workspace, potentially a branded saved arrangement or preset. Its existing separate entry point and private service boundaries are current implementation facts, not a requirement to maintain a separate user-facing product forever. The owner should be able to use PanelBase itself for the same merchant functionality.

Extract or expose existing functions where appropriate rather than duplicate or rewrite them. Inventory, capture, research, investigation, studio and marketplace operations should be available to authorized users independently of the Merchant arrangement. Domain rules, provider secrets, durable state and authorization remain in their owning services, never in generic visual atoms. PanelBase must remain usable without merchant services or AI.

Example: capturing a picture produces an image, not inherently an inventory item. An authorized user can reuse that image for inventory, an investigation, a show or a social post without capturing it again. Context-specific associations are explicit; respect ownership, permissions and lifecycle.

## Development checkpoint

- Existing capability branch contains the registry, initial adapters, feature contract/host, Library/Capabilities/Features panels and local merchant lab.
- Full user-authored arrangement packaging, general reusable merchant functionality extraction, authenticated MCP transport and Guild integration are incomplete. The later architecture candidate has separate passing browser regression evidence in SYSTEM-CONSOLIDATION; this dated checkpoint is not the current status.
- Investigation/studio and documentation branches are parallel to the capability branch. Preserve their work and reconcile shared files during integration. Do not treat either branch as containing the other.
- Original proposed next step (not current task authority): audit both repositories and establish a working human-directed development cycle inside PanelBase; [Development Pulse](DEVELOPMENT-PULSE.md) tracks plans and evidence. Registry, documentation and MCP exist to make small independent development tasks discoverable and executable by humans and Guild workers. Merchant/studio extraction is useful subsequent work, not the immediate priority. Avoid inventing mandatory groups or new abstractions before checking existing code.
- Keep implementation status separate from target direction. Verify direct UI paths, saved arrangements, data reuse, lifecycle and authorization; later verify authorized AI invocation against the same operation.

References: [Architecture](ARCHITECTURE.md), [Feature contract](FEATURE-CONTRACT.md), [Atom capabilities](ATOM-CAPABILITIES.md).

## Named configuration selection — owner direction, 2026-11-29

A configuration is the user's choice of context and tools in the existing workspace, not another application. The selector is an ordinary control in a user-positionable bar (top left is an example). Selecting Inventory, World development or another named configuration presents its configured tools and source context; returning restores the earlier arrangement and work. Existing panel positions may be captured as initial defaults. Do not require exhaustive capability mapping, a new workspace engine, a replacement schema or a domain-specific production entry point.

### Implementation sequence (small increments)

| Step | Existing owner / action | Exit evidence |
|---|---|---|
| CFG-01 — prove layout switching | Existing `core/panel-settings.js`, `platform/panel-settings.js`, `PanelWorkspace.snapshot/applyLayout`. Exercise explicit disconnect/connect with distinct workspace scopes and existing panel identities. | A → B → A restores each layout without cross-scope writes; existing content identities untouched. |
| CFG-02 — selector in existing bar | Inspect `dist/index.html`, `dist/app.js` and existing select/bar primitives; use the same PanelWorkspace and existing Base settings host. Preserve legacy single-workspace settings and unrelated panels. | Native keyboard/pointer selection, ordinary movable bar, no parallel root, default arrangement from existing panels. |
| CFG-03 — context and tools | Use existing composition, trusted FeatureHost, source/permission adapters and mounted panel visibility; supply explicit configuration references and defaults. Do not make a new universal manifest. | Two distinct configurations using actual existing tools; switch and return without losing draft/data identity, leaking scope or performing implicit writes. |
| CFG-04 — user configuration | Reuse existing layout snapshots/repositories and explicit host persistence; allow user-selected tools and arrangements, not imposed domain groupings. | Reload and switch restore saved preferences; unknown references and failed restoration visible; no source data in geometry storage. |
| CFG-05 — practical proof | Compose Pokémon team planning from supplied records, comparisons, collection builder, related records, collection queries and conditional calculation. World-development editor now has an independently authorized implementation track (WD-01–06 in SPINE); no game engine, capture, automation or provider access is implied. | Existing components reused, supplied data provenance and unknowns retained, no new capability without evidence. |

CFG identifiers are local work labels, not new capability IDs. CFG-01 is the immediate proof; subsequent steps are proposals until inspected and material interaction/persistence decisions are confirmed. In particular, confirm whether switching retains inactive tools mounted or explicitly suspends them, how dirty drafts are handled, and how user-created configurations are stored. Do not silently settle cross-device persistence, permissions or background work. Reuse the existing distinct feature, composition and public embed contracts. A configuration selector must not bypass host authorization.

Pokémon planning example: record identity and game/version; base stats, IVs, EVs, nature, ability, learned moves, held item, status conditions; team membership, role, type and stat comparison; move/item/ability interactions; conditional damage and recovery; breeding costs/parent requirements; shopping filters. These are requested or explored use-case facts, not new universal capabilities. Exact PokeMMO rules, learnsets and prices require verification; unknown values must stay unknown. No live game overlay or automated gameplay is included.


World Development implementation uses the same named configuration selector, existing panel workspace and project-owned records. The recovered requirements package and [later owner decisions / reuse crosswalk](WORLD-DEVELOPMENT-CHAT-ADDENDUM.md) own domain intent; see [SPINE](SPINE.md) for active slices and [STATUS](STATUS.md) for verification. WD-03 provides the actual source-binding proof for CFG-03, without introducing another configuration contract. The world viewer, hierarchy and inspector are separate existing-workspace panel instances, not nested application regions. The current local project schema is a bounded authoring candidate, not a full world runtime.


## Concurrent context bindings — owner direction, 2026-11-30

Context (conceptual L0) and configuration (conceptual L0.5) are responsibilities, not new implementation layers. Existing seven-layer import direction remains unchanged.

- A configuration offers a default source context and tool arrangement, not a global exclusive active document or security boundary. A game project can remain open while an independent tax/reference panel or inventory intake panel works against its own context. Focus, hover, moving, minimizing, or opening another panel must not implicitly retarget the first project's tools or writes.
- Panels may follow a supplied shared context, or receive a separate explicit context at launch/binding. Multiple panels may deliberately share one context; multiple contexts may coexist. These are minimum behavioral modes, not mandated UI labels, a new registry, or an exact API. Panel-local presentation/brush/drafts are distinct from shared selection and source identity.
- Bindings carry explicit source identity, scope/record selection and revision or generation where relevant, and host-supplied operations. A nonmatching source, unavailable record or unauthorized operation is not a fallback to whichever project is active. Context itself does not grant permissions. Writes go through the bound source owner, validate intended target/revision, and remain explicit. Selection alone never writes or migrates records. Preserve scope on unrelated focus/configuration changes; dirty rebind handling must be explicit, not silent.
- Example acceptance: world viewer and hierarchy follow project A, an inspector explicitly opened against project B remains B, a tax/reference panel and an inventory panel remain independent; selections/edits in one do not mutate or rebind the others. Use synthetic data, no live financial/inventory actions. Test same record IDs across scopes, stale callbacks, close/reopen, binding failures, and layout switches; do not assume cross-device sync or background processing.
- Reuse existing DataChannel, descriptor, feature/source contracts and Merchant item-context precedent. Distinguish observable state from authoritative repository and authorization. No global mutable context singleton, new universal configuration schema, duplicate workspace, or wholesale refactor. Exact persistence and binding-picker interaction remain open; prove injected bindings first.

### Parallel delivery boundary

Shared context work: branch `feature/scoped-panel-context` (CTX track); World Development stays on `feature/workspace-configuration-switch` (WD track). Both start from the shared documentation checkpoint. CTX owns generic context binding semantics, existing generic source/channel and host integration as necessary, and synthetic cross-domain isolation proofs. WD owns game records, repository and independent domain tool mounts; use injected scoped observable reads and explicit host callbacks compatible with the above behavior, not a competing generic context framework. Keep game composition changes on WD, avoid simultaneous edits to shared host files where possible; if necessary record and reconcile exact overlapping changes. No branch merge, deployment or guardrail change without final review. CTX does not need a real taxes or Merchant migration to prove isolation. WD can progress with existing DataChannel and a narrow game-owned adapter; reconcile with the independently reviewed shared implementation at integration. See SPINE and WORLD-DEVELOPMENT-CHAT-ADDENDUM for stage routing.


## Demo and Default configuration separation — owner direction, 2026-11-30

Observed during owner testing: switching from the current Default configuration to another configuration leaves demonstration panels visible. The demonstration arrangement must not be an implicit base layer beneath every configuration.

### CFG-06 — configuration membership and initial selection

- Rename the existing demonstration arrangement to **Demo**. Provide a separate **Default** configuration as the user's own workspace, initially clean of demo content. The common workspace shell, navigation and configuration selector remain available.
- The public live site's first visit starts in Demo. A returning visitor's valid saved configuration takes precedence; do not force Demo on each reload. This is a future release requirement, not authorization to deploy now.
- Configuration switching must hide the outgoing arrangement's panels and show the incoming arrangement's configured panels. Demo-only panels must not remain visible in Game Developer, Library, Features or Default unless the user deliberately adds them there. A panel may be explicitly shared across arrangements; do not confuse shared presentation membership with shared source context.
- Preserve each arrangement's existing panel identities, positions, sizing, visibility, drafts, data and settings on A → B → A and reload. Hiding is presentation only; do not destroy content or implicitly rebind sources. Independent panels may still be opened deliberately through existing controls.
- Reuse the existing configuration selector, PanelWorkspace snapshot/applyLayout, existing persistence and configuration membership in dist/app.js and dist/index.html. Do not add a workspace engine, registry, new universal schema or domain-specific shell.
- Existing stored 'default' arrangements must be migrated without discarding user work. Determine how to distinguish legacy demo defaults from actual customized arrangements using existing stored evidence; if ambiguous preserve the saved user arrangement and do not silently reset it. Exact migration mechanics remain to be inspected.
- Acceptance: first visit to public demo starts in Demo; Default has no demo-only panels; Demo → Game Developer → Default → Demo restores the correct membership and each saved arrangement; Library/Features/custom configurations do not inherit demo panels; explicit shared/independent panels remain usable without source rebinding; returning visitor restores valid saved selection; legacy customized layouts survive; keyboard/pointer and narrow viewport work; no implicit writes or loss of dirty drafts.
- Sequence after the active WD/CTX integration is reconciled. Documentation only at this checkpoint. No runtime changes, release publication or independent acceptance claim.


### CFG-06 refinement — Welcome starting screen and optional Demo (owner direction, 2026-12-23)

Supersedes the earlier requirement above that the first public visit automatically opens the heavyweight Demo arrangement. First visit opens the Welcome starting screen; Demo is optional and Default is the blank working space. Leaving Welcome by selecting a configuration opens that configuration normally with an additional centered ordinary floating base-panel raised above the other panels. It is popup-like in placement only: no separate window, modal dialog, dark backdrop, full-screen takeover, focus trap or blocked underlying tools. It has an explicit “Don't show Welcome again” choice. Keep manual discovery available and preserve returning saved selection. Existing space layout, content ownership and persistence contracts still apply: onboarding is shell presentation, not membership in every space or forced migration/reset of user layouts. Use the existing panel controller and native panel operations. See [PERF startup plan](WORKSPACE-STARTUP.md) for cold-budget and test requirements.

Owner confirmed the behavior, not the implementation or deployment. Clarify before implementation: recurrence on later switches vs just leaving Welcome, Close vs opt-out semantics/scope, Welcome content relationship to Demo, and ambiguous legacy Default migration.

## PROJ — local/offline data and optional connected storage (owner direction, 2026-12-23)

Owner confirmed local persistence is desirable unless the user chooses Supabase, and proposed an offline data mode that creates/helps define a project database without requiring the owner's Supabase. This extends the existing local/shared/community project idea, not a new data engine or connector registry.

Observed current ownership: Base shell `platform/storage.js` writes `base-workspace-v1` to browser localStorage (settings, custom panels/notes, configurations, layouts and tool references). Game's own `gameProjectRepository` uses `panelbase-game-project-v2` plus legacy v1, with validation, conflict detection and project JSON backup. Notebook and Assets use the shared transactional `platform/blob-records.js` IndexedDB primitive (existing `base-notes-v1` stores, separate domain ownership and backups). These are same-device/browser-origin stores, not ordinary project files or synchronized databases. Music's studio is session-only; don't claim all tools persist. Existing Merchant account/business data stays in its authorized backend; do not redirect it to anonymous local projects. A browser-local database is not proof that the entire app can launch with no internet (offline app delivery/cache/native packaging is separate).

Proposed direction to validate:
- Local project mode is usable without creating an account or connecting Supabase; no remote provision, upload, sync, or owner-hosted database dependency. Retain small shell preferences locally; structured records and binary assets use existing domain validators/repositories and the user-selected storage owner. Browser storage of real project assets is not the default (see refinement below). No migration to a new database merely to rename the mode.
- A future project data/setup tool helps define data structure (tables/collections, field types, keys/relationships, validated record operations), creates local project-owned storage only on explicit approval, and exposes inspect/edit/export/import using the same capabilities used by connected projects. Discover existing Dataset Explorer, descriptor/validation and repository contracts first; distinguish read-only exploration from authorized writes. No arbitrary SQL execution or universal replacement schema implied.
- Connected mode is an explicit user selection of their own authorized storage/connection, e.g. Supabase, through existing connector/host authorization boundaries. No automatic fallback to MayFaire/Panel-Base-owned credentials or database; no service-role secrets in the browser. Preserve local work, stable IDs, source ownership and revision checks. Preview/import/migration, synchronization versus authoritative remote operation, conflicts, deletion, shared membership and access rules require owner decisions before implementation.
- Portable backup/export/import and clear storage availability/status are essential; browser local data can be lost by site-data clearing, profile change or quota/eviction. User-selected working folder/file database is the preferred durable direction (see refinement below); concrete database engine, format and writable host support remain open. Browser storage uses origin isolation, not a regular folder by default. True offline launch needs separate delivery support and testing (including previously unseen tools); no implicit promise from local storage.
- Next gate: define the user-owned file/working-folder or database adapter and the browser-only trial alternative, data definition scope, project ownership, and backup/migration/sync behavior; audit domain repositories and existing Dataset Explorer/connector contracts before creating anything. Test no provider calls, explicit setup/writes, invalid schema/rollback, isolation of two projects, backup restore without network, remote opt-in and unknown/unavailable source states. Keep existing architecture admission and permission gates. No runtime or database changes authorized in this idea capture.


### PROJ refinement — choose durable project storage before creating real assets (owner direction, 2026-12-23)

Owner rejected browser-only artwork/sprite storage as the normal authoritative store for real work; it is suitable for the website/demo or explicitly accepted trial use. Preferred direction: first time somebody starts making/saving something, offer a real storage choice, not an implicit browser database. Suggest the platform's Documents location (Windows, Ubuntu/Linux, macOS), readily changeable to any permitted user-chosen folder/file. If the user chooses browser storage, explain that clearing site data, deleting the browser profile or storage eviction may remove the work, and offer backup/export. Ordinary browsing/Welcome must not trigger permissions or allocate a real project. Local preference/state pointers may remain in browser storage; the actual durable project files must survive losing those pointers.

Proposed flow (not implemented):
- At the first material project create/save, show a normal Panel-Base storage-choice panel: **Project folder / file** (recommended for real work), **Browser only** (explicit warning and choice), **Offline database** (planned option, visibly unavailable until implemented; user-selected file/folder, no owner's Supabase), plus explicit connected storage via existing connectors when appropriate. Do not silently route an unavailable real-work choice to browser storage. If a selection is cancelled or access denied, keep the draft intact and report unsaved state.
- Use a platform-native Documents suggestion, not a hard-coded username or filesystem location. In a browser with user-file APIs, use a user-initiated picker with Documents as its starting hint and retain only supported granted handles/relative references and optional display label; the path string itself never grants access. In supported native hosts, use their native file/directory chooser and access model. Browser picker support is not universal; a portable backup/import or explicit Save As fallback is required, honestly labeled (not continuous file persistence). See [MDN directory picker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker) and [Chrome file access guide](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access), consulted 2026-12-23. No new runtime dependency has been chosen.
- Project-owned files, stable artwork IDs/versions, project metadata and structured records must travel together or be explicitly manifest-linked. Keep relative references under a chosen root where applicable; don't tie identity to absolute OS paths. Existing domain validators, AssetRepository APIs and backup contracts are the starting point. A folder of ordinary PNGs alone is not equivalent to a versioned sprite project. A portable project manifest and/or user-owned offline database file plus asset directory is a candidate, not an approved format. Keep the offline database option a placeholder until a real adapter and recovery contract exist.
- Opening the app restores the last authorized project reference where available, not an assumed writable filesystem path. If a pointer is cleared, project is moved, permissions are revoked, or the file is missing, offer **Open existing project / Locate project** and validate its identity, revision and references before rebinding. Do not create an empty replacement, retarget references, overwrite, or fall back to a hidden browser copy. Reopening the same project must retain stable IDs/versions/bytes. Real data belongs to user-chosen storage, not to the browser's remembered pointer.
- Preserve legacy browser projects and artwork: do not delete or auto-migrate existing IndexedDB/localStorage content. Provide explicit export/copy to durable storage, validate/read back complete records and bytes, then require a separate explicit choice before deleting the old source. Existing browser-only mode stays supported. Browser storage used for caches/drafts (if needed) must never be represented as the only durable copy of file-backed work.
- Invariants: host adapters own permission/write/atomicity/conflict and recovery; no silent remote upload or provider fallback. Preserve current artwork immutable originals and version lineage, transaction-equivalent failure behavior, draft/save boundaries, local-only work and authorization. Preserve PERF's small startup: file/database adapters load only when requested/necessary for restoring selected project; no permission prompt on Welcome.
- Verification gate: new project on supported Windows/Linux/macOS host, user changes suggested folder, cancelled/denied picker, no supported picker, disk-full/write failure, interrupted save, invalid/colliding file, lost local browser pointers, moved folder and reselected correct/wrong project, reference/version integrity, browser-only warning/backup, reversible migration, no network, cold startup and cross-project isolation.

Open implementation decisions: project manifest/folder versus single database file or a hybrid, when the initial storage prompt appears for existing unsaved drafts, supported target hosts and portable fallback, explicit save versus autosave cadence, conflict and crash recovery, offline DB engine/schema. Confirm before implementing these semantics. Storage direction is accepted, not a demand to build the database now.
