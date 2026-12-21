# Program Notes: review and requested extension

Inherits [PANELBASE.md](../PANELBASE.md) and [NOTE-WIDGET.md](NOTE-WIDGET.md). The specialized behavior below applies to this capability or host, not to every PanelBase installation.

Implemented 2026-11-15 after the initial review. This document records the requested behavior, the owner's answers and the resulting extension. The running widget/embedding contract is [NOTE-WIDGET.md](NOTE-WIDGET.md). Open **Notes & sheets** in the Notes program; **Capture tools** returns to the existing capture/output widget.

## Program behavior

Panel Base runs independently at http://127.0.0.1:4174. Its [Notes program](http://127.0.0.1:4174/notes.html) is a portable widget inside an ordinary Base panel. The main workspace also has a simpler saved textarea; that textarea is not the multimodal notebook program. Merchant's Square runs separately on 4173 and is not the owner of these notes.

| Requested capability | Implementation / limits |
|---|---|
| Typed notes | Native draft editor, Keep typed original, append-only text revisions, formatted output. |
| Handwritten notes | Pointer/pen/tablet ink originals, draft undo/redo, explicit handwriting conversion. Recognition depends on an available local engine. |
| Spoken notes | Recorded original audio, explicit transcription and text corrections. Local speech availability depends on the device/browser. |
| Images | Camera photos and imported image bytes are retained. Configured online OCR is supported with one-conversion opt-in; there is no local OCR adapter. |
| Usable program text | Typed originals and selected saved text revisions feed the same formatter, copy and download. Capturing media alone does not guarantee successful recognition. |
| Original saved with ↑ | Named ↑ controls open preserved originals without changing output revision selection. |
| In-depth boxes / note tree | Saved text/image/ink boxes, clickable source areas, nested tree buttons and same-panel zoom/back navigation. Text boxes retain their saved source version. |
| Draw a line between notes | Drag a Connect handle onto another note or use native source/destination selectors. Logical links persist in the notebook and can be removed independently. |
| Larger sheets | Select notes and Combine selected notes. The new sheet panel contains views of the existing note IDs; Separate sheet removes that presentation only. |
| Ctrl + box cuts to new panel | Ctrl + text/area selection or explicit Cut buttons create separate notes and remove selected current content. Ink moves whole touching strokes; image cuts retain original bytes and use source-coordinate masks/crops. |

Evidence: `dist/core/notes.js`, `dist/components/note-widget.js`, `dist/platform/notebooks.js`, `dist/notes.js`, `dist/app.js`, `dist/components/canvas.js`, and their existing Node/browser scenarios. Read [PERIPHERALS.md](PERIPHERALS.md), [PANEL-GROUPS.md](PANEL-GROUPS.md), [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md) and [INPUT-INFORMATION.md](INPUT-INFORMATION.md) with the current Notes contract.

## Confirmed requested behavior

General notes may be handwritten, typed, spoken or image-based. Their content should become usable program text, while retaining the original capture. Recognition must retain the existing explicit action, local default, visible failure and online-consent contracts; no transcript may be invented when conversion is unavailable.

**In-depth box:** On a note containing content, selecting text or drawing a rectangle over content creates a box for that selection. Clicking the box opens its enlarged view inside the same panel. It is an extension of the same note, saved as a tree relationship. Empty content is not a valid target.

The owner explicitly chose **Edit the same content**: an in-depth view and its parent must reference one authoritative content source. A child view must not silently become a copied, independently editable note. Edits must appear in the parent and all other views of that content while retaining original/revision history.

**Connected notes:** A user can draw a line from one note to another to create a logical relationship even when the notes occupy separate panels. A logical relationship must not imply physical attachment, shared permissions, a service connection or automatic data movement.

**Larger sheets:** Notes can be combined into larger panels/sheets. The owner explicitly chose **Keep identities**: each constituent note retains its own identity and editable content. Combining presentation must not flatten the notes into a new merged original.

**Cut-out:** Ctrl + mouse box selection cuts the selected content out of its parent's current view and creates a new note panel for it. The owner explicitly chose **move it; preserve original/history**. The original bytes/text and prior revisions remain recoverable. Creating the destination and removing the selected current content succeed in one Notebook update and one existing IndexedDB transaction. No backlink or placeholder is inserted: the owner clarified that a cut separates the notes. A failed database save leaves the previous complete stored notebook intact and the complete new in-memory version available for backup; it never stores half a move.

**Original control:** The owner explicitly chose **↑ opens original**. Provide a named native control such as “Open original”; the arrow is presentation, not the only accessible name. Opening an original must not switch the active output revision or mutate the note.

## Ownership and implementation boundaries

These are new requirements, not defects in the existing capture widget. Extend the existing program and preserve its public APIs, old notebooks/backups and original 194 registry entries.

