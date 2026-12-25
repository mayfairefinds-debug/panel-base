# Spine View — Space planning output

Space brief: [spine-view.md](spine-view.md). Workflow per [CONFIGURATION-DEVELOPMENT.md](../../../docs/CONFIGURATION-DEVELOPMENT.md). Branch: `main` at `36010da` (d54e7d7 content). Related spine rows: SPINE-VIEW (this work), BRAIN (future engine).

## Task 1 — Capture idea

**Name:** Spine View  
**Key:** `spine-view`  
**Description:** Read-only development dashboard for navigating and managing spine work items visually.  
**Source:** SPINE.md (work index, term routing, branch ledger) parsed at load time — static file read, not a database.  
**Host:** Panel-Base workspace (browser).  
**Exclusions:** No editing work items (read-only; edits go through spine:check workflow). No external service connections. No AI-powered analysis.

**Original wants (from brief):**
1. Work item list — browse all spine work items with ID, name, state, next gate
2. Work item detail — select an item for full record: owning contracts, evidence, branch, related items
3. State visualization — frost task-progress bars showing state progression
4. Flowchart view — work items as nodes with relationship edges
5. Term search — type a term/alias, resolve to owning work item (visual spine:find)
6. History timeline — when items changed state, with revision references

**Unknowns:** Spine data is currently Markdown tables, not structured data. The source parser for the browser needs to exist. BRAIN's future work may change the data source from Markdown to SQLite — this Space should work with both but starts with Markdown.

## Task 2 — Extract workflows

| Want | Action → Input/Source → Result | Tool candidate |
|---|---|---|
| W1: Work item list | Browse → parsed SPINE.md work index → table of ID, name, state, gate | Searchable/sortable table panel |
| W2: Work item detail | Select item from list → work row + term rows + branch rows → detail view with links | Detail/inspector panel |
| W3: State visualization | Render → work item states → frost bars per item, color-coded by state | Progress display (uses existing frost atom) |
| W4: Flowchart view | Render → work items + owning contracts + branch associations → node graph | Flowchart panel |
| W5: Term search | Type term → term routing + work index → matched work item(s) | Search input + result display |
| W6: History timeline | Render → STATUS.md date-stamped entries or git log → timeline | Timeline display |

**Dependencies:** All wants depend on a spine data parser (Markdown → structured objects). W2 depends on W1 (selection). W3/W4/W6 consume the same parsed data independently.

**Tool candidates derived from workflows:**
1. **Spine List** — table of work items with search/sort/filter, state badges, item selection
2. **Spine Detail** — selected item's full record, owning contracts as links, related items, branch info
3. **Spine Flowchart** — work items as graph nodes, edges for contract ownership and dependencies
4. **Spine Term Search** — search box that resolves terms/aliases to work items (like spine:find)

W3 (frost bars) and W5 (term search) are display features within tools, not separate panels. W6 (history timeline) is a view mode within the detail or list panel, not a standalone tool.

## Task 3 — Research (skipped with reason)

This is an internal development dashboard with no external program equivalent. The reference is the existing `spine:find` / `spine:check` CLI and the spine document itself. No external research adds value here — the domain is entirely project-specific.

## Task 4 — Compare and choose scope

### Current scope (approved for implementation)

| Candidate | Origin | Disposition | Reason |
|---|---|---|---|
| Spine List panel (W1+W3+W5) | User wants 1,3,5 | **Current** | Core browsing; table with frost state bars and search |
| Spine Detail panel (W2) | User want 2 | **Current** | Selected item inspector; links to contracts |
| Spine Flowchart panel (W4) | User want 4 | **Current** | Relationship graph reusing existing flowchart component |
| Spine data parser | Workflow dependency | **Current** | Required; Markdown → structured objects in browser |
| Project dictionary | STATUS.md semantic gap fix | **Current** | JSON term→capability mapping for cold trial programs |

### Future scope (no build authorization)

