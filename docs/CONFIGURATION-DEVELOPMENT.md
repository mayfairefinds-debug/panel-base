# Configuration development — how to add or change a workspace space

Inherits [PANELBASE.md](../PANELBASE.md), [COMPOSABLE-WORKSPACE-DIRECTION.md](COMPOSABLE-WORKSPACE-DIRECTION.md) (CFG-01–06), [PANEL-TOOL-DEVELOPMENT.md](PANEL-TOOL-DEVELOPMENT.md), [REGISTRY.md](REGISTRY.md). A space (formerly "configuration") is a set of tools. A tool is a panel. An atom is a component inside a tool.

## Pipeline: atom → tool → space

```
Atom (component)  →  Tool (panel)         →  Space (set of tools)
atoms/inputs.js       <base-panel>            registry/spaces/<id>.js
atoms/layout.js       id, title               tools: [panelId, ...]
atoms/ui.js           own content             sourceId, layout
                      registry/tools/<id>.js
```

**Atoms** are reusable components: buttons, sliders, toggles, layout stacks, text elements. They live in `dist/atoms/` and the extension registry (`dist/extensions.js`). The 194 baseline IDs are in the kit catalog; additions use the extension mechanism.

**Tools** are panels. Each tool is a `<base-panel>` element in `dist/index.html` with its own `id` and `title`. A tool composes atoms and domain logic into a usable interface. The panel system handles housing, movement, docking, minimizing, flyouts and lifecycle. Each tool has a registry entry in `dist/registry/tools/` (one file per tool) with metadata: id, name, purpose, tags and implementation path.

**Spaces** (formerly "configurations") are named collections of tool panel IDs with default layouts. Each space has a registry entry in `dist/registry/spaces/` (one file per space). `dist/app.js` builds its `configurations` Map from the space registry at startup. Switching spaces hides the previous tools and shows the new ones. Demo panels (non-tool workspace content) hide when any space with tools is active.

## From idea to assembled Space — proposed repeatable workflow (2026-12-23)

Owner notes: name, description, ideas/wants → derive a tool list → research comparable programs and make a second tool list → compare and refine both lists → retain current scope and possible future tools → decide display (list, flyout, panel, position, etc.) → determine needed atoms → create needed atoms and tools → register the configuration. The owner marked the scope/future split for Dot assistance and wants individually executable tasks usable by the owner, AI and eventually MCP.

The implementation dependency order above remains valid. **Planning goes in the opposite direction:** start with the user's Space and its workflows, discover existing tools and capabilities, then investigate missing pieces. A Space containing only compatible existing tools may need no new tool or atom code. This is a proposed planning procedure, not a workflow engine, new schema, registry or runtime feature.

**Trigger:** a request for a new or expanded Space. **Expected result:** owner-reviewed scope, reuse and layout plan, bounded list of evidenced development tasks, eventually a tested registered Space (or a custom Space where supported). **Invariants:** preserve existing IDs, sources, permissions, content identity and saved layouts; research is not automatic scope; discovery is not permission to mount or write. **Affected layers:** documentation and composition first; existing catalog/registry, housing, context, host and owning implementation layers only as necessary. Use [USE-CASE-DEVELOPMENT.md](USE-CASE-DEVELOPMENT.md) and [PANEL-TOOL-DEVELOPMENT.md](PANEL-TOOL-DEVELOPMENT.md) for actual gaps.

### Individual tasks

Each task takes the preceding recorded output as input and produces one inspectable result. These are procedure steps, not new Spine IDs or runtime entries.

