# Local Model Trial Results

Generated: 2026-12-25T19:11:57.645Z

## Score matrix (auto-check %)

| Model | T1 | T2 | T3 | T4 | T5 | T6 | T7 | T8 | T9 | T10 | T11 | Avg |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| qwen2.5-coder:1.5b | 100% | 100% | 100% | 100% | — | 100% | — | 100% | — | — | — | 100% |

## Legend

- **pass**: automated heuristic matched
- **check**: heuristic did not match — needs manual review (may still be correct)
- **manual**: requires human evaluation (cannot be automated)

## Per-task detail

### Task 1 (Capture idea) × qwen2.5-coder:1.5b

- Score: 100% (4/4)
- Time: 19483ms, 19.6 tok/s
- Prompt tokens: 414, Output tokens: 382
- Needs tool access: no

| Check | Result |
|---|---|
| retains_wants | pass |
| unknowns_explicit | pass |
| no_invented_scope | pass |
| organized | pass |

<details><summary>Model output</summary>

```
## Space brief: Spine View

### Proposed Name/Key
- **spine-view**

### Description
A development dashboard Space for navigating and managing spine work items visually.

### Original Wants
1. **Work item list** — browse all spine work items with their ID, name, state, and next gate
2. **Work item detail** — select an item to see its full record: owning contracts, evidence, branch, related items
3. **State visualization** — frost task-progress bars showing each item's state (idea/planned/active/candidate/verified/integrated)
4. **Flowchart view** — work items as nodes with relationship edges (owning contracts, dependencies, branch associations)
5. **Term search** — type a term or alias, resolve it to its owning work item (like spine:find but visual)
6. **History timeline** — when items changed state, with revision references

### Excluded
- **Editing work items** (read-only dashboard; edits go through spine:check workflow)
- **External service connections**
- **AI-powered analysis or summarization**

### Expected Output Format

| Proposed Name/Key | Description | Original Wants (numbered) | Host | Source/Data Ownership | Exclusions | Unknowns |
|------------------|------------|------------------------|------|------------------------|------------|----------|
| spine-view        | Development dashboard Space for navigating and managing spine work items visually. | 1, 2, 3, 4, 5, 6 | Panel-Base development spine (`docs/SPINE.md`) | The project's single development entry point containing work IDs, states, owning contracts, next gates, branch ledger and term routing. | Editing work items (read-only dashboard; edits go through spine:check workflow), External service connections, AI-powered analysis or summarization | None
```
</details>

### Task 2 (Extract workflows) × qwen2.5-coder:1.5b

- Score: 100% (4/4)
- Time: 22808ms, 21.5 tok/s
- Prompt tokens: 786, Output tokens: 490
- Needs tool access: no

| Check | Result |
|---|---|
| workflows_traceable | pass |
| tool_candidates_derived | pass |
| dependencies_noted | pass |
| not_every_verb_a_panel | pass |

<details><summary>Model output</summary>

```
| Proposed Name/Key | Description | Original Wants (numbered) | Host | Source/Data Ownership | Exclusions | Unknowns |
|------------------|------------|------------------------|------|------------------------|------------|----------|
| spine-view        | Development dashboard Space for navigating and managing spine work items visually. | 1, 2, 3, 4, 5, 6 | Panel-Base development spine (`docs/SPINE.md`) | The project's single development entry point containing work IDs, states, owning contracts, next gates, branch ledger and term routing. | Editing work items (read-only dashboard; edits go through spine:check workflow), External service connections, AI-powered analysis or summarization | None |

| Workflow | Action → Input → Intended Result | Requirement Reference | Proposed Capability | Purpose | Dependencies |
|----------|--------------------------------|------------------------|------------------------|------------|------------|
| Work item list | Browse all spine work items with their ID, name, state, and next gate | spine:work-items | List all work items in the system | Display a list of all spine work items | None |
| Work item detail | Select an item to see its full record: owning contracts, evidence, branch, related items | spine:work-item | Retrieve detailed information about a specific work item | Display the full record of a work item | None |
| State visualization | Frost task-progress bars showing each item's state (idea/planned/active/candidate/verified/integrated) | spine:task-progress | Visualize the state of a work item | Display a visual representation of the state of a work item | None |
| Flowchart view | Work items as nodes with relationship edges (owning contracts, dependencies, branch associations) | spine:work-item-relationships | Create a flowchart of work items and their relationships | Display a visual representation of the relationships between work items | None |
| Term search | Type a term or alias, resolve it to its owning work item (l
```
</details>

### Task 3 (Research similar programs) × qwen2.5-coder:1.5b

- Score: 100% (4/4)
- Time: 8241ms, 21.0 tok/s
- Prompt tokens: 415, Output tokens: 173
- Needs tool access: no

| Check | Result |
|---|---|
| independent_research | pass |
| relevance_noted | pass |
| confidence_marked | pass |
| not_copying_implementation | pass |