| Candidate | Origin | Disposition | Reason |
|---|---|---|---|
| History timeline (W6) | User want 6 | **Future** | Requires STATUS.md parsing or git integration; defer until BRAIN provides structured history |
| Live spine editing | Excluded by brief | **Rejected** | Read-only dashboard only |
| BRAIN-sourced data | BRAIN work row | **Future** | When BRAIN provides SQLite store, this Space becomes its first visual consumer |
| Sprint/velocity metrics | Development Pulse | **Future** | Connects to DEV work row; not in brief |

## Task 5 — Discover existing tools

### Reuse analysis

| Requirement | Existing ID / capability | Reuse classification | Evidence |
|---|---|---|---|
| Sortable searchable table | `display-collections-1` (Table), `extension-collection-query` (search rules), `extension-collection-search` (tagged search atom) | **Compose unchanged** | Table takes a descriptor with fields/rows, supports sort/filter/pagination. Spine work items map directly to rows. |
| Tree display for related items | `display-collections-3` (Tree) | **Compose unchanged** | Native `<details>`/`<summary>` tree. Useful for contract hierarchy in detail view. |
| Frost progress bars | `extension-task-progress` (Frost task progress bar) | **Compose unchanged** | Existing atom at `dist/atoms/task-progress.js`. Maps states to progress: idea=10%, planned=25%, active=50%, candidate=70%, verified=85%, integrated=100%. |
| Flowchart/graph display | `createFlowchart` in `dist/components/flowchart.js`, `validateGraph`/`editGraph` in `dist/core/descriptive-graph.js` | **Compose with read-only binding** | Existing flowchart component is a full editor; Spine View needs it read-only (no save callback, disable editing controls). Pass spine relationship graph as initial data. |
| Dataset explorer | `createDatasetExplorer` in `dist/components/dataset-explorer.js`, `DataChannel` in `dist/core/data.js` | **Compose unchanged** | Feed spine data as datasets through DataChannel. Already supports multiple datasets, search, sort, chart views. |
| Search input | `ui-inputs-2` (search input atom) | **Compose unchanged** | Native search input in `dist/atoms/inputs.js`. |
| Timeline display | `timeline` in `dist/display/collections.js` | **Compose unchanged** | `timeline(items)` renders `<ol>` with `<time>` and labels. Available for future W6. |
| Item collection (table+cards) | `extension-item-collection` | **Compose unchanged** | Full-featured table/card collection with search, sort, hover preview. Alternative to basic table for the list panel. |
| Panel housing | `<base-panel>` | **Compose unchanged** | Standard panel system. Each tool gets its own panel. |
| Information row | `extension-information-row` | **Compose unchanged** | For detail view: label/value rows with structured display. |
| Kanban display | `kanban` in `dist/display/collections.js` | **Future option** | Work items by state lane; not in current scope but available. |

### Source data: spine parser

No existing browser-side spine parser. The CLI `spine-check.mjs` has `findSpineRoutes` and `tableRows` functions but they're Node-only (use `fs`). The parsing logic (split on `## `, extract `|`-delimited rows, `columns` function) is simple and can be reimplemented as a pure function.

**Classification: New candidate gap** — a pure `core/spine-data.js` module that parses SPINE.md markdown text into structured work items, term routes and branch entries. No DOM, no I/O.

### Project dictionary

No existing project dictionary. The semantic gap finding (STATUS.md) shows that capabilities.mjs doesn't know project-specific terms like "spine", "work item", "gate". Two deliverables:

1. **Static dictionary file** (`dist/core/project-dictionary.js` or `scripts/project-dictionary.json`) — term→tool/capability mappings for cold trial programs.
2. **Spine-term-routing-as-dictionary** — parse the term routing table into the same format automatically.

**Classification: New candidate gap** — both are small pure-data modules.

## Task 6 — Plan display and arrangement

### Tool membership (4 panels)

