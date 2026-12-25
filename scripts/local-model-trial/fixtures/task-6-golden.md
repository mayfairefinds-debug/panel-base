## Tool membership and arrangement

All four tools are floating panels in the existing workspace system. They reuse the same panel housing as Game Developer.

| Panel ID | Title | Housing | Initial position | Open state | Data source/flow |
|---|---|---|---|---|---|
| `game-dataset-panel` | Dataset Explorer | Floating panel | x: 1%, y: 5%, w: 48%, h: 55% | Open | Reads existing project descriptor tables; selection feeds inspector and can be linked from notes |
| `game-flowchart-panel` | Flowchart | Floating panel | x: 50%, y: 5%, w: 49%, h: 55% | Open | Own descriptive-graph documents; nodes can reference data rows; selection feeds inspector |
| `game-notebook-panel` | Notebook | Floating panel | x: 1%, y: 62%, w: 48%, h: 36% | Open | Note-widget with links to data rows and flowchart nodes via existing identity references |
| `game-inspector-panel` | Inspector | Floating panel | x: 50%, y: 62%, w: 49%, h: 36% | Open | Reads selected item from any tool via existing scoped context; read-only detail view |

### Concurrent tool decisions
- All four tools open simultaneously — the research workflow needs data, flowchart and notes visible together
- Inspector updates on selection from any other tool (existing behavior)
- 2×2 grid layout gives equal space; dataset and flowchart top, notebook and inspector bottom
- Responsive % positions maintain the grid at any screen size

### Context plan
- Existing scoped context (DataChannel) binds selection across tools
- No new context service or binding needed
- Research space uses an independent source binding from Game Developer (each space gets its own context scope)