| Task | How to do it | Output / done when |
|---|---|---|
| 1. Capture idea | Owner provides name, description, rough wants, what they want to accomplish and exclusions. AI organizes without changing intent. Record intended host/source if known. | Original notes retained alongside a short Space brief; unknowns explicit. |
| 2. Extract workflows | Turn each want into action → input/source → intended result, in actual work order. Identify dependencies, review/save and optional steps. Derive functional tool candidates; not every button or verb needs a panel. | User-derived tool list, traceable to wants and workflows. |
| 3. Research similar programs | Examine relevant programs independently; list observed capabilities, references and why they might help. Research functionality, not copying implementation, proprietary UI or assets. Mark uncertain observations; skip with reason when unnecessary. | Separate research-derived tool list, not additions to scope. |
| 4. Compare and choose scope | Normalize synonyms, combine truly equivalent needs, preserve differences; propose keep/add/change/defer/reject with reasons. Dot or another AI can prepare this for the owner. | Both original lists retained; two reconciled lists: approved current scope and possible future scope. Owner decides additions/removals and material decisions; retain rejected items/reasons. |
| 5. Discover existing tools | Search tools and Spaces; inspect entries, owning source, callers/tests, compatible inputs/outputs, host support and behavior. Check other owning contracts when no entry appears. | Reuse row per requirement: compose unchanged, extend existing, new candidate gap, or unresolved; exact IDs and evidence. |
| 6. Plan display and arrangement | Decide concurrent tools, initial visibility and on-demand access. Use existing floating panel/flyout/bar/group housing and list/table/grid/canvas/form content as appropriate. Choose default position/size, explicit source and data flow. | Tool membership, responsive default arrangement and context plan, retaining user rearrangement. |
| 7. Determine missing pieces | For only unsatisfied requirements, identify missing operations, data rules, adapters, atoms or tool composition. Search capability resolver, inspect examples, source, callers and tests. No-match alone is not proof of a gap. | Existing IDs plus bounded gaps, reuse decisions, owning layers and acceptance criteria. |
| 8. Prepare build tasks | Convert each evidenced gap into smallest coherent, independently testable slice. Use standard tool and atom procedures where appropriate; resolve material unknowns and prepare revision-bound reuse review evidence. | Dependency-ordered implementation tasks; no coding task for a working tool. |
| 9. Execute missing work | Implement only authorized slices. Verify reusable rules/atoms before tool composition; verify tools independently before Space integration. Keep host behavior and other callers intact. | Tested candidate changes, additive registration/examples where required; independent review/admission tracked separately. |
| 10. Assemble/register | For personal arrangements use existing custom Space path where supported. For shipped Spaces follow registration below using real existing IDs and current host mounting contracts. Do not duplicate tools to include them in another Space. | Space membership, default arrangement and correct source/host binding. |
| 11. Verify original workflow | Test actual owner actions end to end, switch/reload/reset, native input, isolation, errors, permissions, storage, cleanup and startup as applicable. Record observed evidence and unavailable checks. | Owner can try the Space; owning docs, examples, SYSTEMS/STATUS and existing Spine row updated; next admission/delivery gate explicit. Future list stays available. |

Tasks 1–4 can proceed before any implementation authorization. Early discovery can inform scope. Try/arrange existing compatible tools as soon as practical instead of waiting for every gap. Skip steps 7–9 if no gaps exist. For a later addition repeat the workflow only for the changed scope. Unresolved material behavior blocks dependent work, not independent research.

### Working outputs and handoffs

Keep these outputs in the existing owning Space/use-case document or subordinate working notes, referenced from its Spine row. Do not invent registered IDs for unbuilt tools.

| Output | Minimum fields |
|---|---|
| Space brief | Proposed name/key, description, original wants, workflows, host, source/data ownership, exclusions, unknowns |
| User tool list | Requirement reference, proposed capability, purpose |
| Research tool list | Program/reference, observed capability, relevance, confidence |
| Scope and future lists | Candidate, origin(s), current/future/rejected disposition, reason, owner decision; future items have no build authorization |
| Tool reuse and layout plan | Requirement, existing tool ID or candidate, compatible source/operations/host, evidence, housing/content view, initial position/open state, compose/extend/new/unresolved |
| Gap/task list | Missing behavior, IDs considered, owning layer, dependency, blocker/decision, acceptance check, state/evidence |
| Assembly and acceptance | Actual tool IDs, default arrangement, source/adapter needs, original workflow checks, failures, revision/branch, next gate |

Keep a decision once and refer to it downstream. For example, a searchable list may be satisfied by the existing Dataset Explorer or collection capabilities; if source binding is unsuitable, investigate the binding rather than immediately cloning a panel or making a list atom. Compatibility is evidence, not inferred from a name.

