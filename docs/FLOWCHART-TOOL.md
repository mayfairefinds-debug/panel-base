# Flowchart panel-tool

Inherits [PANELBASE.md](../PANELBASE.md), [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md) and [PANEL-TOOL-DEVELOPMENT.md](PANEL-TOOL-DEVELOPMENT.md). Status: bounded implementation candidate; independent admission and shared-development acceptance pending.

## 1. Purpose and trigger
Open a Flowchart tool independently to draw and edit a process, relationship or plan; optionally bind steps to available operations and inspect execution. A graph is useful without execution or Dataset Explorer. Users decide the arrangement, labels, connections and whether to group panels.

## 2. Required behavior
- Create, select, name, move, connect, disconnect and remove nodes; inspect and edit their properties. Stable node/edge identities; connections are content, not panel geometry. Provide keyboard-accessible equivalent actions and visible selection/validation.
- Support descriptive graphs with arbitrary user-defined nodes and labels. Explicitly distinguish illustrative edges from executable bindings.
- For executable flows, select supplied inputs (including collections or pools), bind compatible admitted operations, specify output destinations, inspect data and results. Model decisions/branches and explicit run order. Support manual Run and cancel/stop where available; show per-step pending, running, succeeded, failed, skipped and unknown outcomes.
- Save graph content separately from panel layout via host-owned persistence. Preserve drafts and source identity; multiple instances may open separate graphs or intentionally view one source.
- Challenge a graph: report missing inputs, dangling references, incompatible data, unreachable nodes, unused outputs, unhandled decisions, cycles without termination and unsupported operations. Distinguish established errors from possible omissions.
- Pools are user-defined logical collections/references, not automatically new storage or an atom. Example: source, candidate, result, rejected and unknown. User chooses names and contents. A step can consume or produce records; Dataset Explorer can inspect the same explicitly bound collection.

## 3. Optional / conditional
Canvas pan/zoom, visual styles, node templates, nested graphs, reusable subflows, conditional loops with bounded execution, parallel branches, step debugging and scheduling are candidates, not mandatory for initial descriptive use. Executable graphs require explicit compatible input/output contracts and runtime approval. No arbitrary code evaluation, ambient access or auto-execution on mount, graph edit, group or context change. External/paid/writing operations require existing host authorization and explicit appropriate action. Scheduling and durable jobs remain deferred unless existing contracts support them.

## 4. Inputs, outputs and ownership
Graph records: conceptual stable node/edge IDs, labels, node properties, source references, optional operation reference and input/output mappings. Run records: graph revision, scoped source revisions, step outcomes, evidence and output references. These are requirements, not a new universal schema. Layout state stays with existing panel/workspace owners; source and graph storage with host; pure graph validation/calculation in existing owning layer; portable editor content in components. No new registry, layer, workspace or context runtime.

## 5. Reuse evidence and gaps to investigate
- [PROGRAM-NOTES.md](PROGRAM-NOTES.md), [NOTE-WIDGET.md](NOTE-WIDGET.md): existing logical note links, board, native link selectors, revision ownership. Inspect core/notes.js and actual board/overlay callers; don't generalize note-specific storage by copying it.
- [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md): CanvasWorkspace already has pan/zoom, selection, connections, guides and history; inspect components/canvas.js and tests. Panel canvas connections are not presumed to be executable graph edges.
- Existing tree/collection, descriptor, chart flow link/Sankey, conditional-calculation, capability discovery/invocation and user-functions contracts are candidates. Discover exact IDs and inspect sources before deciding compose/extend/new. A general graph editor or execution engine is not yet proven missing.

## 6. Failure, lifecycle and access
Empty graph is valid. Reject invalid references, ambiguous mappings and incompatible operation requests without destructive edits. Allow descriptive cycles; block execution of unbounded or undefined cycles. Cancel/ignore stale run responses after rebind/dispose; do not silently discard dirty edits. Show partial failures and preserve completed results; no implied rollback of external effects. Reuse normal panel close/minimize/dock/flyout/group behavior; hide is not deletion. Execution while hidden is an open policy, not assumed.

## 7. Acceptance and delivery
FC-01: existing housing + editable descriptive graph, save/reopen, keyboard and native pointer interaction; two independent instances. FC-02: explicit pool/source bindings and inspectable data handoff with Dataset Explorer; no reliance on panel DOM or group membership. FC-03: read-only bounded execution of admitted operations with validation, cancellation, failure and provenance; FC-04: negative analysis of graph and optional advanced behavior only after review. Test Pokémon research and unrelated inventory or document workflow with same implementation, desktop and phone; test lifecycle, stale responses, permissions and no writes on mount. No implementation/test claim in this document.

## 8. Open decisions
Graph persistence format, graph/node palette, exact binding UI, loop and concurrency semantics, execution persistence, hidden-run behavior, pool representation and import/export formats require owning-contract audit or owner decisions. Do not block basic descriptive graph on advanced execution decisions.

## Current bounded FC-01 candidate

`core/descriptive-graph.js` validates/copied-edits `{id,nodes,edges}` with stable node/edge IDs, labels, explicit optional scoped references and nonnegative positions. Descriptive cycles are valid; dangling/duplicate references reject. Bounds: 1,000 nodes, 4,000 edges, 200-character IDs/labels/reference IDs, coordinates at most 100,000 editor units. No operation execution or inferred relationship semantics.

`components/flowchart.js:createFlowchart(graph,{save,revision,makeId})` provides native node selection/name/position/connect/disconnect/remove controls plus pointer movement. Host callback receives copied graph and `{expectedRevision,signal}`. Only a receipt `{graphId,revision}` for the captured graph acknowledges a save; false/undefined/rejection retains dirty content. One save at a time; edits during a held save remain dirty after acknowledgment; disposal aborts the host lifetime and fences late UI work. Closing/hiding normal panels does not dispose content.

Game composition saves graph documents through existing source.edit and project repository, so project revision/context and storage fences apply. Graph content participates in complete project JSON backup/import/reload. Project switching retains the graph's old binding and dirty draft; explicit export preserves its JSON, and explicit Discard graph draft and reopen chooses a new document. This is host-owned behavior, not a second storage/context service. Native two-width scenarios cover pointer/keyboard authoring, rejected/pending saves, reopen, stale binding, export and backup/import. STATUS owns actual outcomes. Independent pure-model gap/host admission remains pending; no baseline enforcement changes.
