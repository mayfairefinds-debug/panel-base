# Right2Inv working parity

Reviewed 2026-11-14 against the preserved Right2Inv v0.33.0 README, WORKFLOW-CHECKLIST.md and PRODUCTION-HANDOFF.md under `/home/finds/Projects/merchants-square-OLD/migration/reference/right2inv/`, plus current Merchant implementation/contracts. Reference files were read only. This is a scoped comparison, not an exhaustive audit of every old source component or proof that every old release-note feature was deployed and accepted.

Current priority: fast product entry, review/approval, useful show setup and accurate shared inventory. The platform/export/React proposal is deferred. New architecture and business-model features are not prerequisites for reaching practical Right2Inv parity.

## Already present

- Accounts, confirmed-user workspace ownership, encrypted persistent sign-in and workspace-owned encrypted Shopify/Whatnot connectors. These deliberately replace the old single-install credential/session arrangement.
- Customizable category-bound intake tabs, measurements/tests/stamps/notes, cameras/file input, original/AI photo variants, ordering and same-ID upload/send retry.
- Existing research workers and pricing/evidence rules, queue, full review, explicit saves, return/resend and one-click publication through the Shopify connector.
- Preserved private inventory/photos/history, unified Shopify catalog, separate source edits, location/stock editing, tagged search, sorting, image/list views and shared item identity.
- Saved personal show plans, item moves/reordering/holds/starts/checks, estimated pricing rules, combining, CSV/caption support and Inventory-to-Show actions. Connected Whatnot event selection is an intentional user-requested addition; its creation gate supersedes old free-form Whatnot plan creation.

These are implementation facts with fixture/browser coverage. They do not establish that one real item has completed every step through actual paid research, provider publication and a show. Real photo downloads and a queue image preview were separately verified; the user also reports trying publication, which is not a recorded full-chain acceptance run.

## Practical remaining work

| Area | Gap relative to the documented old workflow | Priority |
| --- | --- | --- |
| Full review/publishing settings | Implemented per-item/account-default destination selection and automatic/manual Whatnot start controls; BIN uses the selling price. Live provider acceptance is still separate | High |
| Review context and tests | Measured stamps/dimensions/magnet/weight inputs and explicit save/resend are present. Richer comparable-quality warnings and quick row size editing remain | High after main flow |
| Stock freshness | Implemented visible 30-second shared first-page refresh, paused for edits/previews/input, extra pages and read errors; manual refresh remains | High for active show preparation |
| Show preparation convenience | User clarified that events are created in Whatnot, then selected here for adding inventory. This flow already works. Show tags and price-threshold quick-add remain undefined and deferred; automatic grouping must not create unbound events | High after entry/review |
| Live acceptance | Complete one real capture/file → Send to AI → review → approve → confirmed Shopify listing/photos/stock → selected show walkthrough, with controlled retry/error observation and no duplicate item/product | High; tests are separate evidence |
| Last sent / progress / usage | A pending last-sent review opens when Queue is shown; a separate always-available Last sent surface, ready-count badges and the old estimated API usage footer are not fully reproduced | Secondary workflow polish |
| Workspace/account settings | Business branding/assets UI, company-default administration and the old saved per-page flyout/layout preferences are incomplete in Merchant composition; Base panel capabilities and imported assets do not by themselves supply these application screens | Secondary |
| Studio | Original native browser compositor/recorder is not migrated: camera layers, text/image/logo overlays, product cards/buttons, microphone, break screen, layout presets, WebM recording/download, show links/reminders and supported chat handoffs | Last, per user's stated order |
| Adventure/feedback/admin | Old private Adventure and written feedback/Insight/admin/usage slices are not restored as operating Merchant features. Some original Insight work was itself undeployed | Separate optional parity scope |

Publishing controls and show grouping need to preserve current user-requested behavior: one-click approval, no blocking confirmation modal, compact queue with gross gain, connected event selection, one shared Inventory browser and cross-panel actions. Parity means useful capability, not copying the old UI or reintroducing old friction.

## Not existing working features that we must “bring back”

The original README explicitly describes sales ingestion/reconciliation/profit reports/live-show outcome ingestion as future work. Its sale_outcomes foundation is not a working order-sync system. Stock reduction is not sales evidence. Automatic cross-channel reservations/auction pausing were not implemented.

Original Studio was a compositor and local recorder, not direct live broadcasting. Whatnot/TikTok destination links opened external tools; they were not authenticated streams or in-app chat feeds. YouTube chat had a separately invoked supported embed. The old show list used supplied links rather than the current connected Whatnot event reader.

Automatic Whatnot sales-to-Shopify stock reconciliation, direct broadcasting and new social publishing integrations may be valuable later, but must be scoped as new capabilities, with provider/ownership/idempotency contracts. They are not blockers for matching the old app's actually documented working scope.

## Suggested sequence

1. Finish the original full-review destination/auction controls and useful recommended-test/value context, retaining fast row approval.
2. Restore the documented visible-stock refresh policy with accurate partial/stale states and draft preservation.
3. Finish quick preparation of an already-selected Whatnot event from approved eligible inventory, keeping one source of items.
4. Verify the complete real-item workflow. Treat any observed defects as concrete fixes, not a reason for another framework/platform redesign.
5. Complete small workflow/account presentation gaps, then move Studio last. Decide Adventure/feedback/admin scope separately.

No runtime, database, permissions or provider changes were made by this comparison. No test run is claimed for this documentation-only audit. Consult STATUS.md for the latest runtime verification rather than historical milestone notes or the old reference's production-readiness disclaimers.