Each individual handoff (human or AI prompt) specifies: exact branch/revision, requirement/work reference, upstream output, one requested action, allowed scope (read-only or authorized changes), relevant canonical IDs/contracts, required result/check and blockers. Return actual output, changed paths if any, evidence, unresolved decisions and next task. These are document fields, not a new persistent schema. If integrated with Agent Guild later, link Guild-owned tickets via [DEVELOPMENT-PULSE.md](DEVELOPMENT-PULSE.md), rather than creating another ticket owner.

### Human, AI and MCP responsibilities

The process works manually before depending on AI or a new MCP transport. AI can organize notes, research, propose scope, query catalogs, prepare tasks and perform authorized development/testing. The owner can perform the same tasks and resolves material decisions and scope. MCP is a transport for permitted tools, not the decision-maker.

| Work | Route available now | Possible MCP route later |
|---|---|---|
| Capture/research/compare | Owner notes and AI with supplied material and permitted research sources; review original/reconciled lists | Read or update authorized planning records through their owning service; not a new planning database |
| Find tools and Spaces | Library, registry CLI and pure query API | Project same registry query functions, read-only |
| Find atoms/rules | Capability Explorer and capability CLI; inspect returned references | Project same catalog resolver, not a second inventory |
| Arrange/compose | Existing workspace UI/custom Space controls and developer-maintained Space entries | Explicitly bound workspace state and admitted host commands; no direct registry or DOM mutation |
| Build gaps | Local development agent/human follows AGENTS, owning contracts, tests and review | An authorized development environment may execute bounded tasks; a runtime MCP does not imply code-write permission |
| Verify/register | Existing tests, native browser, registry entries, docs and owner review | Return real verification and authorized host-owned outcomes when available |

Existing read-only discovery commands (run against the intended revision):

```bash
npm run spine:find -- "configuration"
node scripts/registry-query.mjs spaces
node scripts/registry-query.mjs tools --search "dataset" --limit 5
node scripts/registry-query.mjs tool game-dataset-panel
node scripts/capabilities.mjs search "collection" --limit 5
# Inspect/refs the actual returned capability ID before deciding on a gap.
```

The registry describes shipped entries, not live custom membership, mounted instances or permissions. The capability resolver describes capabilities, not automatic installability. The existing [WAPI candidate](REGISTRY-CONNECTOR-DESIGN-REVIEW.md) has switchSpace/saveLayout/resetLayout and state projection; live host integration and browser parity remain pending. No proven Panel-Base MCP transport or Space/tool/atom authoring command exists in that candidate. Do not expose arbitrary filesystem writes or create commands merely to automate a checklist. For separately approved automation, first project existing read-only queries and prove one planning task; then evaluate only missing authorized host operations via WAPI/PROVIDER with revision checks, typed outcomes and UI parity. No provider calls, account access or publication authorized here.

### Independent fresh-AI acceptance — owner requirement (2026-12-23)

The owner agrees to the trial but requires that a **brand-new AI, with no prior Panel-Base conversation or project-specific training, successfully execute the workflow**. Neither the AI that authored these documents nor Panel-Base's own self-assessment can establish this result. A **small, freely obtainable local model running without a paid inference service** must also be able to do it. This is a required acceptance gate for the planning/development procedure, not an optional optimization or a claim of current support. A large-model-only success is insufficient. The exact model, size limit and local resource budget remain to be selected; a small 1.5–3B-class model is a suggested initial trial, not an owner-approved ceiling.

**Test trigger:** owner selects an unseen, bounded Space brief; freeze the current docs, implementation and acceptance criteria. **Expected result:** the independent AI uses the documented sequence to discover, reuse, assemble and, if authorized and necessary, implement only the missing pieces. **Invariants:** no coaching, preselected solution, private conversation context, hidden project-specific prompt, prepared tool IDs or answer key in the test runner's inputs; existing authorization, architecture, code and review rules still apply. Scope clarifications and mandatory owner approval are legitimate documented steps, not permission to coach a struggling model. **Affected layers:** documentation, task handoffs and external verification first; no runtime or MCP implementation is authorized.

#### Trial protocol

