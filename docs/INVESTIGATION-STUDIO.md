# Real, Fake, or Who Knows? — Merchant Studio foundation

**Current status (November 2026):** Separate workspace-scoped Supabase Investigations flyout, private Host Desk and visual Studio overlay canvas exist on a draft branch. A local OBS Browser Source receives presentation-only data. The branch is not merged/deployed or fully acceptance-tested. This document retains earlier design history below; for current specifications see [show master](REAL-FAKE-WHO-KNOWS-SHOW-MASTER.md), [host desk](SHOW-HOST-DESK.md), [asset inventory](SHOW-GRAPHICS-ASSETS.md), and [document audit](SHOW-DOCUMENT-AUDIT.md).

## Ownership

- Panel Base: generic panel layout, editing atoms and browser information presentation.
- Merchant's Square: investigation templates, item references, test observations, poll reveals and studio state.
- Existing Merchant Shows: Whatnot/eBay running orders and inventory allocations. **Do not repurpose or overwrite their pricing or sessions.**
- OBS: camera capture and compositing; a later local browser overlay reads a restricted presentation projection, not private account records.

## Eight-stage host flow

1. Who I am — brief jewelry maker/researcher introduction; no gemologist certification claim.
2. What we do — observe, test, learn; avoid declaring an expert wrong.
3. Today's mystery — object, claim, history, initial AI identification/estimate and hidden audience prediction.
4. Today's testing lineup — show applicable labeled tools and what each measures.
5. Run and record — show readings and record observations independently of interpretation.
6. Evidence review — support / contradict / inconclusive apply only to named hypotheses.
7. What did we learn? — compare before and after with sourced assessment and honest uncertainty.
8. Poll and next — reveal audience predictions, request reasoning in comments, tease the next item.

## Initial available kit

Loupe, scale, neodymium magnet, possible UV lamp, possible known gems/metal, uncertain diamond tester, acid tests. Confirm working/reference items before trusting an instrument. UV response and non-attraction to a magnet are not proof of identity; acids may damage items and pose hazards.

## Four OBS scene concepts

- Mystery: intro, reveal, prediction poll.
- Bench: overhead/close-up camera dominant with live test lower-third.
- Evidence: evidence board and before/after AI assessments.
- Verdict: results, poll reveal and next-item teaser.

The output should be lightweight, transparent 1920×1080 graphics with a 9:16-safe center region for short-video crops. Prefer cuts/fades, minimal animation and a single live browser panel per scene.

## Follow-on integration work

1. Inspect live Merchant composition and shared panel contracts; add a **Studio** panel separately from **Shows**.
2. Add account/workspace-scoped episode persistence with migration and RLS if multi-device editing is required. Do not persist private inventory or assessments in public/static assets.
3. Connect selected inventory item to an episode by stable item ID; retain a user-editable draft with 8 stages, test notes, source links and clip markers.
4. Offer one-click templates for ring, necklace, bracelet, brooch, loose stone and other.
5. Implemented: loopback-only local OBS JSON endpoint at `/merchant/studio-live`, with writes restricted to same-origin requests and a whitelisted read-only projection. OBS uses `/merchant/studio-overlay.html` as a Browser Source and polls twice a second. No localStorage/BroadcastChannel dependency across browser profiles.
6. Add polling reveal controls, evidence comparison and explicit before/after assessment snapshots. Never synthesize prices or represent AI research as certified appraisal.
7. Provide tests: model validation, scoped persistence, OBS reconnect, offline operation, recording/camera continuity and unauthorized reads.
8. Update docs/STATUS.md after the implementation and observed validation results.

## Model API (implemented)

`dist/merchant/investigation-episode.js` exports `newInvestigation`, `setStage`, `recordTest`, `addClipMarker`, `evidenceCounts`, `episodeOverlay`, `INVESTIGATION_STAGES`, and `TEST_CATALOG`.

The overlay projection intentionally contains presentation data only; later integration must explicitly control when poll results and private assessments become visible. This model is now used by the workspace-scoped UI and local OBS bridge; the remainder of this file contains historical notes.


## Local setup and current limits

Run `npm run start:merchant`, then open the Merchant Studio panel. In OBS add a **Browser Source** with URL `http://127.0.0.1:4173/merchant/studio-overlay.html`, size 1920×1080, placed above the camera sources. The page is transparent and refreshes its presentation data every 500 ms. Studio saves drafts locally on the regular browser; it sends presentation-only updates to the same local server. The feed is in memory, resets on server restart, clears on sign-out/workspace change, and intentionally does not replicate private notes, full assessments, credentials or inventory. Hosted deployment has the endpoint disabled when `MERCHANT_PUBLIC_ORIGIN` is set. OBS's browser must be able to reach the local server on the recording PC. No automatic OBS scene changes, camera control or remote/mobile synchronization are provided.

