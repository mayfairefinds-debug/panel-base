# Panel-tool addition — documentation and development standard

Inherits [PANELBASE.md](../PANELBASE.md), [AGENTS.md](../AGENTS.md), [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md), [USE-CASE-DEVELOPMENT.md](USE-CASE-DEVELOPMENT.md). Owner requested standardizing panel/tool addition on 2026-11-30. This is a documentation/process candidate, not a new runtime contract, mandatory interface, registry, layer or change to panel semantics. Root and owning contracts remain authoritative.

## 1. Evidence and retrospective
Baseline: e4bcab4f4ffb344e97386a6a5373837b4835af71. Reviewed root, AGENTS, SYSTEMS, PANELS-FLYOUTS, PANEL-GROUPS, ITEM-VIEWER, NOTE-WIDGET, PROGRAM-NOTES, COMPOSABLE-WORKSPACE-DIRECTION, USE-CASE-DEVELOPMENT, checklist/extensions and catalog excerpts. Documentation/source inventory review only; no fresh browser execution or exhaustive implementation audit.

| Existing tool/contract | Lesson |
|---|---|
| Notes widget | Portable content can mount without a panel; shell handles housing; host owns repository and lifecycle. Optional device/recognition adapters and async disposal belong to this tool, not all panels. |
| Merchant Cameras/Input/Queue/Item viewer | Stable independent identities, explicit source-bound selection and host-owned writes; draft retention and hardware cleanup depend on actual behavior. |
| Connected notes / note board | Logical links and source identities are content, not geometry; native connection selectors coexist with pointer interaction. |
| Panel groups and housing | Existing logical/spatial/tabbed groups and normal panel/flyout/bar placement; no inference of data or operations from group membership. |
| Context direction | Shared or independent explicit scope; no implicit retargeting, permission grants or global source. |
| User functions / discovery | Existing explicit invocation and catalog; authoring/execution not assumed available. |

Ask what we did wrong with the Flowchart and Dataset Explorer proposals:
- Invented a group visual/semantics instead of existing panel groups; corrected by delegating all housing/grouping to the existing system.
- Treated a pool, typed connection and workflow engine as automatically new foundational capabilities. They are requirements to audit, not pre-approved gaps or atoms.
- Conflated descriptive graphs with executable flows and source context with data transport. Separate intent, references, authorization and run.
- Proposed outputs without explicit provenance, unknowns, revisions, failure, lifecycle or acceptance. Both specs now carry those sections.
- Mixed tool requirements with a Pokémon configuration and UI prototype. Domain data is a fixture; both tools independent.
- Overstated analysis coverage: no exhaustive dataset retrieval or validated interaction search. Negative analysis must explicitly state completeness and evidence.

## 2. What is required, optional or conditional
| Responsibility | Classification |
|---|---|
| Purpose, trigger, result, stable tool/instance identity and independence | Required for every tool specification |
| Existing panel housing, title/close, placement, movement, accessibility, lifecycle | Required when housed; inherited, not reimplemented |
| Explicit inputs/outputs, source ownership, state ownership, failure/empty behavior | Required; write N/A with reason when absent |
| Independent usable mount and disposal/cleanup appropriate to resources | Required behavioral contract; no new universal method signature |
| Existing capability discovery, owning layer, actual caller/test evidence, gap classification | Required before implementation; proposals can mark pending |
| Source scope, dirty edits, authorization, revision/stale result handling | Required when source-bound or stateful |
| Persistence, import/export, Apply, backup, synchronization | Conditional on actual tool behavior; host owns authoritative storage/write |
| Hardware, AI, network, scheduling, background work | Optional/conditional; explicit admission, consent and resource lifecycle; never implicit |
| Flyouts, group membership, tabs, summaries, chart variants, presets | Optional user/host composition using existing facilities |
| Multi-domain reuse proof, tests and documentation update | Required for reusable implementation under existing process; actual verification separate from plan |

Do not impose a header, toolbar, footer, model shape or all optional features on every tool. Do not make an atom out of a panel by default. A tool may be a composed capability, an independent component, or domain-owned content; the panel houses it.

## 3. Standard tool document (copy these headings)
1. Purpose and trigger — owner intent, independence, expected result, explicit exclusions.
2. Required behavior — testable requirements and invariants.
3. Optional / conditional — features not universal or not yet decided; mark N/A explicitly.
4. Inputs, outputs and ownership — identities, scope, data/state, operations, persistence, owning layers and host.
5. Reuse evidence and gaps to investigate — canonical IDs, source paths, callers/tests, compose/extend/new rationale; pending items explicit.
6. Failure, lifecycle and access — empty/error/unknown, permissions, stale results, dirty state, cleanup, normal panel behavior and accessibility.
7. Acceptance and delivery — staged slices, independent mount, native browser scenarios, relevant pure tests, evidence and status; two unrelated domains for reuse.
8. Open decisions — owner decisions vs proposed defaults, implementation blockers; no silent assumptions.

Add implementation/API details and dated verification receipts when actual code exists. Link owning contracts rather than duplicate them. Existing documents remain valid; normalize on relevant future edits, not bulk rewriting or moving them. Flowchart and Dataset Explorer are first examples, not a new taxonomy.

## 4. Panel/tool add procedure
PT-01 Capture user need in standard document; distinguish decisions, exploration, and exclusions.
PT-02 Identify owning contracts via SYSTEMS; run existing discovery CLI, inspect exact canonical IDs, actual working source, callers and tests. Reuse audit must cover shell, tool, context and operations relevant to request.
PT-03 Classify compose/extend/new; request owner decisions for material unresolved semantics; obtain existing independent gap review where required. Keep source and registry IDs stable.
PT-04 Implement smallest independently usable tool in owning layer; mount in existing panel/host when required. Use ordinary panel controls; bind explicit context, no mandatory grouping/config. Register only genuine reusable additions through existing additive mechanism.
PT-05 Verify pure behavior and native pointer/keyboard/mobile/lifecycle as applicable; test isolated instances, shared/independent contexts, no writes on mount, and second domain for reusable capabilities. Record failures and unavailable checks.
PT-06 Update owning contract, examples, SYSTEMS/STATUS as applicable and SPINE receipt; independent review before integration. No new admission or enforcement mechanism.

This procedure specializes the existing development process; it does not override AGENTS or use-case review. Existing docs and tests are evidence, not automatic proof of current execution. No code changes or tests are authorized by this documentation alone.
