# Existing intake → GPT → review workflow

Inherits [PANELBASE.md](../PANELBASE.md) and [MERCHANTS-SQUARE.md](MERCHANTS-SQUARE.md). Host-specific rules and dated evidence below do not impose a universal account, service or commerce requirement, or authorize provider operations.

SEO handoff (2026-11-19): retain the existing AI research/description process. Derive new-product search metadata after final review and public evidence filtering, through the shared core generator; this adds no AI call. The full review's search preview is read-only, exact-version/workspace bound and rejects late draft responses. Existing-product suggestions use saved Shopify content and require explicit metadata-only Apply with provider timestamps. Detailed contracts and activation limits: [SEO.md](SEO.md#product-checker-workflow-integration).

Current composition: Cameras and Input inventory are independent panels using the same original intake source. Queue contains the list and publication progress; its review/identification form lives in the shared Item viewer. Hover overlays read-only information; clicking another item offers Save changes / Keep draft / Stay. Existing Send/retry/return/review/approval semantics below remain. Read [ITEM-VIEWER.md](ITEM-VIEWER.md).

This is a migration of the working Right2Inv workflow, not a new provider, prompt or form-design exercise. Read the source documentation and implementation before asking the owner to repeat existing behavior. Current source references:

- `/home/finds/Downloads/Right2Inv-Prod/README.md`
- `docs/verification/simple-intake-2026-11-09.md` and `form-customization-save-2026-11-09.md` under that source project
- `backend/RESEARCH-PLAN.md` there
- `src/app.jsx` (`send`, `returnItem`), `domain.mjs`, `server.mjs`, `preferences.mjs` and `src/item-types.js`

The owner clarified that stamps are jewelry hallmarks. Preferences belong to each user; a company's defaults precede personal overrides. A tab may select a category independently of its display name. The existing explicit action is **Send to AI**; GPT fills the remaining fields through the already working research process. Do not substitute automatic calls, a generic editor or a newly chosen provider/model.

## Owning layers and invariants

Application composition remains outside the reusable kit. `dist/merchant/intake-view.js` and `queue-view.js` compose existing Base controls/panels; no atom, original 194-entry registry or application framework dependency was added. Original business rules, normalization, camera/JPEG helpers and working-item helpers are retained under `dist/merchant/legacy/`. Original source provenance and deliberate adaptations are in `migration/workflow-source.json`.

`intake-source.js` owns the working item, scoped local persistence and send sequence. `platform/workflow.js` binds each request to the current in-memory access token and explicit workspace. `server/merchant/router.mjs` adapts the original handlers, revalidating the token with Supabase Auth and querying authoritative membership on every operation. It runs at `/api/merchant/` in the existing local preview. No old configuration, DPAPI file, password or remembered session was copied. Browser and server still do not persist authentication tokens.

Preferences, intake, queue/item reads, explicit review saves, photo upload/order, research, organizer/private edits and pricing-history reads are mounted. Shopify browsing, edits and publication use the separate Base connector route described in [INVENTORY.md](INVENTORY.md). Billing and unrelated donor endpoints remain unmounted. Source projects and source data are unchanged.

## Forms and capture

The user's original personal preference row is restored through its explicit identity mapping. Auto and user-created tabs retain their individual `entryFields`; predefined item-type tabs are not forced into the interface. Paid each and measured weight remain essential controls. Optional controls include exact stamp, notes, magnet/material tests, measurements, quantity and storage. Customization uses six-choice pages and verifies the server retained the exact tab/category/field choices before closing successfully.

Category defaults to the custom tab name for compatibility; a category selector can set it independently when creating/customizing a tab. New captures record `inspection_results.intake_form_id` so returning an item restores the correct form even when two tab names share a category. Old records without that identity use an unambiguous matching enabled category, otherwise Auto; private facts remain intact rather than guessing a form.

Personal preferences remain keyed by `(user_id,workspace_id)` as in the source. Effective settings resolve company defaults, then personal values, then the original normalizer's application defaults. `workspace_preferences` provides member reads and owner/admin writes; a company-default administration screen is not yet provided. The present customizer saves personal settings only.

Existing camera/file conversion is retained: JPEG captures plus smaller AI copies, up to ten photos, with the first four labeled for AI. This is the original program's capture/import conversion convention, not a promise to retain a separately imported PNG file's raw bytes. Previously imported storage objects remain untouched and byte-verified. Intake starts with one 150px square camera tile. A + action adds tiles to the right, up to the existing three-camera settings capacity. Tiles stay on one centered row, with horizontal scrolling when the panel is narrower than the row; they never wrap. Device/zoom controls use each tile’s settings dialog/popover, keeping the main row compact. Added slots stay for the current signed-in scope and reset to one after reconnect/sign-out; saved device and zoom choices are retained. Adding a tile never requests hardware. Device access requires explicit Enable; hiding/closing/minimizing intake, hiding the page, switching workspaces, signing out or disposing stops tracks and cancels late permissions. Cameras can remain enabled between successive items within that explicitly enabled scope. Image processing finishes before Send is enabled.

