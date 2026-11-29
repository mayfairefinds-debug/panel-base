# Merchant Queue

Inherits [PANELBASE.md](../PANELBASE.md) and [MERCHANTS-SQUARE.md](MERCHANTS-SQUARE.md). The specialized behavior below applies to this capability or host, not to every PanelBase installation.

Trigger: open Queue, inspect/hover an item, save a proposed price/review, or explicitly approve it. Queue is a compact application list; its separate Item viewer owns all review/identification forms. `createQueueView().detailView` must be mounted by a standalone host. There is no inline-editor fallback beneath Queue. Saved panel arrangements retain their identities and geometry.

## Sections and existing listings

- **Review** contains new identified work, including research failures eligible for explicit manual approval.
- **Needs identification** retains the explicit Unidentified/Unidentified item rule. A generic research failure does not infer missing identity.
- **Already in Shopify** contains items with saved Shopify product/variant mappings or the existing explicit pending channel-reapproval marker. Rows say whether they need channel approval or a saved-status check. They are excluded from new-item reviews. Counts describe loaded records only.

A mapped item without the channel-reapproval marker cannot be approved as a new product from Queue. A pending channel review uses the existing channel-only publication path and preserves its listing identity, prices, stock, original captures and history. Moving a row between these presentation sections does not change its database status, grant approval, mark channels published or delete an item. Hover remains read-only, scoped, and preserves the selected editor and focus; click uses the existing save/keep/stay decision.

## Approval feedback and completion

Clicking Approve immediately marks that row busy and shows native loading progress beside its item title, including compact phone layouts where action buttons use a popover. The button is disabled while preparation/publication runs. After a confirmed publication response, the Queue always records its publication fence and removes the row, independently of an optional stale item snapshot. A rejected or unconfirmed publication retains the row and shows the failure beside that item; no automatic retry occurs. The existing aggregate publication strip remains available. Success remains confirmed if display metadata is absent or a view-refresh callback fails; the status requests a refresh instead of reporting the provider operation as failed.

## Owners and diff contract

`merchant/queue-index.js` retains session-only identities, latest acknowledged versions and publication/removal fences. Overlapping pages deduplicate by item ID. Older page/delta results cannot overwrite newer saved fields or resurrect a confirmed publication. A later explicit server revision can legitimately return an item for channel review. Disconnect clears the index and fences.

`merchant/queue-list.js` is original application code using the existing native controls, field search, numeric sorting and preview component. It keeps keyed table rows. An unchanged row retains its controls; an unrelated diff preserves the exact focused price input, value and selection. A changed row patches surrounding cells without detaching its active price field. Price inputs are drafts until explicit review/approval; existing stale-version checks still authorize writes. The list preserves scroll, provides bounded incremental pages/error-only explicit retry, and uses the existing narrow-panel action popover. No eager images, camera requests, AI, polling or provider writes are added. Error/progress feedback is bounded and non-modal.

`merchant/platform/read-cache.js` invalidates Queue, organizer and affected item detail after successful marketplace publication, not just the former Shopify-specific route. An in-flight read from before the mutation revalidates under the existing bounded retry contract. The host includes the confirmed saved item in its publication response when a follow-up read succeeds; failure of that read does not turn confirmed provider success into a reported failure. `queue-view.js` also retains its publication fence when that optional item snapshot is unavailable.

The HTTP Queue/full-review responses now include their existing saved product/variant mapping, bound to the authorized workspace. This is additive metadata, not a new catalog import or permission change. Individual item edits, photos, drafts, prices and review versions retain their existing ownership.

## Shopify identity recovery

The deployed `create-shopify-draft` safeguard reads a saved mapping before trying tag-based recovery. A known product is retrieved by its saved ID and its saved variant is preserved. A missing/archived/mismatched saved listing stops for review without creating a replacement. An unmapped item still recovers by its unique identifying tag; multiple tag matches stop rather than choosing one. These are pre-creation checks inside the existing publish lease, not image-based auto-merging. Shopify stores with more than 100 variants on a mapped product may need expanded read pagination before a variant outside that bounded recovery read can be validated; the handler fails closed.

The user authorized deployment, and this safeguard is live as `create-shopify-draft` **version 17**, ACTIVE, deployed **2026-11-16 22:34:41 UTC**. The deployment changed only its entrypoint and added the identity helper; all 13 pre-existing support files were retained byte-for-byte from live version 16. The pending commercial/OAuth shared code was excluded. No migration, data cleanup, billing activation or real publication was part of this deployment.

## Read-only investigation on 2026-11-16

Live Queue read: 126 unique IDs, classified as 43 Review, 7 Needs identification, 76 Already in Shopify. All 76 existing-listing rows have saved links and the original channel-reapproval flag. The current Shopify read returned 81 unique variants, with no repeated variant IDs, SKUs or product titles. Saved mappings also have no repeated variant identity. Two private items share a normalized listing title, but have different IDs, SKUs and captures; equal titles are not sufficient to merge.

Compared 466 preserved original photos and 81 Shopify featured images read from the Shopify CDN. No byte-identical duplicate original captures or exact cross-source image hashes were found. Shopify image transformations prevent byte equality from being a reliable cross-source test. A local 64-bit grayscale difference-hash comparison produced 85 low-distance candidates: 81 correspond to the saved mappings; four also resemble another distinct earring photograph. Visual inspection of those four items confirmed different earrings photographed on the same setup. These perceptual candidates are evidence for inspection, never automatic identity/merge/delete authority. No permanent image-recognition service or checksum backfill is introduced. Private evidence is under `.local/duplicate-audit/`, outside the served assets. No live inventory, listing, price, stock or history was changed by this investigation.

## Verification

Node contracts: `merchant-queue-index.test.mjs`, `merchant-cache.test.mjs`, `shopify-product-identity.test.mjs`, existing publication, workflow, marketplace and router tests. Browser contracts: Queue 13, workflow 21, inventory 22, compact workspace 8 at 1440×1000 and 390×844. These include exact focused-node retention, drafts, no inline forms, section routing, publication removal/stale delta rejection, narrow flyout actions, scrolling/retry and original save-before-research behavior. Business writes are synthetic. Two authored Shopify recovery queries validated against official Admin 2026-10; no real publication/retry/deletion was performed. Edge TypeScript syntax is not deployed Deno/provider acceptance.


## Deployed verification

Readback matched all 15 candidate source files exactly. The platform built and activated version 17. Independent live probes returned 401 for an anonymous request and 409 for an authenticated stale item version, before Shopify dispatch. The local Queue endpoint returned 200 with 50 unique IDs in its first bounded page. A read-only database check retained 144 items and 90 mappings with the previously observed status counts; the commercial schema remains unapplied. Identity/cache/Queue regression tests passed 13/13 immediately before deployment. Real create/resume/channel/stock operations were deliberately not invoked; provider-side recovery is supported by the tested identity helper and deployed-source verification, not claimed as a new live publication acceptance test. Private source snapshots, hashes and probe evidence are under `.local/duplicate-audit/`.
