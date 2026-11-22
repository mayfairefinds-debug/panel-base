# Real, Fake, or Who Knows? — Merchant Studio foundation

Status: pure episode model and tests on a feature branch; not yet mounted into the Merchant UI, not connected to OBS, and not deployed.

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
5. Design a loopback-only local OBS data endpoint for live overlays, with a separate editing UI and read-only presentation projection. Do not rely on localStorage/BroadcastChannel to synchronize an ordinary browser with OBS's separate browser profile.
6. Add polling reveal controls, evidence comparison and explicit before/after assessment snapshots. Never synthesize prices or represent AI research as certified appraisal.
7. Provide tests: model validation, scoped persistence, OBS reconnect, offline operation, recording/camera continuity and unauthorized reads.
8. Update docs/STATUS.md after the implementation and observed validation results.

## Model API (implemented)

`dist/merchant/investigation-episode.js` exports `newInvestigation`, `setStage`, `recordTest`, `addClipMarker`, `evidenceCounts`, `episodeOverlay`, `INVESTIGATION_STAGES`, and `TEST_CATALOG`.

The overlay projection intentionally contains presentation data only; later integration must explicitly control when poll results and private assessments become visible. This model is not wired to account data or OBS yet.
