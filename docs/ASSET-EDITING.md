# Assets and sprite editing — recovery candidate

Inherits PANELBASE, ARCHITECTURE, NOTE-WIDGET, PANEL-TOOL-DEVELOPMENT and USE-CASE-DEVELOPMENT. RR-04/07/08/09; candidate implementation, no independent gap/admission approval. Library remains the capability catalog. There is no notebook requirement or World Development dependency for assets.

Trigger: explicitly import a local PNG/JPEG/WebP or create a sprite; open a saved original/version in the portable editor; edit and Save a new derived version. Result: stable asset ID, retained original bytes/hash/provenance, immutable version lineage and explicit source-bound save. Game records carry `{assetId,versionId}` references; selections/configuration changes never retarget an editor. No automatic network access, AI or gameplay.

## Owning systems and reuse

- Storage: extract the existing `platform/notebooks.js` transaction implementation into `platform/blob-records.js`. Same `base-notes-v1` database, schema version and `books`/`assets` stores. Historical compound-key column `bookId` is a private compatibility detail, not an asset ownership requirement. NotebookRepository delegates with its unchanged book/asset/backups API. Independently owned asset records use a distinct envelope field; ownership collisions and stale revisions reject. Metadata and all referenced blobs commit together. Multi-asset backup import is one transaction.
- Model: `core/assets.js` validates independent identities/lineage. `core/sprites.js` owns bounded RGBA frames, parts, transforms and deterministic sheet data. `core/sprite-draft.js` composes existing DataChannel, scoped context and History for explicit draft edits and whole-document inverse/redo. No second command/tool registry.
- Platform: native raster decode/PNG export in `platform/sprite-images.js`, reusing existing canvasBlob/download; `platform/assets.js` adapts the shared record primitive to immutable originals and derived documents.
- Content: portable asset browser and sprite editor use native controls. Application composition places them in ordinary panels in the existing workspace. They are not another editor workspace, Library or persistence engine.

Discovery queries `asset library`, `blob`, `sprite`, `animation`, `canvas`, `image`, `history`, `notes` and canonical inspect/refs establish the gap after source/caller inspection. Canvas is panel layout; Notes/ink crops are preserved-source views; image inspector is read-only supplied HTTPS; UI effects are not authored animation. No catalog match alone proves absence. SlipSprite is the primary browser algorithm/workflow reference, not copied React application code. SwatchBox provides command/finalized-edit, explicit manifest and single-flight/failure patterns; its Flutter registry, server/storage mirrors and autosave policy are not adopted.

## Data and interaction

RGBA pixels are unsigned `0xRRGGBBAA`; frames share document dimensions, each with stable ID and explicit positive duration. 1–256 pixels per side, 64 frames, 262,144 aggregate frame pixels. Whole-document 90-degree rotation swaps non-square dimensions and transforms parts/pivots/offsets consistently. Flips preserve dimensions. Pixel tools reuse grid geometry; the existing 4,096-cell default remains, with an explicit bounded maxCells option for raster callers up to 65,536. Original image files are not overwritten, resized or quantized. Originals up to 16 MiB / 4096 pixels per side can be retained; editing larger-than-256 images rejects with the original intact.

Part animations reference one authored base frame. Rectangles identify source pixels; pivots use local rectangle pixel coordinates; offsets and signed rotation interpolate linearly, with endpoint holds and no inferred shortest-angle route. Keyframe Set explicitly replaces that part/time key; duplicate serialized keys reject. Source rectangles clear from the base; parts render in array order using inverse nearest-neighbor sampling, alpha source-over and output clipping. No mandatory creature scheme. Frame and part sheet PNGs preserve transparent pixels and ordered frame/duration manifests. JSON document export includes editable parts/keys, not just rendered output.

Draft undo/redo uses the existing History (50 operations). Only explicit Save persists a new version; failure retains draft/history/export. In-flight Save locks editing and validates expected asset version plus record CAS; abort before/during a storage transaction aborts it. Disposal stops listeners/playback and fences late UI completion. Closing/minimizing housed tools stops playback; presentation does not discard drafts or change sources. An already committed save is not reversed by closing.

Asset backup includes original and every derived document byte plus stable IDs. Import validates the whole bundle, rejects duplicate/colliding IDs and missing/invalid bytes before one atomic transaction. Project JSON contains stable references; moving a project requires its referenced-art backup as well. Import art first, then the project, through existing respective owners; no cross-storage atomicity claim. Asset version IDs pin references; later editing does not silently update a project's pin.