Run `node --test tests/investigation-episode.test.mjs tests/studio-bridge.test.mjs` and the repository's existing check/tests and relevant browser checks. They have not been executed through GitHub connector tools.

## Studio UI — current branch

The application now separates **Prepare** from **Recording desk** rather than forcing all 8 stages into one giant edit form.

1. Create a single mystery by number, jewelry type, and title.
2. Prepare with three small steps: item/claim/private notes, testing lineup, initial assessment.
3. Open Recording desk: large host cue, previous/next stage, optional stage jump, and only the relevant test/comparison/poll controls.
4. Save a test: the active result panel updates in OBS automatically. Observation and hypothesis remain distinct.
5. At Stage 7 show before/after; at Stage 8 show poll graphics. The poll does **not** collect votes; it only hides or enables the audience-prediction presentation.
6. Mark useful clips with manually entered recording time. Studio does not start/stop recording, switch OBS scenes, or read an OBS clock.

Display behavior: stages 1–3 use the mystery layout; 4–5 use bench; 6–7 evidence; 8 verdict. This changes which transparent panels are shown, not the OBS scene itself. For camera changes, OBS remains in charge.

Current limitations: One browser-local draft per workspace (creating another replaces it after confirmation), no cross-device sync, no inventory picker, no captured vote totals, and no guaranteed persistence of the in-memory OBS feed after restart. On live/published hosts the overlay endpoint is disabled. Run actual camera/OBS acceptance before merging.

## Episode library

Studio stores multiple locally saved episode drafts per signed-in user/workspace (up to 250 loaded from the browser). The selector switches episodes, and **Create another mystery** opens a fresh template without deleting the earlier one. A previous one-draft local save is read as a legacy fallback. This is browser-local and does not yet synchronize across devices or save to Supabase. Because draft records may contain personal preparation notes, the OBS bridge receives only the stage-specific allowlisted presentation fields. No automatic external publication or product pricing updates occur.

## Studio entry and navigation (no forced creation)

Opening Studio now lands on **Overview**, regardless of whether any episodes have been created. The global Studio tabs are Overview, Investigations, Templates, OBS & Preview, and Settings. Existing-episode-specific Prepare and Recording desk tabs appear once an episode is selected. Creating a mystery is a voluntary action available from Overview or Investigations.

- Overview summarizes the selected episode and gives clear links to exploration.
- Investigations lists locally saved episodes with Select, Prepare and Recording desk actions.
- Templates shows the equipment lineup for each supported jewelry type without saving a draft.
- OBS & Preview embeds the current local display and offers a copyable Browser Source URL; it does not create a show or switch OBS scenes.
- Settings provides persistent browser-local Recording Desk options: show/hide the host cue and full evidence recap. Connection information and honest unavailable-feature notices also live here.
- Create investigation is a separate optional screen with Cancel.

Acceptance checks: opening Studio with an empty workspace must display Overview without asking to create anything; all four exploration areas remain navigable; changing preferences should persist after reload; preview should not force a new episode; existing episode controls remain reachable; switching workspaces must isolate episodes and preferences.


## Current architecture — separate dockable panels (supersedes earlier combined wizard)

- **Investigations** (`merchant-investigations`): left PanelBase flyout, resize/pin/dock with the native PanelBase controls. Its searchable, sortable list includes a bottom **+ New investigation** and **+ From template**. An investigation includes item background, claims, testing lineup, notes, assessments and stage. **Save as template** makes a reusable, workspace-scoped Supabase record; using one resets test results and the final assessment.
- **Studio · Production** (`merchant-investigation-studio`): the main panel opens straight to a 16:9 OBS overlay preview and control surface. Branding/title/info-panel visibility toggles, graphic layout override, Copy OBS URL, and current stage controls are here. There is no forced show-creation flow.
- **Host information** (`merchant-host-information`): separate right PanelBase flyout for speaking cues, private notes, current test observations and before/after evidence. Future transcript tools belong in this side panel, not the production preview. Current transcripts are *not* captured automatically.
- **Shows**: original Whatnot/eBay running-order planning remains entirely separate.

## Supabase persistence

Merchant's Corner stores investigation records in `public.studio_investigations`, created by applied migration `20261123014107_studio_investigations_library.sql`. Additional applied migration `20261123014422_studio_investigation_protect_scope.sql` prevents direct authenticated client updates to ownership and workspace columns. Workspace-member RLS covers SELECT, INSERT, UPDATE and DELETE, and the Merchant backend routes `GET/POST/PUT/DELETE /api/merchant/studio/investigations` through the authenticated session and workspace authorization. No direct public table API is exposed to anonymous visitors.