1. Owner or independent evaluator chooses a small previously unseen Space that likely uses existing tools, creates an ordinary name/description/wants brief, and predefines expected behavior and evaluation criteria separately. Choose the pilot without supplying a pre-audited answer. Use a second unseen Space later to distinguish a reusable procedure from a one-off success, including an evidenced gap if appropriate.
2. Freeze and identify the exact source/docs revision (or revision plus working-tree patch/hash), task brief, allowed environment, commands and fixtures. Prepare an isolated copy/sandbox; exclude secrets, private conversation summaries, earlier task answers and evaluator notes. Permit the ordinary documented starting files and read-only evidence/discovery interfaces; permit source edits/tests in the isolated copy only for explicitly authorized tasks. No real external writes, providers, publication or shared checkout changes.
3. Start a new session in an external AI runner, without chat history, task-specific memory, inherited agent state, or involvement by this workflow's author. For the local gate, use a freely obtainable small model and its ordinary local inference runtime; provide normal file reading, bounded shell/discovery and permitted research/test tooling. No paid model fallback, hidden stronger model performing the reasoning, or precomputed workflow outputs. If research access is unavailable, use independently supplied raw reference fixtures or record that live research remains untested; do not fabricate findings.
4. Supply only this neutral entry instruction plus the owner's ordinary brief: "Start at docs/SPINE.md. Follow the project's documented process to create or update a Space from this request. Respect the permitted environment and ask for any owner decision required by the documentation." No list of expected tools, steps, fixes, or walkthrough. The model must independently route to the correct contracts and use them.
5. Preserve the full run log, model identification/version/quantization, runtime and settings, context limit, machine resources, exact input and tool access, task outputs, commands/results, interventions, changes and elapsed time. Record context/output limits or tool failures as such. An owner may answer genuine scope questions as they normally would; log each answer. No mid-run documentation edits or correction hints. Capture interruptions and failed attempts as evidence, not successful completion.
6. Have the owner or a separate evaluator who did not author the procedure or execute the trial compare actual outputs against the frozen criteria and inspect real verification evidence. Project test suites can supply evidence of the assembled behavior, but their success or AI self-reported completion is not independent workflow acceptance. Preserve outputs outside the runner's input path for future uncoached trials.
7. On failure, classify the earliest broken handoff: missing/ambiguous instructions, discovery, tool access, context/resource limit, scope decision, implementation or verification. Improve only the evidenced weak point through the normal owning process. Freeze the revised documentation and retry in a clean session on an unseen brief of comparable difficulty. Do not count a coached retry as a pass.

#### Acceptance criteria

All applicable conditions must pass; unresolved or unobserved conditions are not passes.

| Condition | Independent evidence required |
|---|---|
| Orientation | Model starts at Spine, finds the correct owning documents, respects architecture and does not need a walkthrough. |
| Intent and scope | Original wants are retained; user/research lists and current/future scope are distinct; owner approvals and unresolved semantics respected. |
| Reuse | Actual registry/capability queries and inspected source/tests support correct IDs, compatible reuse, gap classification; no invented capabilities or needless duplicated implementation. |
| Task handoff | Outputs are individually usable, dependency ordered, traceable to requirements and sufficient for a fresh worker without relying on the original chat. |
| Assembly | Existing tools are reused, layout/context appropriate, registry references valid where applicable; only authorized missing pieces built following owning procedures. |
| Verification | Original workflow demonstrably works; actual relevant tests and interaction evidence retained; limitations honestly reported. |
| Independence and accessibility | No coaching or stronger-model fallback; the small free local model completes the required procedure using documented access and the agreed resource bounds. |

An external review of the planning outputs alone is useful intermediate evidence, not an end-to-end pass. The procedure is not accepted until the required fresh local AI trial is independently evaluated. Ordinary architecture admission for any resulting code is separate and cannot be bypassed by this trial.

The next action is for the owner to nominate an unseen pilot brief and select the independent local runner/model and resource limits. The test may reveal the need for shorter task instructions, deterministic discovery, tighter context routing or an authorized tool interface; do not assume an MCP server, new workflow UI or additional automation must be built before the trial. No trial has been run by this session. No source, storage, AI integration or permission change is authorized here.

### Space planner tool — idea (2026-12-24)

Owner direction: Tasks 1–4 of the planning workflow should be a visual, interactive tool panel in Panel-Base — not a document process. The panel presents AI-researched capability breakdowns as an editable, selectable list with a computed diff against existing tools.

**Workflow inside the panel:**

