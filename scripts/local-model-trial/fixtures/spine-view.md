# Space brief: Spine View

A development dashboard Space for navigating and managing spine work items visually.

## Source
Panel-Base development spine (`docs/SPINE.md`) — the project's single development entry point containing work IDs, states, owning contracts, next gates, branch ledger and term routing.

## Wants
1. Work item list — browse all spine work items with their ID, name, state and next gate
2. Work item detail — select an item to see its full record: owning contracts, evidence, branch, related items
3. State visualization — frost task-progress bars showing each item's state (idea/planned/active/candidate/verified/integrated)
4. Flowchart view — work items as nodes with relationship edges (owning contracts, dependencies, branch associations)
5. Term search — type a term or alias, resolve it to its owning work item (like spine:find but visual)
6. History timeline — when items changed state, with revision references

## Excluded
- Editing work items (read-only dashboard; edits go through spine:check workflow)
- External service connections
- AI-powered analysis or summarization
