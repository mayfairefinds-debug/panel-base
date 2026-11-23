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