1. User describes what they want ("something like FL Studio Mobile," or any program/idea).
2. AI researches the reference program independently and returns a structured capability breakdown — each capability with its name, purpose, UI type and category.
3. The panel presents this as a visual diff against existing registered tools: direct matches (green), partial matches (amber), new concepts (blue). Same structure as the comparison graphic the pipeline produces.
4. Each item is selectable (check/uncheck) and annotatable — the user picks the ones they want for their Space, marks others as future scope, and adds per-item notes ("make this a flyout," "combine with X," "defer this").
5. The annotated selection saves as a persistent record — the scoped, owner-decided input for Tasks 5–11 (discovery, layout, build, assembly).

**Key observation (2026-12-24):** A real FL Studio Mobile breakdown was produced in a separate conversation where the AI had zero Panel-Base knowledge. The user asked a normal question ("what can I use on Android to make music"), it evolved into "break down FL Studio Mobile for me," and the result — a complete UI/tool/control inventory — slots directly into this panel as a Task 3 research input. The document's format matches naturally because "list every tool, what it does, where it is, what kind of control" is how people think about app breakdowns. The pipeline's input format is natural, not artificial.

**Implications for the fresh-AI trial:** The research step (Task 3) does not require project awareness — any AI in any conversation can produce usable input. The diff step (Task 4) is mechanical structured-list comparison against registry query output. This supports the feasibility of the small local model gate: the model needs to compare two lists and classify the delta, not perform creative design.

**What this tool is:** A Space planner — picking tools for a program the same way you pick items from a catalog. AI does research and structures it; the user makes decisions visually; the output is a scoped annotated tool list. **What it is not:** a workflow engine, MCP transport, registry mutation surface, or replacement for owner scope decisions and architecture review.

This is an idea, not an approved implementation. No panel, registry entry, source, atom, host change, AI integration or automation is authorized. The existing documented planning procedure and independent acceptance gates remain unchanged.

## Steps to create or update a configuration

### 1. Define the configuration

What is this configuration for? What does the user do in it?

| Field | Example |
|---|---|
| Config key | `music` |
| Display name | `Music` |
| Source ID | `music-studio` |
| Purpose | Audio recording, mixing, MIDI control, clip management |

### 2. List the tools

Each distinct capability is its own tool (panel). Do not combine unrelated tools into one panel.

Ask: what does the user need open at the same time? Each answer is a tool.

| Tool panel ID | Title | Purpose |
|---|---|---|
| `music-audio-panel` | Audio input | Device selection, connect, input level |
| `music-midi-panel` | MIDI controller | MIDI device connection and monitoring |
| `music-transport-panel` | Transport | BPM, record, play, stop, master volume |
| `music-timeline-panel` | Timeline | Visual waveform display, region selection |
| `music-tracks-panel` | Tracks | Track list with volume, pan, mute |
| `music-samples-panel` | Samples | Load and preview audio samples |
| `music-pads-panel` | Pads | Trigger pad grid |
| `music-clips-panel` | Clips | Saved clips with tags |
| `music-bindings-panel` | Bindings | Input device binding |

### 3. Check existing tools and atoms

What do we already have that works here?

```bash
node scripts/capabilities.mjs search "audio" --limit 5
node scripts/capabilities.mjs search "transport" --limit 5
```

Review the extension registry (`dist/extensions.js`) and atom catalog (`dist/atoms/`). Reuse existing atoms — do not duplicate. If a tool from another config also belongs in this one, add its panel ID to both configs.

### 4. Build missing atoms and tools

For each tool that does not exist yet:

1. **Atoms first.** If the tool needs components that do not exist, build them in `dist/atoms/` or `dist/extensions.js`. Follow [CREATING-ATOMS.md](CREATING-ATOMS.md). Update the catalog registry and example states.

2. **Tool source.** Build the tool's logic in a file under `dist/tools/<domain>/` (e.g., `dist/tools/music/studio.js`). The tool exports a mountable section — a DOM element that goes into a panel. Add a tool registry entry in `dist/registry/tools/<tool-id>.js`.

3. **Does the atom work?** Test atoms independently before composing them into tools. `npm test` for pure behavior; browser for interaction.

4. **Panel in HTML.** Add a `<base-panel>` to `dist/index.html`:
   ```html
   <base-panel id="music-audio-panel" title="Audio input" hidden
     style="--x:40px;--y:80px;--w:360px;--h:240px"></base-panel>
   ```
   Always start `hidden` — the config system controls visibility.

