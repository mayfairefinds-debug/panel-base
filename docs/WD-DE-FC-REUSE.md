# WD / DE / FC shared reuse findings

Owner direction 2026-11-30. Inherits PANELBASE, AGENTS and PANEL-TOOL-DEVELOPMENT. Current work is tracked only in SPINE. Candidate changes are not accepted or independently approved.

| Requirement | Existing source inspected | Decision |
|---|---|---|
| Scope and revision | dist/core/data.js, dist/game-source.js, dist/game-workspace.js | Compose DataChannel and explicit injected source; no global selection |
| Dataset typing and representation | dist/core/descriptor.js, dist/display/renderer.js, dist/charts/render.js | Compose descriptor, dataState, autoValue and chart renderer |
| Search and sort | dist/core/collections.js, dist/display/collections.js | Compose queryRows and table |
| Selection and attributes | dist/game-hierarchy-panel.js, dist/game-bank-panel.js, dist/components/record-details.js | Compose native controls and typed rendering; source writes remain game-owned |
| Graph relationships | dist/components/canvas.js, dist/core/notes.js, dist/extensions.js | Workspace geometry and note persistence are not graph content; proposed separate pure descriptive graph model requires independent gap review |
| Graph presentation | dist/atoms/ui.js, dist/atoms/inputs.js, dist/components/canvas.js | Compose native controls and SVG; graph position is not panel placement |

Catalog candidates inspected: baseline Collections, Display as, Canvas, Inputs; extension-collection-query, extension-collection-search, extension-related-records, extension-item-collection. Exact baseline IDs and complete caller/test audit still required with discovery CLI. No new registry entry or enforcement edits.

Candidate source: dist/components/dataset-explorer.js, dist/core/descriptive-graph.js, dist/components/flowchart.js. Pure test fixture: tests/dataset-flowchart.test.mjs. No independent gap approval or native verification has occurred. DE source adapter shape is a provisional supplied snapshot composition, not a universal contract. FC host callback is provisional and must be reconciled with existing persistence and revision handling. No execution.

Remaining DE-01: native instance tests, source error/partial cases, selection and filtering coordination, existing host integration. Remaining FC-01: native pointer/keyboard and persistence reopen tests, authoritative revision-safe save, housing integration. FC-02 reference UI and WD source adapters follow. Independent review must approve new reusable gap before integration. No production or accepted branch changes.


## Reconciliation findings

The isolated integration keeps the newer WD/CTX adapter and portable DE/FC source. Separate graph localStorage was removed: game graphs now use the existing project save/backup and content/context fences. Native table/query state coordinates search/sort/inspection; native chart resolver handles compatible representations. The existing `createRecordComparison` renders two captured scenario observations; growth sample authoring composes native fields, descriptor and renderChart. No copied application implementation, dependency, registry ID, context service or persistence service.

Actual IDs inspected: `extension-item-collection`, `extension-collection-query`, `workspace-panels-5` and the canvas family, plus accepted record-comparison core/component and descriptor/display owners. Existing CanvasWorkspace assumes BasePanel DOM geometry, placement and arrangement repositories; it cannot safely become graph content storage. Notes links own note IDs/revisions, not arbitrary graph documents. A bounded pure descriptive model is the independent gap-review question; native SVG/controls are composed rather than introducing a graph engine. Formal revision-bound evidence and reviewer findings accompany the candidate packet; no implementation agent approval is implied.
