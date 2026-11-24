# Development Pulse — live project progress and execution

Owner direction confirmed 2026-11-23. Planned, not implemented. Read [composition direction](COMPOSABLE-WORKSPACE-DIRECTION.md), [feature contract](FEATURE-CONTRACT.md) and [architecture](ARCHITECTURE.md).

## Purpose

Make plans visible, actionable and finishable inside PanelBase. The human can inspect and update work directly or ask the Planner; Agent Guild workers eventually claim, implement and verify tickets. This is a general project capability, with PanelBase itself as the first project, not a separate application or a mandatory grouping of the user's workspace.

## Independent capabilities and views

- Project/plan records: objective, scope, revision, acceptance criteria and linked systems.
- System registry: stable IDs, descriptions, code/contract/doc links, dependencies, evidence and current status.
- Tickets: one objective, dependencies, claim/ownership, implementation references, review and verification evidence; preserve the Guild contract rather than inventing a parallel scheduler.
- Progress query: calculate verified completion, outstanding/unknown work, blockers and change history from authoritative records.
- Reusable presentation: progress bars, radial/donut chart, dependency graph, milestone timeline, activity feed, optional animated orbit/3D-style view. All consume the same data, not separate stores.
- Direct actions: inspect, open linked evidence, create/edit plan or ticket, update criteria and review progress subject to authorization.
- Later: project the same permitted operations through MCP for Planner/Guild. No AI dependency for direct use.

Expose these through the existing Library/Capability Explorer and feature hosting contracts. The user chooses which views/functions go in which panels, their names, positions and grouping. An optional example arrangement is fine; do not impose it.

## Truthful progress

Track implementation state separately from verification state. Existing does not automatically mean fully tested or complete. Unknown is unknown, not 20%; partial does not automatically mean 50%. Do not publish a fabricated overall percentage.

Each system/plan defines explicit, reviewable acceptance criteria. Progress = sum of weights of accepted criteria / sum of weights of all defined criteria; default equal weights, disclose weighting and denominator. Show unknown/unassessed coverage separately, and mark incomplete criteria inventories provisional. No denominator means no percentage. Display implementation and verification coverage separately when useful. Completed plans retain their evidence and revision history; new scope changes the denominator visibly rather than quietly rewriting history. Manual assessments must be labeled, attributable and revisable. A worker's claim of completion is not independent verification.

## Initial system inventory (assessment, not percentage)

| System | Initial assessment |
|---|---|
| Atom library | Existing |
| Panel and flyout system | Existing |
| Atom registry | Existing |
| Capability registry | Partial |
| Capability Explorer | Partial |
| Feature contract and host | Partial |
| Navigable system documentation | Partial |
| Code and dependency discovery | Not verified |
| Development tools inside PanelBase | Not verified |
| MCP server | Not implemented in reviewed PanelBase branch |
| Planner | Not verified |
| Agent Guild | Not verified |
| Ticket management | Not verified |
| Worker collaboration | Not verified |
| Independent verification | Not verified |
| XP and experience system | Not verified |
| Complete development cycle | Not implemented end-to-end in reviewed branch |

Audit Guild separately before changing its assessments. Record source repository, branch/commit, date and evidence. Dependencies are explicit reviewed relationships; do not invent them from names.

## Interaction and visuals

A useful overview includes overall assessed progress, verified progress, unknown coverage, active work, blockers, recent changes and milestones. Selecting a bar/node opens the corresponding record and linked documentation, implementation or ticket. Dependency graph distinguishes verified, incomplete, blocked and unknown using both labels and visual marks. An animated hub/orbit or 3D-style representation may express real work activity, not pretend tasks are running. Reuse existing chart/effects atoms where suitable; honor reduced-motion, keyboard access and a readable list fallback. No decoration should hide actionable information.

## Delivery sequence

1. Inspect existing project/Guild contracts, data channels, charts, graph components and feature host; choose the smallest compatible persistent record model. Audit both repositories and seed the inventory without invented progress.
2. Build one working vertical slice: edit a plan and criteria, persist/reload, attach a ticket/evidence, compute progress, render live bars/radial summary, click through to the relevant record. Expose it in Library/Capability Explorer; let the user place it.
3. Add reviewed dependencies and blockers, history and additional independent visual renderers. Support plan revisions, completed-plan archive and clear next actionable work.
4. Connect real Git evidence/test results and Guild lifecycle events through existing authorized adapters. Human review remains authoritative; avoid parallel ticket stores or fake integrations.
5. Verify the first full development cycle using this capability to track PanelBase's own work; add MCP projection when the trusted transport is available.

Acceptance: persisted records survive reload; edits update every mounted view from the same source; unknown is distinct from zero; progress changes only with documented criteria/evidence or explicit labeled manual assessment; dependency cycles and missing references are surfaced; user composition remains intact; links resolve; unauthorized writes fail; reduced-motion and keyboard interaction work. Run relevant tests, syntax checks and real browser acceptance. Record actual verification and blockers.

Do not mark this document as implementation or create another mandatory workspace. Use this capability to keep the existing development plan on track.