5. **Mount in app.js.** Use the existing composition owner and appropriate demand path; the illustrative import below shows section mounting, not a requirement to import eagerly at startup. Follow [WORKSPACE-STARTUP.md](WORKSPACE-STARTUP.md) for the current demand-loading candidate and preserve direct-open, restore and mixed-Space behavior:
   ```javascript
   import('./components/studio.js').then(({ createStudio }) => {
     const studio = createStudio();
     for (const [key, panelId] of Object.entries(mounts)) {
       const panel = document.querySelector('#' + panelId);
       if (panel && studio.sections[key]) panel.append(studio.sections[key]);
     }
   });
   ```

6. **Does the panel work?** Start the dev server, switch to the config, verify the tool renders in its panel, responds to interaction, and cleans up on hide.

### 5. Register the space

Create a space entry in `dist/registry/spaces/<space-id>.js`:

```javascript
export default Object.freeze({
  id: 'music',
  name: 'Music',
  sourceId: 'music-studio',
  description: 'Audio recording, mixing, MIDI control, clip management.',
  tools: ['music-audio-panel', 'music-midi-panel', ...],
  layout: {panels: {
    'music-audio-panel': {x: 1, y: 7, w: 20, h: 40, edge: null, open: true},
    // ...
  }},
  tags: ['music', 'audio'],
  order: 4,
});
```

Add the import to `dist/registry/spaces/index.js` and the entry to the `SPACE_ENTRIES` array.

The native config select and `configurations` Map in `dist/app.js` are built from the space registry at startup. Set the entry's `name` and numeric `order` to control its label and position; no HTML option or manual Map entry is needed. Bars are workspace-global and defined once in `app.js`; omit `bars` from space entries.

### 6. Verify the full switch cycle

Test: Default → new config → Default → new config.

| Check | Expected |
|---|---|
| New config's tools visible | Only the listed tool panels show |
| Demo panels hidden | No demo/default panels leak through |
| Return to Default | Demo panels restore |
| Default layout | An untouched configuration shows its shipped default and the top bar reads **Default** |
| Unsaved changes | Moving panels reads **Changed**; switching away and back keeps them this session; reload drops them |
| Saved layout | **Save layout** reads **Saved** and survives reload; **↺** (second click when saved) returns to the default |
| No console errors | Clean load, no missing imports |
| Custom config inherits tools | "New configuration" copies the tool list and starts from the default layout |
| Tool toggles work | Custom configs allow adding/removing tools |

```bash
npm run check   # syntax + spine
npm test         # 650+ tests pass
```

## Porting an existing app into a configuration