| Layer | Responsibility for the extension |
|---|---|
| Pure core | Stable note/content identities, explicit region references, tree relationships, logical links, source revisions and validated atomic move rules. No DOM or storage. |
| Platform | Versioned persistence/migration and backups for relationships alongside content/assets, optimistic conflict rejection, and atomic multi-record moves if the chosen data format uses multiple records. Recognition remains in its existing adapter boundary. |
| Atoms | Only general missing selection/region interaction responsibilities, if needed; native controls and accessible keyboard alternatives. No note ownership, repository or panel geometry. |
| Components | Render source-bound region views, selection affordances and tree navigation; share authoritative state across parent/child views; preserve mounted panel content and dispose resources. |
| Application composition | Bind note identities to panels/sheets, handle navigation and line-authoring intent, own persistence and save/error feedback. Reuse the existing panel/workspace policies. |

Keep the note tree separate from arbitrary logical links: a cross-link must not accidentally reparent a note. Keep note relationships in content persistence, not solely in geometry-only layout snapshots. Layout reset must not erase them. A cropped image or ink view references a preserved source; it must not replace that source with a lossy crop.

Source anchoring needs explicit design before implementation. Text offsets must refer to a known source revision; image/ink rectangles need stable source coordinates, independent of panel size/zoom. Parent edits, overlapping regions and stale child editors must not silently redirect an edit to different content. The existing whole-entry revision editor alone does not solve those cases.

The owner additionally chose **no cut backlink/placeholder**, **keep boxes tied to their saved version**, and **move whole touching ink strokes**. Segment/rectangle intersection includes a stroke whose endpoints lie outside the box. Original ink points, pressure and timing remain unchanged. Text box edits apply only while their source revision is current; a newer parent makes the older box read-only. Editing a current box creates a new parent revision and advances that explicitly edited box to the new saved version. Other boxes retain their versions.

A saved capture is one canonical note in the board. The existing notebook can hold many captures/notes of different kinds; a sheet presents them together without merging identities. Selection targets one note/source at a time, including a member of a mixed-media sheet. A single drag spanning several member notes is not implemented. Image/ink boxes show a crop of the saved source; transcription is explicitly shared at note level, not falsely mapped to image coordinates. Image edits here are text/transcription edits, not a bitmap editor.

Cuts and relationships stay inside one notebook, preserving the existing storage scope and transaction boundary. Panel geometry and which panels were closed are session presentation in this board; note content, source-bound boxes, tree, links, sheets, cuts and editing drafts persist. There is no new cross-notebook relationship or account-sharing API.

## Verification contracts

1. Core contracts: nonempty/valid source selection; stable same-source identity; parent/child edit propagation; source-revision checks; nested tree validation; independent logical links; recoverable originals; atomic move success/failure; compatible old notebook loading and backup round trips.
2. Storage scenarios: reload complete trees/sheets/links; preserve original bytes; reject stale-tab saves; preserve the source if destination persistence fails; restore imported relationships without collisions or references into another notebook.
3. Real browser scenarios: native text selection and pointer region drawing over text/ink/images; same-panel zoom/back/tree navigation; edits seen in both views; ↑ opens the correct original; draw/cancel connections; Ctrl selection creates one destination and removes only the selected current content; keyboard alternatives and pointer cancellation.
4. Regression scenarios: content/drafts survive resizing, moving, docking, minimizing and restoring; close/disposal stops input as contracted; origin-local storage failures remain visible; desktop/mobile layout and reduced motion; no camera/microphone activation on mount; online conversion still needs one-conversion opt-in.

Any new reusable parts need extension registry examples and meaningful browser checks. Preserve all baseline IDs/counts and regenerate the master document after registry/generator changes. Record actual implementation and observed tests separately.

## Documentation and baseline review evidence

The documentation inventory covered README.md, AGENTS.md, all 38 files in docs/, and the two program READMEs: **42 files**, with **291 relative Markdown file targets checked and none missing** before this new document. External URLs, anchors and plain-code source references were not validated by that link scan. Relevant note, input, persistence, workspace and layer contracts were inspected with their implementation/callers/tests; the inventory is not a claim of a full audit of unrelated Merchant systems.

Three stale port references were corrected: START-HERE's run command, VERIFICATION's Chrome-runner default, and the master checklist generator's example URLs. The generated 194-entry checklist now points to the Base library on 4174. Historical status milestones remain history; current facts are at the top of STATUS.md.

The official skill catalog has no general coding-best-practices entry. `security-best-practices` was installed at the owner's request as the closest named match; its scope is security, and its instructions exclude using it as a general code-review skill. General implementation practices remain the repository's AGENTS.md and layer contracts. No application dependency was added.

Implementation verification and remaining device/recognition limits are recorded in [STATUS.md](STATUS.md). The initial review did not implement these extensions; the subsequent implementation adds `core/note-structure.js`, Notebook methods, `createNoteView`, `createNoteBoard`, three additive examples and matching Node/browser scenarios without adding runtime dependencies.
