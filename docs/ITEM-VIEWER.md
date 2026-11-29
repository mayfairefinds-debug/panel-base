# Merchant item context and independent tools

Inherits [PANELBASE.md](../PANELBASE.md) and [MERCHANTS-SQUARE.md](MERCHANTS-SQUARE.md). Host-specific rules and dated evidence below do not impose a universal account, service or commerce requirement, or authorize provider operations.

Trigger: the seller hovers/focuses a loaded item or explicitly opens it from Queue, Inventory or Shows. Information appears in the ordinary **Item viewer** panel independently of those lists. Hover is a temporary read-only overlay; clicking selects an item for editing. Hover never saves, approves, starts AI, publishes, steals field focus or replaces a cached form.

## Panels and owners

- **Cameras** (`merchant-intake`) owns the existing explicit camera streams/tiles. Closing/minimizing/hiding it stops tracks and late permission requests. No hardware opens on mount. Its stable ID retains existing saved geometry.
- **Input inventory** (`merchant-input`) contains the existing intake form, tabs, photo import/order and Send to AI. **Add inventory** opens Cameras and Input inventory; separate navigation actions open either tool alone. Both consume one intake controller/draft, with unchanged IDs, photo conversion, same-item retries and scoped draft storage. The form is not mounted below the cameras.
- **Queue** (`merchant-queue`) contains the collection, section tabs, row price/approval actions and existing publication progress. Its review/identification form is mounted in Item viewer, not below the collection. Existing Queue geometry/preferences remain valid. Queue has no inline fallback even when used standalone; a host must mount its exposed `detailView` separately. New reviews and existing Shopify/channel work are distinct sections; see [QUEUE.md](QUEUE.md).
- **Item viewer** (`merchant-item-viewer`) holds the selected review/identification form or source-specific inventory editor/photos. It supports ordinary Base movement, resize, dock, minimize, close and scoped layout persistence. Inventory also no longer mounts its editor below its list. Shows inspection uses this same viewer.

Original per-field saves, review, research, return-to-input, approval, cancellation, publication, stock and history actions remain in their owning controllers. Hover/selection are not permission to run them. Publication progress remains in Queue; no blocking publication confirmation is added.

## Hover, selection and drafts

The owner clarified: hover information overlays the current view; information/edits remain cached; clicking another item asks about saving the current item's changes. Collection inspection intent waits 300ms and cancels on passing/leaving/scrolling. Focus-visible row actions provide keyboard inspection; native editable table fields do not trigger it. Touch retains explicit Open/Review activation.

The overlay reads explicit item fields and an on-demand scoped thumbnail. It uses the existing in-memory read cache, authoritative workspace binding, abort/stale-response guards and object-URL disposal. Moving from a row into the viewer keeps it available across a short pointer bridge; leaving, Close preview or Escape restores the current editor. An unrelated hidden panel cannot dismiss another collection's preview. Hover preserves existing focus/caret and DOM. Overlay details/images do not load when rows merely mount.

If the current item has edits and the seller clicks another item/view, the native dialog offers **Save changes and switch**, **Keep draft and switch**, and **Stay on this item**. Save invokes the current editor's existing explicit commit(s) and switches only after success. Validation, version conflicts, rejected or uncertain writes keep the dialog/current draft available. Keep draft switches without writing; revisiting restores that item's fields, optimistic versions and retry state. Stay changes nothing. Identification Save stores feedback only; it does not invoke AI. Pending writes block another selection request.

Draft caches are session-only. Inventory editor instances are retained per stable item ID; Queue retains per-item review/identification drafts. They are not stored in panel settings or general browser persistence. Sign-out, expiry, workspace changes and disposal clear context, cached forms, overlay requests/resources and pending dialogs. Read-cache invalidation and backend write preflight remain authoritative; cached drafts never silently acquire a newer source version. Explicit refresh retains its existing discard/refresh behavior for the active editor.

Sending an input item queues the last-sent reference. It does not steal entry focus or trigger a switch dialog. Opening Queue explicitly resolves that reference, including when Queue was already visible.

## Implementation and reuse

`merchant/item-context.js` owns the scoped selected ID/kind and invalidates late selection callbacks. It owns no DOM, credentials or writes. `merchant/item-viewer.js` caches existing inventory editor instances, not a second inventory source. `merchant/workspace.js` binds selection, hover, the save-switch dialog, editors and scope lifecycle.

`createQueueView` accepts optional `detailHost`, `detailFeedback`, `onInspect` and `onInspectEnd`; default standalone composition remains supported. It exposes `showItem`, `showPending`, `openItem(id,{defer})`, `saveEdits`, `isDirty` and `isBusy`. `createIntakeView` accepts optional `formHost`, retaining its default standalone form/camera composition. `createInventoryEditor.saveEdits()` validates and serially applies only dirty forms through their original source-specific commit/version/retry rules; no bulk-write API is added.

Reusable `itemCollection` adds optional `onInspect(id,{reason:'hover'|'focus'})` and `onInspectEnd(id|null,{reason})`, independent of `onActivate` and `renderPreview`. It knows no business meaning and never requests data itself. The existing extension example demonstrates inspection callbacks; no atom/baseline registry entry or dependency was added.

Verification: `tests/item-context.test.mjs`, existing Node/import-boundary suites and desktop/mobile workflow, inventory, queue, Shows, account and collection harnesses. Cases cover separate ownership, mounted input continuity, deferred inspection/cancellation, no duplicate popup, hover without writing/focus loss, preview ownership, all switch choices, rejected saves, cached form identity and original publication/retry behavior. Provider/AI/write responses in these browser fixtures are synthetic; no actual owner approval/publication is performed by this change.

## Compact single-screen composition

The trigger is an explicit **Tools → Compact workspace** (also in Panel settings), or a first-run scope without a saved arrangement. Expected result: a screen-height desktop workspace with a separate active collection and Item viewer. At 1280px and wider, Cameras and Input inventory share the left lane, collections use the middle lane and the viewer stays right. At 800–1279px, entry tools and collections share the left working lane; opening one raises it, with the viewer independent on the right. Below 800px, ordinary Base stacking retains reachability rather than squeezing desktop columns onto a phone.

The compact header retains Add inventory, Queue, Inventory and Shows; Tools holds secondary launchers. The viewer identifies its selected item and mode. Review leads with title, price, condition, weight, size and description. Private notes/AI feedback, publication options, observed tests and research use native disclosures. Invalid hidden fields reveal their containing section before native validation. Open disclosure state remains associated with each review draft.

Invariants: saved arrangements override first-run defaults; refresh never forces a reflow. Explicit Compact workspace changes only panel geometry/visibility and retains mounted controls, item drafts, input captures, versions and currently open sources. Unrelated tools and logical groups remain intact. Pinned or position-locked/attached work panels reject the entire reflow with visible feedback. No account, backend, publishing or reusable panel semantics change. Application geometry lives in `merchant/workspace-settings.js`, composition in `merchant/workspace.js`, and compact presentation in `merchant/workspace.css`.
