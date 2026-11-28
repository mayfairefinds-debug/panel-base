# Development Pulse — live project progress and execution

Proposed use case under [PANELBASE.md](../PANELBASE.md) and [USE-CASE-DEVELOPMENT.md](USE-CASE-DEVELOPMENT.md). The dated inventory below is historical assessment; SPINE owns current task selection.

Owner direction confirmed 2026-11-23. Planned, not implemented. Read [composition direction](COMPOSABLE-WORKSPACE-DIRECTION.md), [feature contract](FEATURE-CONTRACT.md) and [architecture](ARCHITECTURE.md).

## Purpose

Make plans visible, actionable and finishable inside PanelBase. The human can inspect and update work directly or speak to Guild's Talker, which relays to Planner; Agent Guild workers eventually claim, implement and verify tickets. This is a general project capability, with PanelBase itself as the first project for self-development, not a separate application or a mandatory grouping of the user's workspace.

## Independent capabilities and views

- Project/plan records: objective, scope, revision, acceptance criteria and linked systems.
- System registry: stable IDs, descriptions, code/contract/doc links, dependencies, evidence and current status.
- Agent Guild integration: link to Guild-owned tickets and verification evidence. Talker, Planner, Resolver, Workshop, tickets, workers, collaboration, verification and AI experience/XP/levels are internal Agent Guild systems. PanelBase may render or invoke their authorized interfaces, but never owns or duplicates their state or rules.
- Progress query: calculate verified completion, outstanding/unknown work, blockers and change history from authoritative records.
- Reusable presentation: progress bars, radial/donut chart, dependency graph, milestone timeline, activity feed, optional animated orbit/3D-style view. All consume the same data, not separate stores.
- Direct actions: inspect, open linked evidence, create/edit plan or request authorized Guild ticket operations, update criteria and review progress subject to authorization.
- Later: project the same permitted operations through MCP for Planner/Guild. No AI dependency for direct use.

Expose these through the existing Library/Capability Explorer and feature hosting contracts. The user chooses which views/functions go in which panels, their names, positions and grouping. An optional example arrangement is fine; do not impose it.

## Truthful progress

Track implementation state separately from verification state. Existing does not automatically mean fully tested or complete. Unknown is unknown, not 20%; partial does not automatically mean 50%. Do not publish a fabricated overall percentage.

Each system/plan defines explicit, reviewable acceptance criteria. Progress = sum of weights of accepted criteria / sum of weights of all defined criteria; default equal weights, disclose weighting and denominator. Show unknown/unassessed coverage separately, and mark incomplete criteria inventories provisional. No denominator means no percentage. Display implementation and verification coverage separately when useful. Completed plans retain their evidence and revision history; new scope changes the denominator visibly rather than quietly rewriting history. Manual assessments must be labeled, attributable and revisable. A worker's claim of completion is not independent verification.

## Initial system inventory (assessment, not percentage)

### PanelBase
- Atom library, panel/flyout system, atom registry: existing.
- Capability registry, Capability Explorer, feature contract/host, navigable documentation: partial.
- Code/dependency discovery and development tools: not verified.
- PanelBase MCP server: not implemented in reviewed branch.
- Development Pulse: planned.

### Agent Guild — separate project
Use the [canonical Guild architecture](https://github.com/mayfairefinds-debug/agent-guild/blob/main/docs/ARCHITECTURE.md): Talker is the conversational interface; Planner proposes; Resolver is a non-AI enforcement service; workers voluntarily claim/pass; Workshop holds evidence and reflections. Audit implementation and task branches before assigning status. Planner, ticket management, workers, collaboration, independent verification, AI XP, levels and experience belong inside Guild. These are not PanelBase features or equal-level cross-project milestones. AI progression is an independent Guild subsystem, not a project completion metric.

### Cross-project integration
Authorized shared operation access and a complete human-directed development cycle remain to be verified. Preserve project ownership and boundaries in every progress view. The initial dashboard may show each project separately, with expandable internal systems and cross-project dependencies only when evidenced. Record source repository, branch/commit, date and evidence.

## Interaction and visuals

A useful overview includes overall assessed progress, verified progress, unknown coverage, active work, blockers, recent changes and milestones. Selecting a bar/node opens the corresponding record and linked documentation, implementation or ticket. Dependency graph distinguishes verified, incomplete, blocked and unknown using both labels and visual marks. An animated hub/orbit or 3D-style representation may express real work activity, not pretend tasks are running. Reuse existing chart/effects atoms where suitable; honor reduced-motion, keyboard access and a readable list fallback. No decoration should hide actionable information.

## Why this exists

The goal is to develop PanelBase from inside PanelBase with small documented parts accessible to humans and Guild workers. Registry, documentation, contracts and MCP support this goal. Development Pulse keeps plans and evidence on track; it is not the Guild itself or its AI progression system.

## Delivery sequence

1. Inspect existing project/Guild contracts, data channels, charts, graph components and feature host; choose the smallest compatible persistent record model. Audit both repositories and seed the inventory without invented progress.
2. Build one working vertical slice: edit a plan and criteria, persist/reload, attach a reference to existing ticket/evidence, compute progress, render live bars/radial summary, click through to the relevant record. Expose it in Library/Capability Explorer; let the user place it.
3. Add reviewed dependencies and blockers, history and additional independent visual renderers. Support plan revisions, completed-plan archive and clear next actionable work.
4. Connect real Git evidence/test results and Guild lifecycle events through existing authorized adapters. Human review remains authoritative; avoid parallel ticket stores or fake integrations.
5. Verify the first full development cycle using this capability to track PanelBase's own work; add MCP projection when the trusted transport is available.

Acceptance: persisted records survive reload; edits update every mounted view from the same source; unknown is distinct from zero; progress changes only with documented criteria/evidence or explicit labeled manual assessment; dependency cycles and missing references are surfaced; user composition remains intact; links resolve; unauthorized writes fail; reduced-motion and keyboard interaction work. Run relevant tests, syntax checks and real browser acceptance. Record actual verification and blockers.

Do not mark this document as implementation or create another mandatory workspace. Use this capability to keep the existing development plan on track.