| Tool panel ID | Title | Purpose | Display | Position |
|---|---|---|---|---|
| `spine-list-panel` | Work Items | Browse/search/filter spine work items; frost state bars; select to inspect | Panel, wide | Left, ~40% width |
| `spine-detail-panel` | Item Detail | Selected item's full record, contracts, branch, related items | Panel, medium | Right, ~30% width |
| `spine-flowchart-panel` | Relationships | Work items as graph nodes with contract/dependency edges | Panel, large | Bottom, full width |
| `spine-search-panel` | Term Search | Type term → resolve to work item (visual spine:find) | Flyout, right edge | Right edge flyout |

### Layout sketch (responsive %)

```
┌───────────────────────────────────┐
│ [Work Items        ] [Item Detail]│
│ ┌──────────────────┐ ┌───────────┐│
│ │ Search: [_______] │ │ ID: CFG   ││
│ │ ══════ frost bar  │ │ State: .. ││
│ │ ══════ frost bar  │ │ Gate: ..  ││
│ │ ══════ frost bar  │ │ Owner: .. ││
│ │ ...               │ │ Branch: ..││
│ └──────────────────┘ └───────────┘│
│ [Relationships                   ]│
│ ┌────────────────────────────────┐│
│ │  (CFG)──owns──>(CREG)         ││
│ │   ↓               ↑           ││
│ │  (WAPI)──────────-┘           ││
│ └────────────────────────────────┘│
└───────────────────────────────────┘
```

Default positions (responsive %):
- `spine-list-panel`: x=1%, y=5%, w=55%, h=50%
- `spine-detail-panel`: x=58%, y=5%, w=40%, h=50%
- `spine-flowchart-panel`: x=1%, y=57%, w=97%, h=40%
- `spine-search-panel`: flyout, right edge, on-demand

### Context and data flow

Source: SPINE.md loaded as text at Space mount (fetched or embedded). Parsed once into `{workItems, terms, branches}`. Each panel receives this shared parsed data through a simple event/callback pattern — no DataChannel needed for read-only static data, though the flowchart and dataset views use their existing component APIs (DataChannel for dataset explorer, graph model for flowchart).

Selection: clicking a work item in the list updates the detail panel. This is a simple callback, not a new context system.

## Task 7 — Determine missing pieces

| Missing behavior | IDs considered | Owning layer | Acceptance check |
|---|---|---|---|
| **Spine Markdown parser** (browser-pure) | spine-check.mjs `tableRows`/`findSpineRoutes` (Node-only) | `dist/core/spine-data.js` | Parse SPINE.md text → array of work items (id, name, aliases, state, ownerContract, gate), term routes (terms, contract, source), branch entries (track, branch, revision, state). Unit test: parse current SPINE.md, verify count matches actual rows. |
| **Work item state → frost progress mapping** | `extension-task-progress` (frost bar atom) | Composition in tool source | Map: idea→10%, planned→25%, active→50%, candidate→70%, verified→85%, integrated→100%; mixed/other→50%. |
| **Spine-to-graph projection** | `descriptive-graph.js` model | Composition in tool source | Work items → nodes; owning contract links → edges; "related items" (shared contracts, explicit references in next gate) → edges. Static read-only graph. |
| **Project dictionary** (semantic gap fix) | None exists | `dist/core/project-dictionary.js` or `scripts/project-dictionary.json` | JSON mapping spine terms to tool/capability IDs. Verified: program using dictionary + capabilities.mjs search finds correct tools for SPINE-VIEW wants. |
| **Term search UI composition** | `ui-inputs-2` (search atom) | Composition in tool source | Search input calls the same logic as `findSpineRoutes`, displays matched items in the list panel. |
| **Tool source files** (panel composition) | None for spine-view-* | `dist/tools/spine-view/` | 4 tool source files composing existing atoms/components with spine data. |
| **Registry entries** | None for spine-view-* | `dist/registry/tools/` and `dist/registry/spaces/` | 4 tool entries + 1 space entry. |

