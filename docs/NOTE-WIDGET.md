# Versatile note program / widget

Inherits [PANELBASE.md](../PANELBASE.md) and [LAYERED-KIT.md](LAYERED-KIT.md). The specialized behavior below applies to this capability or host, not to every PanelBase installation.

Open `/notes.html`. The program composes the existing UI, three new input atoms, platform device/recognition adapters, a pure Notebook model and a panel. It can run without a panel. It is a small application composition, not a new all-purpose atom.

The Notes program now also offers **Notes & sheets**: source-bound in-depth boxes, saved note trees, drawn logical links, identity-preserving sheets and recoverable cut-outs. **Capture tools** returns to this capture widget. Read [Program Notes](PROGRAM-NOTES.md) for the owner's choices and boundaries. These features compose the same Notebook through separate portable `createNoteView` and `createNoteBoard` components; they do not turn the capture widget into a workspace.

The Notes app also attaches the shared information/input layer to its title and typed draft. Hover, use the information button, or press F2 to inspect/edit; Apply updates the native control and its existing notebook handler. Shared input-method preferences are read on notebook opening. These two bindings disable nested capture/annotations and automatic focus previews: the surrounding note tool already supplies those capture tools. See INPUT-INFORMATION.md for full multimodal field editors and persistence ownership. The host closes these surfaces when the note panel closes/minimizes.

## Information model and invariants

`core/notes.js` owns `Notebook`, `createNotebook`, `validateNotebook`, `entryText` and `noteOutput`.

```text
Notebook
  title, settings, createdAt, updatedAt
  draft: typed text, ink, per-original revision drafts, version-bound view drafts
  entries[]
    id, kind, createdAt, archived
    source: original text / copied ink / original asset reference
    revisions[]: text, origin, provider, parentId, createdAt
    activeRevisionId: selected revision or null for original
  outputs[]: saved formatted text + settings + original/revision lineage
  structure: version 1; regions[], links[], sheets[], cuts[]
Asset store
  assetId → original Blob (audio/photo/file)
```

Original captures never change. Every saved manual edit or conversion appends a text revision. Selecting another version changes output selection without deleting versions. Archiving excludes a capture from output while retaining it. The model exposes methods rather than generic update patches to protect these invariants. Recognition failures add no revision and retain the source.

Typing/ink are drafts until Keep/Write → typed captures an original. Drafts also save locally, including unfinished revision edits. A generated transcript does not discard a manual editing draft. Output uses the selected saved revision until Save new revision is clicked; Discard editing draft removes only that unfinished edit. Each saved revision points to its parent. Keep output snapshot saves exact formatted text, settings and source revision IDs before future formatting changes.

The original audio is the recorded Blob; a WAV derivative may be produced for recognition. An original photo is the captured JPEG. Original imported files keep their bytes; text files receive a decoded text revision. Arbitrary files can be retained/annotated, but unsupported binary formats are not falsely transcribed.

## Output settings

Plain text or Markdown; paragraphs, bullets or checklists; timestamps; optional original text; whitespace trimming; literal text template. Supported tokens: `{{title}}`, `{{body}}`, `{{date}}`, `{{count}}`. Unknown tokens remain text. No HTML/code/template expression is executed. Preview, copy and download use the same pure formatter.

Recognition configuration is separate: language tag, Local/Online, optional HTTPS endpoint and a transient one-conversion opt-in. See PERIPHERALS.md for service/OS availability, privacy and limits.

## Embed without a panel

```html
<link rel="stylesheet" href="./dist/library.css">
<div id="my-tool"></div>
<script type="module">
  import { Notebook } from './dist/core/notes.js';
  import { createNoteWidget } from './dist/components/note-widget.js';
  const notebook = new Notebook();
  const assets = new Map();
  const tool = createNoteWidget({ notebook, assets });
  document.querySelector('#my-tool').append(tool);
  // Before removing it: await tool.dispose(); tool.remove();
</script>
```

The widget imports its own scoped CSS; host general styles/tokens come from library.css. It does not open IndexedDB or select an account. Without a persistence owner, data stays in that in-memory Notebook/Map. Pass `media`, `recognize` and `capabilities` adapters to replace I/O or test deterministically.

## Put the same widget inside a panel

```js
import './dist/components/panels.js';
import { PanelWorkspace } from './dist/components/workspace.js';

const panel = document.createElement('base-panel');
panel.title = 'Notes';
panel.setAttribute('resizable', '');
panel.append(tool);                 // same application, no clone or iframe
positionedOwner.append(panel);
const workspace = new PanelWorkspace(positionedOwner);
// Bind the source's explicit model to panel.summary (see notes.js).
// At teardown: await tool.dispose(); workspace.dispose(); panel.remove();
```

The panel owns shell, title, location, movement and minimize/restore. The widget owns captures, editor state and conversion lifecycle. The host owns persistence, notebook switching and summary priority. Docking/minimization do not remount the widget. Closing a note panel stops its inputs; a minimized recording can continue with its explicit recording indicator. An actual unmount must await `tool.dispose()` so a final audio capture can complete before the host saves.

Public node API: `.notebook`, `.assets`, `.importFile(file)`, `.stopInputs()` (async), `.cancelRecognition()`, `.captureActive`, `.dispose()` (async). Events: `note-capture-state` `{state}` and `note-summary` (explicit summary model), bubbling to the owner. Native controls retain normal keyboard/focus behavior.