Working drafts, including photos, use the original `mayfaire-lite` IndexedDB database and `${userId}:${workspaceId}` key convention. Writes are serialized; a subsequent connection waits for pending writes before loading. Only the explicitly edited/returned working item is durable. Fetched inventory, queue/review drafts, object URLs, sessions and credentials are not saved. A different account/workspace cannot repopulate a view from a late response. Account-keyed origin-bound drafts on another port/computer still need an explicit export/import; they are not inferred from old device IDs.

## Exact send and return sequence

1. Validate using the existing intake rules. Freeze and persist the working item with its original item/photo IDs and a stable photo-order request ID.
2. Call the existing intake handler. On a retry, resume that same item; do not create a second record.
3. Upload each unsaved original and its first-four AI copy using the existing workspace/item/photo paths. Existing saved photos are retained and cannot be removed from the returned draft.
4. Commit photo order with the database version/request-ID RPC. Retrying the same request returns its recorded version; stale/conflicting changes fail.
5. Invoke `research-inventory-item` with the existing item/version/retry payload. No research is invoked merely by opening, refreshing or inspecting records.
6. Once accepted, persist a new working item. Keep reusable cost/quantity/bin and tab preferences; clear measured weight, magnet/material tests, stamps and other product-specific facts.
7. Queue & review uses the shared searchable collection. Edit row price and see gain over purchase cost before fees, choose Review for full details, or Approve to publish through the existing Shopify connector with a non-blocking bottom progress strip. Row price edits save through Approve; stale versions keep the draft. Approve is the publication authorization; the destination/version checks run automatically. Cancel is available during a short grace period and preparation, before dispatch. Existing backend checks remain. Review the title, description, condition, suggested price and evidence in Queue & review. Unsaved edits stay local until **Save review** or **Approve & publish to Shopify** applies them. Automatic/source pricing and explicit seller prices use the retained pricing rules. **Send back to AI** is deliberate.
8. **Return to intake** uses the same saved item and photo IDs, version and facts. Replacing another working draft requires the explicit conflict choice. Private photo URLs are not stored with returned drafts; authenticated blobs load in the current session.

## Destination backend

Applied migration: `20261113031649_merchants_square_intake_research`. It restores the existing job/results/sources/usage/audit contracts, database-managed inventory versions, immutable pricing history, photo-order RPC, member inventory/photo writes and own-user preference policies. Worker-only RPCs explicitly revoke browser execution. Private history trigger functions live in `merchant_private`; no public definer endpoint was added. Company defaults use the existing owner/admin role vocabulary. The old SELECT-only foundation test is historical; the current transactional test is `supabase/tests/intake-research.sql`.

The original source `research-inventory-item` v23 and `process-research-jobs` v3 are deployed to Merchant's Corner as v1. All returned source files compare exactly with the source deployments. Their prompts, GPT Responses API calls, web-search/comparison processing and model configuration behavior are unchanged. Gateway `verify_jwt` is disabled for compatibility with the destination's modern tokens; the original research handler still validates users with Auth.getUser and checks workspace membership, while the worker requires its server-only shared secret. Anonymous live requests to both returned 401. Configuration and provenance: `supabase/config.toml`, `supabase/functions/`, `migration/research-functions.json`.

The user's 846 research results, 335 sources and one personal setting row are restored. Historical jobs, usage/billing events and rewards remain archive evidence and were not replayed. Inventory remains 144 items, 495 photo records, 706 pricing records and 955 original storage objects after migration/testing.

## Remaining live connection and acceptance

The owner added the destination's `OPENAI_API_KEY` on 2026-11-13 and its presence is confirmed without reading the value. The earlier missing-key blocker is resolved; live GPT acceptance remains unverified. The existing key remains server-side in the source project; the connected tools do not return its value for transfer. Manage it securely in the Merchant's Corner Supabase dashboard under function secrets. Do not place it in chat, browser configuration, Git or the public `dist` tree. Retain `OPENAI_MODEL` if the source installation deliberately overrides the code's existing default. No model/provider redesign or paid acceptance call was performed.

Then use the real owner account to capture one item, Send to AI, inspect the output and exercise review/return/retry and connect the Shopify credentials for inventory/publication acceptance. Shows, Studio/social and other existing application groups remain separate work. This increment is not a full Right2Inv parity or production certification. Fixtures verify selected behavior; physical cameras, actual GPT completion and external publication need separate acceptance.