No new atoms needed. No new components needed. All display is composed from existing table, tree, flowchart, frost-progress, information-row, search and timeline capabilities.

## Task 8 — Build tasks

Dependency order. Each is independently testable.

### B1: Spine data parser (`dist/core/spine-data.js`)
Port the parsing logic from `scripts/spine-check.mjs` as pure functions (no `fs`, no `process`). Input: SPINE.md text string. Output: `{workItems, terms, branches}` with typed fields. Add `findTermRoute(parsed, query)` replicating `findSpineRoutes` logic.
- **Test:** `tests/spine-data.test.mjs` — parse actual SPINE.md content, verify work item count ≥ current (20+), verify term routing count, verify `findTermRoute` matches known terms.
- **Layer:** core (pure data, no DOM)
- **Depends on:** nothing

### B2: Project dictionary (`scripts/project-dictionary.json` + `dist/core/project-dictionary.js`)
Static JSON: `{"spine": {"meaning": "development index", "tools": ["tree", "flowchart", "task-progress", "dataset-explorer"], "capabilities": ["display-collections-3", "extension-task-progress"]}, "work item": {...}, "gate": {...}, ...}`. JS loader exports a `resolveTerm(term)` function.
- **Test:** Unit test — resolve "spine", "work item", "gate", "branch ledger" all return non-empty tool lists. Verify the Phase 2 runner can consume the dictionary format.
- **Layer:** core/scripts (pure data)
- **Depends on:** nothing (parallel with B1)

### B3: Spine View tool sources (`dist/tools/spine-view/`)
Four files composing existing capabilities:
- `spine-list.js` — creates item-collection table with frost-progress bars per row, search/filter, click-to-select callback
- `spine-detail.js` — information rows for selected item fields, tree of contract references, branch info
- `spine-flowchart.js` — creates read-only flowchart (no save callback) from spine-to-graph projection
- `spine-search.js` — search input + findTermRoute + result display in a flyout section
- **Test:** Browser verification — Space switch shows panels, work items render, selection updates detail, flowchart shows nodes, search resolves terms.
- **Layer:** tools (composition)
- **Depends on:** B1

### B4: Registry entries and Space registration
- 4 tool entries in `dist/registry/tools/spine-*.js`
- 1 space entry in `dist/registry/spaces/spine-view.js`
- Add imports to respective index files
- Add `<base-panel>` elements to `dist/index.html`
- Mount in `dist/app.js` via demandMount pattern (follows NOTES/TQUEUE precedent)
- **Test:** `npm run check`, `npm test`, browser switch cycle (Default → Spine View → Default → Spine View), no console errors, no demo panel leakage.
- **Layer:** registry/workspace
- **Depends on:** B3

### B5: Update SPINE.md, STATUS.md and docs
- Update SPINE-VIEW work row to candidate state with revision
- Add STATUS entry with verification evidence
- Keep BRAIN row connected: note that Spine View is BRAIN's first visual consumer
- Update project dictionary reference in SPINE-VIEW next gate
- **Depends on:** B4

## Relationship: SPINE-VIEW and BRAIN

- **SPINE-VIEW** is a read-only Panel-Base Space using existing tools to display spine data parsed from Markdown.
- **BRAIN** is the future storage/query engine underneath. When BRAIN provides a SQLite store with an MCP/CLI interface, SPINE-VIEW switches its data source from "fetch and parse SPINE.md" to "query BRAIN". The Space's display composition stays the same.
- **Connection:** SPINE-VIEW exercises the exact queries BRAIN will need to support (list work items, resolve terms, get relationships, filter by state). The parsed-Markdown API shape in B1 becomes BRAIN's query contract spec.
- **Boundary:** SPINE-VIEW does not wait for BRAIN. BRAIN does not change SPINE-VIEW's scope. They share the spine data model but have independent implementations and admission gates.
