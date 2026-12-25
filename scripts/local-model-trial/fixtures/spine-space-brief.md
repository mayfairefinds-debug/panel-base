## Space brief: Spine

Name: Spine
Description: A workspace for navigating Panel-Base development work items — see each track's steps, progress and next gate.
Wants:
- See all work items from the spine at a glance, grouped by lane (priority, foundation, tools, apps, merchant, other)
- Color-code items by state (integrated, candidate, active, planned, idea)
- Click a work item and see its steps as a flowchart with nodes for each step/sub-step
- Each flowchart node shows its state (pending, active, done)
- See progress for the selected item with expanding sub-step breakdown
- See the selected item's next gate, owning contract, evidence and branch/revision
- Dependencies between work items are visible (e.g. APK depends on CREG and WAPI)
- Project-wide progress rollup when nothing is selected

Exclusions:
- No editing the spine from this Space (read-only dashboard)
- No new database — reads from SPINE.md and STATUS.md
- No execution or build triggers
- Not a ticket system or kanban board

Host: Panel Base workspace (browser)
Source: SPINE.md work index table, STATUS.md evidence, owning contract references
