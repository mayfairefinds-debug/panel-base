# Real, Fake, or Who Knows? — Merchant Studio foundation

Status: a local Studio panel and OBS Browser Source feed are implemented on a draft feature branch; not merged, locally acceptance-tested, or deployed. Studio drafts remain browser-local, while the on-screen presentation feed is in the loopback Node server's memory.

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

The overlay projection intentionally contains presentation data only; later integration must explicitly control when poll results and private assessments become visible. This model is not wired to account data or OBS yet.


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