`stopInputs()` waits for an already-started audio stop, camera frame or file-decoding batch before returning. The host locks notebook switching during this handoff and saving, so final originals cannot arrive in a discarded widget. Imports get a new modification timestamp so the new copy remains the most recent notebook on reload. The app opens the most recently modified notebook; merely selecting an older notebook does not change its modification date.

Mount-time capability display leaves native browser speech availability unchecked until explicit conversion; it does not initialize a browser speech engine merely to render the widget.

## Persistence and backup ownership

`platform/notebooks.js` exposes `NotebookRepository.list/load/save/dispose`, `notebookBackup` and `readNotebookBackup`. The app uses IndexedDB, storing notebook metadata and original Blob attachments in one transaction. Compound keys isolate attachment IDs between notebooks. Optimistic revisions use the validated snapshot ID even if a caller mutates its input object while storage opens, rejecting stale saves from another tab; failures leave current data in memory and visible, with Backup available.

`notes.js` owns a serialized, debounced save queue. Switching notebooks first stops inputs and finishes saving; a failed save prevents switching. Draft changes are saved too. A full JSON backup includes all originals (base64 attachments), revisions, drafts, settings and saved output snapshots. Import creates a new notebook ID, preserving existing notebooks. Text/Markdown download is an output export, not an originals backup. Storage belongs to the browser origin; clearing browser data removes it. Export a backup to move between ports/devices.

## Verification / extension points

`tests/notes.test.mjs` tests core preservation, output lineage, binary backup, capture cancellation/final data, consent and native validation/handwriting. `/notes-checks.html` exercises actual controls, synthetic media, IndexedDB conflicts, widget/panel continuity and provider failures. The browser runner adds pointer ink, simulated camera/mic, real local Windows ink when available, an explicitly opted-in mocked provider, persistence/backup/import and mobile checks. Physical device quality and real cloud recognition are separate checks.

Add new input sources through a platform adapter and the same original + revisions model. Add actual small UI responsibilities to the extension registry after following CREATING-ATOMS.md. Add authenticated/shared storage above the widget; never place server credentials or access-control simulation inside an atom.

## Source-bound note views and sheets

`createNoteView({notebook,entryId,assets,onCut})` renders one canonical captured note. `openRegion(id|null)` changes its crop/text window within the same mounted view. `closeSurfaces()` closes original inspection and cancels selection; `dispose()` releases subscriptions, pointer/document handlers and object URLs. A note view opens no hardware and owns no storage. `createNoteBoard({notebook,assets})` composes ordinary panels/views, a connection overlay and native sheet/link controls; it exposes `openNote(id)`, `closeSurfaces()` and `dispose()`. The application stops capture inputs before changing to the board and disposes it before notebook switches.

Notebook methods: `box(entryId,selection,{parentId,label})`, `editBox(id,text,{expectedRevisionId})`, `editText(entryId,text,{expectedRevisionId})`, `draftView(entryId,regionId,text,expectedRevisionId)` (null text discards), `cut(entryId,selection)`, `connectNotes(from,to)`, `disconnectNotes(id)`, `combineNotes(label,members)` and `separateSheet(id)`. A text selection is `{kind:'text',start,end,revisionId}` using native textarea UTF-16 offsets. An image/ink selection is `{kind:'rect',x,y,w,h}` in normalized original-source coordinates, not screen pixels. Empty/out-of-bounds/stale selections reject without committing. Relationship IDs are unique across notes/relationships; tree cycles, cross-source parents, invalid references and duplicate links/members reject.

Text boxes retain their saved revision. A current box can Apply through the parent source; a historical box stays readable and cannot overwrite newer text. Drafts persist with their expected source version and remain available after stale rejection. Image/ink boxes retain the source coordinates and pre-cut visibility of their creation; their shared transcript remains note-level text. Area coordinates provide a keyboard alternative to pointer selection. Click boxed source text/areas to zoom, use Back/Whole note/tree buttons to navigate, and use ↑ to inspect the original without selecting it as output.

Cuts create independent notes with recoverable lineage and no visible backlink. Text cuts append a parent revision. Ink cuts transfer entire touching strokes, including crossing segments, while retaining all original points. Image cuts share the original Blob, crop the child view and mask the removed parent area; overlapping later cuts reject. Creating a cut note and changing the parent is one validated update and the repository saves the entire notebook/assets atomically. A database failure keeps both the earlier complete stored state and the newer complete in-memory state for backup. Existing optimistic conflicts remain authoritative.

The schema-1 notebook gains a version-1 `structure` and `draft.views` with defaults for older notebooks; original attachment IDs remain notebook-scoped. Existing backups preserve the extra metadata and original bytes. Sheet membership is a set of existing note IDs, so sheet Apply edits the same source; Separate sheet does not delete notes. Board geometry/close state and active zoom are session presentation. Selection spans one canonical source at a time; combining mixed-media notes does not introduce a single cross-source drag. Recognition availability and one-conversion online consent are unchanged; no local OCR or image painting engine is added.


## Shared storage primitive — artwork continuation candidate

`NotebookRepository` now delegates its existing schema-1 transactions to `platform/blob-records.js:BlobRecordRepository`. Database/store names and historical compound-key columns remain byte-compatible; notebook APIs, original captures, optimistic conflicts and full notebook backup format stay unchanged. `book` metadata remains notebook-owned; independently owned `asset` records use the same transaction engine and are excluded from notebook lists/loads. Assets do not belong to notebooks. [Artwork ownership and admission](ASSET-EDITING.md). Legacy version-1 envelopes and bytes, stale notebook saves and backup compatibility are exercised in the native asset storage scenario alongside existing Notes contracts.