API documentation checked for compatibility only: [OpenAI Responses](https://developers.openai.com/api/reference/resources/responses/methods/create), [web search](https://developers.openai.com/api/docs/guides/tools-web-search), [Supabase private downloads](https://supabase.com/docs/guides/storage/serving/downloads). No prompt, model choice, pricing rule or external account was changed by those checks.

Entry responsiveness: sending an item refreshes the shared catalog and queue, but defers opening its full review/photos while Queue is hidden. Opening Queue then opens that pending review. Unchanged queue snapshots retain controls; newer list requests supersede older replies. No AI payload, send ordering, retry identity or write authorization changes.

## Full review destinations and measured checks (2026-11-14)

Full review now exposes Publish to (account defaults, Online Store, Whatnot through Shopify, or both), auction start automatic/manual selection, manual auction start, jewelry stamps, dimensions and the original magnet-result choices. Buy It Now follows the selling-price field. Recommended checks and source research remain visible; explicit Send back to AI saves measurements before requesting the existing valuation worker. Unsaved inputs stay in the version-bound review draft. Save review commits locally; Approve saves the draft then uses the existing cancellable, non-modal publication job. No AI call happens merely from editing or saving.

`inspection_results.sales_plan.destinationsExplicit: true` records an explicitly saved per-item override. Plans without that optional marker retain current account/company publishing defaults; historical items are not rewritten. Choosing account defaults removes the marker through the review `publishingDefaults: true` input. Unrelated price/fact saves preserve an existing explicit choice, including additional saved Shopify publication IDs. Normalizers retain the marker in local and Edge validation; Edge channel policy selects explicit destinations without silently dropping disconnected selections. Publication preflight validates the selected plan; dispatch still compares its exact JSON and item version and repeats provider-side validation. No permissions, RLS, schema or credential changes are required. Whatnot destination publishing remains the existing Shopify sales-channel integration, separate from reading Whatnot shows.

The old richer comparable-quality warning algorithm and inline queue size editing remain follow-up parity work; research evidence alone does not establish completed sales or comparable quality. The new checks record observations without inferring material purity.

Queue polling has been replaced by scoped in-memory reads, acknowledged version updates and private change notifications, with bounded active-research fallback. Idle ready queues do not fetch every five seconds. Review refreshes still preserve drafts and use server versions; cache freshness never authorizes publication. See CACHE-AND-SESSION-SECURITY.md.

## Explicit approval after research failure (2026-11-14)

Following seller authorization, an `attention` item can be approved manually using a saved seller price, without retrying AI. Queue row and full-review controls label that action **Approve manually**. Saves do not claim AI completion or clear the research failure; only confirmed Shopify publication changes the item to `published`. Existing evidence, photo, price, destination, measured-weight, version and membership checks remain. See INVENTORY.md for publication leases and the audit marker. This is a new seller-requested workflow, not an inferred interpretation of the former blocked approval.

## Confidence and identification queue sections (2026-11-15)

Queue defaults to highest recorded AI confidence first, with the shared sort selector and headers exposing other orders. Missing scores sort last. The application derives a score from the newest stored identification/pricing research result, with identification preferred for equal timestamps. Fixed listing/seller audit scores, photo-only placeholder confidence and size-reading confidence are excluded; these are not calibrated probabilities or authentication claims. The existing owner research-field names/ranges were checked read-only. No model, prompt or research worker changed.

Review and Needs identification are separate session-only section filters. With no further classification choice supplied, only the explicit title “Unidentified”/“Unidentified item” selects Needs identification; an otherwise identified item in `attention` stays in Review. Search/sort remain shared loaded-record controls. Needs identification offers Identify and a compact What is this item? editor. Entering text is local; explicit Send back to AI first saves `research_feedback` against the original item/version, then calls the existing research endpoint for that same item. It does not overwrite the public title with the seller's guess, publish, change permissions or invent a new lifecycle status. Active research remains read-only. A failed/stale save preserves text and never calls AI; a subsequent research failure preserves the acknowledged version/text and requires explicit retry. Reopening Identify binds retained text to the latest known item version. Sign-out/scope change clears these drafts and rejects late replies. Full Review/Return to intake remain the existing flows.

No regular Refresh queue or Load more button remains. Scroll fetches bounded pages with one in-flight request and cursor validation; image previews remain hover-only. Failed loading offers an explicit error-only retry. The count beneath the rows reports matching/loaded items in that section, not a server-wide total. Background private notifications/cache behavior is unchanged. See COLLECTIONS.md.


Queue's 2026-11-16 correction uses original keyed row rendering, a scoped identity/version index and marketplace-route cache invalidation. Existing Shopify/channel reviews are excluded from new-item Review without rewriting their saved approval status. Review/identification always live in the separately mounted Item viewer. See [QUEUE.md](QUEUE.md) for behavior, live read-only evidence and remaining Edge deployment status.
