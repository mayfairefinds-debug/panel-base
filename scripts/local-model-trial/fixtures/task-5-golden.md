## Existing tool discovery

Discovery commands used:
```
node scripts/registry-query.mjs tools --search "dataset" --limit 5
node scripts/registry-query.mjs tools --search "flowchart" --limit 5
node scripts/registry-query.mjs tools --search "note" --limit 5
node scripts/capabilities.mjs search "collection" --limit 5
node scripts/capabilities.mjs search "graph" --limit 5
```

| Requirement | Existing tool ID | Compatible source/operations | Evidence | Classification |
|---|---|---|---|---|
| Dataset explorer (W1-W3) | `game-dataset-panel` | Dataset Explorer tool in Game Developer space; reuses descriptor/queryRows/table/chart with scoped sources | Registry entry exists; contract in DATASET-EXPLORER-TOOL.md; tested in dataset-flowchart suite | **Compose unchanged** — add panel ID to Research space |
| Flowchart editor (W4-W5) | `game-flowchart-panel` | Flowchart tool in Game Developer space; descriptive-graph with native editor | Registry entry exists; contract in FLOWCHART-TOOL.md; tested in dataset-flowchart suite | **Compose unchanged** — add panel ID to Research space |
| Connected notebook (W6-W7) | `game-notebook-panel` | Notebook tool in Game Developer space; note-widget with structure/links/sheets | Registry entry exists; contract in NOTE-WIDGET.md, PROGRAM-NOTES.md | **Compose unchanged** — add panel ID to Research space |
| Item preview (W3) | `game-inspector-panel` | Inspector tool in Game Developer space; shows details of selected item | Registry entry exists; uses existing information/summary atoms | **Compose unchanged** — add panel ID to Research space |
| Note-to-data linking (W5, W7) | Existing DataChannel + scoped context | FEATURE-CONTRACT.md describes scoped binding; game tools already use it | Integrated at c238a99; tested in feature-workspace suite | **Compose unchanged** — existing context binding serves this |

## Summary
All four required tools already exist as registered panels in the Game Developer space. The Research space can compose them unchanged — no new tool, atom or core code is needed. The linking between tools uses the existing DataChannel/scoped context system. The only work is registering a new Space entry with the appropriate tool membership and default layout.