The former browser-local wizard is no longer mounted. Existing browser drafts are **not automatically migrated to Supabase**; users should preserve any important old drafts for manual import. This matters if someone tested the previous draft UI before switching branches.

The local OBS overlay remains an in-memory, bounded presentation-only bridge, not an authoritative record. Studio sends an allowlisted projection derived from the selected Supabase investigation. It does not transmit raw private notes, full episode contents, credentials or inventory data.

## Acceptance checks needed on user's computer

1. Studio opens its preview without an investigation.
2. Investigations opens as a left flyout and can be pinned open with PanelBase's existing pin/dock controls; Host information opens separately on the right.
3. Create, save, reload, search, sort, save as template and create from template. Test results should not be copied into fresh episodes.
4. Open an episode, edit an assessment or test in a side panel and confirm it persists after browser refresh and is visible in a second authenticated session.
5. Stage and graphic-display toggles update the OBS Browser Source. Verify stage differences and settings persistence.
6. Verify signed-out and second-workspace users cannot access the first workspace's investigations.
7. Run `npm run check`, `npm test` and browser interaction checks on the feature branch, then evaluate any regressions before merging.


## Visual overlay editor — PanelBase-style canvas

The Studio main panel is now a three-part editor, **not a scrolling setup page**:

- **Left palette:** draggable live widgets (MayFaire brand, stage, mystery number, item title, active test, evidence, poll, before/after, free text, decoration).
- **Middle canvas:** exact 1920×1080 logical coordinate system, scaled responsively in the editor. Drag elements into place, drag the lower-right handle to resize, use arrow keys for fine positioning, select elements directly.
- **Right inspector:** properties of selected widget: X/Y, width/height, visibility, custom label text, layer depth, duplicate and delete.
- **Top tabs:** four separately designed visual graphic scenes: Mystery, Bench, Evidence and Verdict. These are OBS overlay *layouts*, not OBS scene-collection controls. Each retains its own element positions.
- **Bottom:** Reset current scene and Push live.

The transparent OBS browser source now renders the same element layout from the saved scene, using text-only fields from a presentation projection. The legacy fixed overlay remains as a fallback when no layout has been pushed. Opening Studio without a selected investigation shows the layout editor and standby fields.

### Persistence and scope

Layouts are cached immediately in localStorage and asynchronously saved per workspace to Supabase via authenticated `GET/PUT /api/merchant/studio/layout`. The backend validates geometry and restricts writes to members of the active workspace. The migration `20261123015623_studio_overlay_workspace_layouts.sql` has been applied and is committed to this branch. Reloading loads the server's saved layout when present, falling back to the local cache if offline. This initial implementation uses last-write-wins for simultaneous editors in one workspace; it does **not** offer collaborative presence/conflict resolution yet.

### Not built yet

Actual OBS WebSocket scene switching, file/image uploads, uploaded logo assets, audio mixing, transitions/animation, stream event alerts, embedding video in the browser source, and transcript automation are not part of this commit. The composition still runs above ordinary OBS camera sources.

### Required local validation

- `npm run check`, `npm test`, and `node --test tests/studio-layout.test.mjs tests/studio-bridge.test.mjs`
- Open Studio with no selected episode and verify palette and canvas visible.
- Drag a widget from the palette, move, resize, modify properties, show/hide, duplicate, re-layer and delete.
- Switch all four scenes; verify independent layouts and OBS browser-source refresh.
- Reload page, confirm persistence in Supabase, then sign in on a second device and verify same workspace scene data.
- Check different-workspace isolation and sign-out clears private drafts and editor state.

## Current editor interaction — context menu and expandable layers (supersedes prior palette/inspector)

Studio now shows the current scene selector, a **left Layers list**, and the editable canvas. The former add-element palette, properties column, and action/footer toolbars have been removed.

- Use **+ Add layer…** once at the top of the Layers list to choose an element type.
- Each existing layer is a native expandable `<details>` row: opening its caret shows only its relevant inline settings (visibility, brand/text where supported, X/Y/W/H).
- Right-click a widget for edit, duplicate, show/hide, layer order or delete. Right-click empty canvas space to add an element at that position, access relevant shortcuts or reset the current graphic scene.
- Click and drag a widget to move it; drag its bottom-right corner to resize; arrow keys move it in small increments and Shift+arrows in larger increments. Keyboard users can use Shift+F10 to open the context menu and Delete on a focused widget.
- Menus close on outside pointer-down or Escape.
- Canvas changes still update the local OBS Browser Source and are debounced to the signed-in Supabase workspace layout.

This is intentionally a low-control-density interface. Any future logo, animation or media-widget settings should live in their corresponding expanded layer rather than in a new long configuration form.
