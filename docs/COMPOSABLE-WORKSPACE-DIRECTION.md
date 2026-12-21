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