## Admission and verification

New reusable source/catalog entries need revision-bound compose/extend/new evidence and independent gap/semantic review. Preserve the baseline 194 identities, protected checker and existing unapplied 17-path game admission proposal. Prepare updated exact source evidence; do not apply admission or weaken guards. Tests cover pure pixels/alpha/order/pivots/interpolation, storage compatibility/transaction conflicts/original preservation, backup/import, independent contexts, failed save/history and actual native desktop/phone controls. Actual results belong in STATUS and the existing SPINE work row.


Component controls reuse the existing scoped native atom styles and inherited tokens; compact field/flow layout belongs to each composition. The global navigation bar's preferred width increases from 270 to 340 pixels to fit the added Assets launcher without wrapping over phone hit targets. Shared panel geometry/enforcement is unchanged. Editing snapshots and undo/redo remain session-only; explicit Save persists a derived version and document export preserves an unsaved draft. Original/derived hashes and a 70 MiB attachment safety bound keep a complete asset backup within the existing 100 MB JSON transfer limit.


Injected repositories remain caller-owned. Disposing an asset browser/editor closes views, playback, callbacks and owned draft lifetimes; it does not close a repository borrowed by another tool. The application owns one shared AssetRepository connection and disposes it only on application teardown. Game Project manager borrows that provider for **Export referenced artwork backup**; its ordinary project JSON explicitly discloses that artwork IDs require this companion byte backup. Export captures the project/asset identity at invocation and never writes a project or retargets a pending operation.


Independent acceptance corrections: concurrent opens of the same stable pin share one mounted draft, with the last requested pin retaining selection even when older loads finish later. Asset backup import enforces the same aggregate 70 MiB decoded-byte limit as export before any transaction and rejects attachment IDs not owned by the original/version manifest. Notebook backup semantics are unchanged. Native regressions cover delayed opens/disposal, byte-complete attachment ownership, transport-valid over-limit bundles and no partial writes.

## Explicit sprite dimensions

The existing editSprite operation accepts `{type:"resize",width,height}` within the same 1–256 and aggregate-pixel bounds. Every frame retains its pixel coordinates at the top-left; new space is transparent. Shrinks that would discard any nonzero RGBA value reject atomically. Existing part rectangles must still validate. The existing SpriteDraft History/Save boundary applies unchanged. Draw exposes the operation through the width × height header button; display zoom never changes pixel dimensions. Multiple housed canvases retain separate bound drafts and histories.

## Layers, pixel ops, folders and tile art — 2026-12-20

- **Layers (optional).** A sprite may declare `layers: [{id,name,visible}]` (1–8). Each frame then carries `layers` planes (bottom→top); `frame.pixels` is always the visible composite, derived in `validateSprite`, so existing readers are unchanged. Bound: width × height × frames × layers ≤ 1,048,576. Documents without `layers` stay valid and are converted to one layer on first layer op.
- **New ops:** `set-pixels {frameId, layerId?, cells:[[index,rgba]]}` (≤65,536 cells), `shift {frameId, layerId?, dx, dy}`, `all-frame-durations {duration}`, `add-layer`, `delete-layer`, `rename-layer`, `layer-visibility`, `move-layer`, `merge-layer-down`; `add-frame` accepts `index` and copies layer planes. `paint`, `stroke`, `resize` and `transform` are layer-aware.
- **Tool functions** live in `core/pixel-tools.js` (ported from the owner's SlippSprite). They return indices/points only; all writes go through draft ops.
- **Folders.** Assets may have `folder` (≤120 chars, `/`-separated). `AssetRepository.setFolder(id, folder, {expectedRevision})`; empty clears it. The asset browser groups by folder, filters, and shows thumbnails with a hover/focus quick view.
- **Tile art.** Game tiles accept `art: {assetId, versionId}` (`tile-art` op; `null` removes). The bank and the scene's tiles overlay draw the pinned version. Pins are exact versions. The Tile art option "Update map tiles when art is saved in Draw" (stored per browser) re-pins tiles to the newest version when Draw saves, when it is turned on, and when a project opens; it is a project edit, so Undo reverts it.
- **Save conflicts** are content-only: rename and folder moves no longer block saving an open draft. A newer saved picture version still does.