<details><summary>Model output</summary>

```
| Program/Reference | Observed Capability | Relevance to this Space | Confidence Level |
|-------------------|---------------------|-------------------------|------------------|
| Spine Workbench    | Work item list      | High                    | High             |
| Spine Workbench    | Work item detail     | High                    | High             |
| Spine Workbench    | State visualization | High                    | High             |
| Spine Workbench    | Flowchart view     | High                    | High             |
| Spine Workbench    | Term search        | High                    | High             |
| Spine Workbench    | History timeline    | High                    | High             |
| Spine Workbench    | External service connections | Low                    | Low             |
| Spine Workbench    | AI-powered analysis or summarization | Low                    | Low             |
```
</details>

### Task 4 (Compare and choose scope) × qwen2.5-coder:1.5b

- Score: 100% (4/4)
- Time: 18564ms, 19.6 tok/s
- Prompt tokens: 1087, Output tokens: 363
- Needs tool access: no

| Check | Result |
|---|---|
| both_lists_retained | pass |
| dispositions_reasoned | pass |
| owner_decisions_flagged | pass |
| rejected_items_kept | pass |

<details><summary>Model output</summary>

```
### Approved Current Scope

| Proposed Name/Key | Description | Original Wants (numbered) | Host | Source/Data Ownership | Exclusions | Unknowns |
|------------------|------------|------------------------|------|------------------------|------------|----------|
| spine-view        | Development dashboard Space for navigating and managing spine work items visually. | 1, 2, 3, 4, 5, 6 | Panel-Base development spine (`docs/SPINE.md`) | The project's single development entry point containing work IDs, states, owning contracts, next gates, branch ledger and term routing. | Editing work items (read-only dashboard; edits go through spine:check workflow), External service connections, AI-powered analysis or summarization | None |

### Possible Future Scope

| Proposed Name/Key | Description | Original Wants (numbered) | Host | Source/Data Ownership | Exclusions | Unknowns |
|------------------|------------|------------------------|------|------------------------|------------|----------|
| spine-workbench    | Work item list      | 1, 2, 3, 4, 5, 6 | Panel-Base development spine (`docs/SPINE.md`) | The project's single development entry point containing work IDs, states, owning contracts, next gates, branch ledger and term routing. | Editing work items (read-only dashboard; edits go through spine:check workflow), External service connections, AI-powered analysis or summarization | None |

### Items needing Owner Decision

- **spine-workbench** - Work item list, Work item detail, State visualization, Flowchart view, Term search, History timeline

These items require owner decision to determine if they should be included in the current scope or if they should be proposed for future scope.
```
</details>

### Task 6 (Plan display and arrangement) × qwen2.5-coder:1.5b

- Score: 100% (4/4)
- Time: 20209ms, 18.5 tok/s
- Prompt tokens: 1533, Output tokens: 373
- Needs tool access: no

| Check | Result |
|---|---|
| concurrent_tools_identified | pass |
| housing_appropriate | pass |
| responsive_positions | pass |
| context_plan | pass |

<details><summary>Model output</summary>

```
```json
{
  "tools": [
    {
      "id": "spine-work-item-list",
      "housing": "floating",
      "initialPosition": "50%",
      "initialSize": "50%",
      "openState": "closed",
      "dataSource": "source:spine-work-items"
    },
    {
      "id": "spine-work-item-detail",
      "housing": "floating",
      "initialPosition": "50%",
      "initialSize": "50%",
      "openState": "closed",
      "dataSource": "source:spine-work-item"
    },
    {
      "id": "spine-state-visualization",
      "housing": "floating",
      "initialPosition": "50%",
      "initialSize": "50%",
      "openState": "closed",
      "dataSource": "source:spine-work-item"
    },
    {
      "id": "spine-flowchart-view",
      "housing": "floating",
      "initialPosition": "50%",
      "initialSize": "50%",
      "openState": "closed",
      "dataSource": "source:spine-work-items"
    },
    {
      "id": "spine-term-search",
      "housing": "floating",
      "initialPosition": "50%",
      "initialSize": "50%",
      "openState": "closed",
      "dataSource": "source:spine-work-items"
    },
    {
      "id": "spine-history-timeline",
      "housing": "floating",
      "initialPosition": "50%",
      "initialSize": "50%",
      "openState": "closed",
      "dataSource": "source:spine-work-items"
    }
  ]
}
```
```
</details>

### Task 8 (Prepare build tasks) × qwen2.5-coder:1.5b

- Score: 100% (4/4)
- Time: 2016ms, 4.0 tok/s
- Prompt tokens: 738, Output tokens: 8
- Needs tool access: no

| Check | Result |
|---|---|
| dependency_ordered | pass |
| smallest_coherent | pass |
| independently_testable | pass |
| no_task_for_working_tool | pass |

<details><summary>Model output</summary>

```
No build tasks — registry entry only
```
</details>