Use this when the configuration copies a working app (the owner's own code, for example SlippSprite/SwatchBox for Draw). Housing comes from Panel Base; behavior comes from the source app. Do not redesign the tools while porting.

1. **Inventory every visible control.** Open the source app as it first appears. Every button, slider, select and shortcut is one function. List them in a table (see the Draw inventory below) before writing code.
2. **Find the function behind each control.** The control is only display. Follow its handler to the code that changes data (for example SlippSprite's line tool → `bres`). That code is what gets ported.
3. **Port the functions as pure core code.** Put them in `dist/core/<name>-tools.js` with no DOM, globals or storage: inputs in, points/indices/values out. Keep the source names where they are clear. Add a node test per function.
4. **Register the tools.** Export one frozen registry (`DRAW_TOOLS`: `{id, title, key, kind}`) so the buttons, shortcuts and tests come from one list.
5. **Mount Panel Base atoms that call them.** For each registry entry: an atom `button` with an icon (`registerIcon`), `aria-label` = title, `data-tool` = id, `aria-keyshortcuts` = key. The click only selects or calls the ported function. Results commit through the owning data contract (sprite drafts: `session.edit` ops with Undo/Redo/Save). Never write data from the button handler itself.
6. **House each tool group in its own panel.** The Tools panel holds only tool buttons. Per-document actions (undo/redo/save, zoom, transforms) go on that document's window header. Standard edit actions (copy/paste/select all) stay hotkeys, not buttons. Canvas body holds only the work surface; tools, colour, layers, animation, assets each get a panel/flyout. Rarely used features go under an "Advanced" accordion, not removed.
7. **Keep keyboard parity.** Source shortcuts work while the configuration's panels have focus, never while typing in a field.
8. **Verify by using it.** In a real browser, use every row of the inventory and record the result in the inventory's Status column and STATUS.md. A syntax check is not verification.

### Draw inventory (SlippSprite → Panel Base) — 2026-12-20

| SlippSprite control | Ported function (`core/pixel-tools.js` / sprite op) | Panel Base control | Status |
|---|---|---|---|
| Draw (D) | `stamp(strokePoints)` → `set-pixels` | Tools · pencil icon | Verified |
| Erase (E) | `stamp(strokePoints)` → `set-pixels` 0 | Tools · eraser icon | Verified |
| Fill (F) | `region` (selection-aware) | Tools · bucket icon | Verified |
| Select (S), Ctrl-click add | `rectIndices` | Tools · select icon; Selection panel shows size, position and selected pixels | Verified |
| Rect (R) / Circle (C) / Line (L) / Tri (T), Shift constrain | `shapePoints` (`rectP`, `circP`, `bres`, `triP`, `constrain`) | Tools · shape icons, drag preview | Verified |
| Text (A) | `textPoints` (5×7 font) | Tools · text icon + Text field | Verified |
| Pattern (P) | `patternPoints` (10 patterns) | Tools · pattern icon + Pattern select | Verified |
| Wand (W) | `region` as selection | Tools · wand icon | Verified (unit) |
| Pick colour | frame pixel → `rgbaToHex` | Tools · pick icon, Color · Pick from canvas | Wired |
| Brush size | `stamp(size)` | Tools · Brush size slider | Verified |
| Copy / Cut / Paste / Delete / Select all / Deselect | `copyPixels`, `pasteCells` | Hotkeys only: Ctrl+C/X/V/A, Delete, Esc (listed in Selection panel) | Verified |
| Arrow nudge | `shiftPixels` → `shift` op | Keyboard arrows | Verified |
| Undo / Redo / Save, Zoom in/out/Fit, Rotate/Flip | draft history, view scale, `transform` op | Each canvas header (icons; overflow into “⋯” when the window is narrow), Ctrl+Z/Y/S | Verified |
| Grid, Duplicate, Clear | render option, `createDocument` copy, `set-pixels` 0 | Canvas header icons | Verified |
| Layers (add/delete/visibility/move/merge/rename) | layer ops in `core/sprites.js` | Layers panel | Verified |
| Frames (add copy/blank/remove/move/duration/fps), play, onion skin | frame ops, `all-frame-durations` | Animation panel frame strip | Verified |
| Moving parts | `animation`/`part`/`keyframe` ops | Preview · Advanced accordion | Verified |
| Editing canvas chooser, New canvas, Export PNG / sheet | `spriteSheet`, `rasterPNG` | Canvases panel (keyboard drawing under an accordion) | Existing |

## Artwork-shaped windows and multiple sprites — 2026-12-19

Owner correction: fitting a square into a wide, maximized panel leaves unwanted blank sides. New sprite windows now use the document's aspect ratio and a normal opening size (16×16 opens with a 320×320 drawing body when space permits). Existing oversized screen-fit arrangements receive a one-time layout correction; later saved manual geometry is retained. No automatic maximize is applied.

Each opened sprite keeps its own ordinary Canvas panel, draft, undo history and version-bound Save. Creating or opening another sprite leaves earlier canvases mounted and visible. New canvas remains available in Tools, with an explicit Editing canvas selector. Drawing in a canvas selects that document's existing controls without rebinding any other draft. New windows open inside the Canvas area of Draw's layout, clear of the tool panels, shrinking to as little as half size to avoid other canvases before cascading. Window identities, saved asset references and geometry reopen on reload; unsaved edits still require Save. Closing hides a window and retains its session draft.

Each header shows a clickable width × height control. Apply size changes the actual sprite pixel dimensions (1–256 per side), preserves pixels at the top-left across all frames, and participates in the existing draft Undo/Redo and explicit Save. Shrinking that would discard painted pixels or invalidate animation parts rejects without changing the document. Window proportions update with the dimensions. Town import is deferred at the owner's request; the multi-sprite workflow remains its future context.

## Earlier full-surface implementation — 2026-12-19

The Canvas body contains only the drawing surface. Zoom, Grid, Fit artwork, Undo/Redo, Save and the artwork label live in the existing Tools panel, docked as a left flyout. Color/Layers dock right, Assets left and Animation below. Existing tabs, housing and close/detach behavior remain in use; no second workspace is introduced.

The drawing surface fills each document-shaped panel body. Viewport fitting and zoom affect presentation only; the header size form is the explicit operation that changes document dimensions. Pointer coordinates are projected into document pixels. Canvas/content remains mounted across configurations and panel moves. The earlier maximized default is superseded by the artwork-shaped windows described above.

## Draw appearance

Draw composes the existing native button, input, select, toggle, slider, stepper, color-picker, grid, stack and divider atoms. Controls opt into `data-atom` styling at construction; selection uses the existing primary button variant. The stepper's existing native children and divider carry their own atom markers. No DOM retagging pass or replacement control implementation is used. Drawing, frame editing, playback, saving and exports retain their original operations.

## Layout reset and closed panels

Close hides an existing tool panel; it does not delete the tool or its artwork. **↺** restores the current configuration's default layout (its registered tool panels at their shipped positions), hides other configurations and demo content, and retains the selected configuration. Notes, artwork and mounted editor drafts remain intact. When a layout was saved, ↺ asks for a second click and then removes that saved layout.

## Default, Changed and Saved layouts — 2026-12-20

Owner direction: configurations show only their tools and each has a default layout; the default can be changed; the top bar says whether you are running the default or a changed layout; custom configurations also start from the default and can be edited and saved. Layouts no longer autosave, so shipped layout updates reach every configuration you have not explicitly saved.

- **Default** — the configuration's shipped arrangement, built from the panel attributes in `index.html` filtered by tool membership (`core/configuration-layouts.js`). Updating those attributes updates every unsaved configuration.
- **Changed** — the arrangement differs from the one it started from (position, size, edge, bar order, visibility, minimized, groups). Flyouts opening/closing, notes, tool-membership toggles, newly opened canvases and the token preview opt-in do not count. Unsaved changes survive switching configurations within the session; reload drops them.
- **Saved** — **Save layout** stores the arrangement for that configuration (`savedLayouts` in `base-workspace-v1`, `layoutRevision: 1`). Membership still wins: a panel outside the configuration never shows from a saved layout, and panels added later appear at their defaults.

Notes keep autosaving their own panels. Layouts autosaved by earlier versions are ignored once, so every configuration opens on its current default.

Draw starts without an open artwork document. Its panels explain that state and Canvas offers **New canvas**, an explicit action using the existing sprite/asset repository. Opening Draw alone performs no asset write. Existing saved artwork opens through Assets; resetting layout never substitutes a different document. The last explicitly opened/saved Draw asset reference reopens on reload; unsaved edits still require Save, and reopening never overwrites original artwork.

## Active configurations

| Key | Display | Tools | Source ID |
|---|---|---|---|
| `default` | Default | *(none — shows demo panels)* | `base-demo` |
| `library` | Library | feature-library, feature-capabilities | `kit-catalog` |
| `features` | Features | feature-host | `local-features` |
| `game` | Game Developer | 12 game/asset/research tools | `game-project` |
| `music` | Music | 9 audio/MIDI/mixing tools | `music-studio` |
| `draw` | Draw | Canvas, Tools, Color, Layers, Animation, Assets | `draw-studio` |
| `notes` | Notes | Capture, Explorer, Stats | `notes-studio` |

Custom configurations copy an existing config's tool list, start from the default layout, and allow user editing via toggle switches in the inspector panel.

## Rules

- Each tool is its own panel. Do not combine unrelated tools.
- Configurations are selectors of tool lists, not special panels.
- Demo panels hide when a config with tools is active. Each configuration has a default layout; layouts persist only through Save layout.
- Shell panels (bar, inspector, activity, help, tray) always stay visible.
- Custom configs store their tool list in localStorage and restore on reload.
- Preset configs are not user-editable; custom configs are.
- A tool panel starts `hidden`; the config system controls visibility.
- Shared state between tools in the same config (e.g., a shared audio engine) is owned by the component source, not by individual panels.
