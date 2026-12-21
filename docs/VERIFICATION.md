# Verification

Inherits [PANELBASE.md](../PANELBASE.md) and [AGENTS.md](../AGENTS.md). Owns verification procedures and scoped acceptance; dated results are evidence, not current task authority. Current architecture receipts are in [SYSTEM-CONSOLIDATION.md](SYSTEM-CONSOLIDATION.md).

The consolidated general browser runner uses separate contexts for independent scenario groups, reports aggregate failures, and saves failure screenshots. The verified run uses reduced motion; normal-motion and real device/provider acceptance remain separate. Run all affected checks; do not bypass a failure to reach later groups.

UC-16: `node --test tests/record-comparison.test.mjs tests/reference-comparison.test.mjs tests/layers.test.mjs tests/embed.test.mjs` verifies mapped typed equality/date/dimensions, own-property projection, source/contract preservation and addon roundtrip. Existing library checks exercise actual filtering/selects/table/images/disposal. `EMBED_COMPARISON_ONLY=1 npm run verify:embed` selects its native development slice; full `npm run verify:embed` remains required and retains prior checks. Existing extracted Base verifier covers all library/panel/notes/input regressions. Results: SPINE.md.


UC-15: `node --test tests/collection-builder.test.mjs` covers pure draft/total/constraint logic and existing record/addon roundtrip. Existing library-checks adds draft/history/Apply/stale/abort/disposal cases; existing extracted-addon runner adds native catalog/draft drag, quantity/order, Undo/Redo/Apply, phone touch, separate/unknown totals, constraints and panel continuity. `EMBED_BUILDER_ONLY=1 npm run verify:embed` selects those cases within the same development runner; full `npm run verify:embed` remains required. `npm run verify:package` retains all Base/library/panel/group/notes/input checks. Exact receipts: SPINE.md.


UC-09: `node --test tests/list-matching.test.mjs` verifies exact identity/configured fields, quantity aggregation, ambiguity/unmatched/suggestion separation, bounds and existing record/addon roundtrip. Existing `npm run verify:embed` exercises three-domain matching at desktop/phone sizes, stale drafts and native keyboard Match action while retaining prior image/completion/addon checks. `npm run verify:package` includes review snapshot/disposal in library-checks.html. UC-18 is implemented under PANEL-OWNERSHIP.md: pure geometry tests, owner-manifest validation, existing panel-tools fixture/native Chrome driver and extracted-addon owner/lifecycle scenarios. UC-15–17 reuse audits are in CAPABILITY-AUDIT-COLLECTION-TOOLS.md; the implementations and subsequent acceptance receipts are routed through CAPABILITY-QUEUE and SPINE. Exact results: SPINE.md.

Product SEO: `node --test tests/product-seo.test.mjs`; browser `BASE_CHECK_ONLY=1 BASE_CHECK_SIZES=390x844 BASE_CHECK_PATHS=merchant-seo-checks.html,merchant-queue-checks.html,merchant-workflow-checks.html,merchant-inventory-checks.html node scripts/merchant-browser-check.mjs` (repeat at 1440x1000). New-item drafts, late preview responses, saved-description dependency, custom SEO preservation, explicit metadata-only Apply and stale-save draft retention use synthetic provider responses. This does not modify the owner's catalog or establish live write acceptance. `node scripts/prepare-product-seo.mjs` stages narrow changes from connected live snapshots; it does not deploy.

Portable SEO: `node --test tests/site-seo.test.mjs tests/distribution.test.mjs tests/cloudflare-release.test.mjs tests/programs.test.mjs`. Optional `node scripts/seo-browser-check.mjs` builds/extracts an actual starter, verifies it before customization, runs the packaged preview/Apply commands in a temporary directory and inspects static metadata at desktop/phone widths with scripts disabled/enabled. Existing page controls are exercised; no source or provider writes occur. See SEO.md and STATUS.md for context-draft scope and observed results.

## Mayfaire Fire shop

`npm run start:mayfaire` serves the independent public shop on 4176. `node scripts/mayfaire-storefront-browser-check.mjs` tests the actual owner-copy/empty-shop and desktop/phone layout, then uses clearly injected provider fixtures for gallery, unique multi-item bags, exact checkout contents, stock changes, stale selection, removal, keyboard focus and session teardown. No real cart/order/payment is created. `npm run verify:mayfaire` independently extracts the actual prepared ZIP, checks exact bytes/files and repeats browser scenarios through a subdirectory. Node tests additionally enforce cart rules, deployment selection and route isolation. [Contract](MAYFAIRE-FIRE.md). Product availability/fulfillment and Cloudflare publication are separate live checks.

## Live Base publication

`npm run publish:status` compares local working and live published release identities without changing the live site. `npm run verify:live` requires a prepared bundle and checks every deployed asset hash, MIME, revalidation/release header, root document and missing/private-path 404. `tests/cloudflare-release.test.mjs` covers upload completion/failure gates and stale/tampered live detection with labeled fixtures. Optional `BASE_URL=https://panel-base.site node scripts/product-browser-check.mjs` runs the actual live workspace scenarios in an isolated profile; the existing browser contract runner accepts the same BASE_URL. These tests create only isolated browser-local sample state, not hosted business data. Publishing and provider acceptance receipts are in [PUBLISHING.md](PUBLISHING.md) and STATUS.md.

## Standalone distribution

`npm run package:base` builds the [standalone artifacts](DISTRIBUTION.md), validates local dependencies and verifies their manifest. `tests/distribution.test.mjs` covers original bytes, private-tree exclusions, repeatability, archive extraction, corrupt/missing/extra files, symlinks, missing dependencies and root/subdirectory HTTP boundaries. Installed `unzip` provides an independent extraction check when available; the release runtime itself needs no archive utility or installed dependency.

Optional `npm run verify:package` requires installed Chrome, `unzip` and Python 3 in addition to Node. It extracts the actual starter ZIP into a temporary directory, imports that copy's own verifier/server, runs product scenarios at root and `/example` on desktop/phone, and runs library/atom/panel/notes/input/layout/group browser contracts plus the actual Notes application. A separate Python standard-library static server then runs the product scenarios again, independent of both the source host and shipped Node server. It rechecks unchanged payload bytes and removes its owned servers/extracted files. This establishes two local server implementations and non-root serving, not live Cloudflare/DNS acceptance. Captures go to ignored `.local/browser/`.

## Base product presentation

The product browser runner also opens the actual purchase panel and checks that sales remain unavailable before delivery is ready. Its injected provider fixtures exercise the real composition/adapter for product visibility/availability, loading, duplicate requests, safe checkout handoff, retry/stale-link clearing and disposal at both widths. These do not create live Shopify carts. Public connectivity is a separate read-only `npm run storefront:status`; no paid-order/download acceptance is implied. [Commerce contract](STOREFRONT.md).

With the existing Base preview running, `node scripts/product-browser-check.mjs` uses installed Chrome and Node's native WebSocket with an isolated temporary browser profile. It reviews the actual workspace at 1440×1000 and 390×844: capability/sample panels, Layout's hidden defaults, draft-before-Apply, native/whitespace validation, synchronized shared displays, retained form/draft through minimize/docking, sample reset versus durable scratchpad, themes, full-library navigation/mounting and example URLs. It performs no business/provider calls or physical-device access. Captures are saved to `.local/browser/base-product-*.png`; inspect these separately from assertions. Library mounting is not a claim that every library interaction or layout has been certified. Contract and product boundaries: [PRODUCT-DIRECTION.md](PRODUCT-DIRECTION.md).


## Marketplace routing increment (2026-11-16)

`tests/marketplaces.test.mjs` verifies explicit classification through intake/review/return, conservative historical source mapping, handmade/vintage destination rules, overrides, unavailable/disabled/unsupported operations, provider registration without manager changes, stale product/rules/connections, pre-dispatch multi-provider refusal, membership revocation and actual HTTP handoff to the original Shopify publisher. Existing publication tests now exercise the universal browser routes while retaining grace cancellation, frozen edits, exact-plan binding, duplicate-click protection, concurrent independent products and late-scope suppression.

Observed: `npm run check` passed 285 files; `npm test` passed 241 tests with one Windows-only skip and no failures. Isolated Chrome runs at 1440×1000 and 390×844 passed connectors 10, inventory 22, intake/workflow 21 and commercial 10. Run each viewport separately:

```sh
BASE_CHECK_ONLY=1 BASE_CHECK_SIZES=1440x1000 BASE_CHECK_PATHS=merchant-connections-checks.html,merchant-inventory-checks.html,merchant-workflow-checks.html,merchant-commercial-checks.html node scripts/merchant-browser-check.mjs
```

Use `BASE_CHECK_SIZES=390x844` for mobile. Connectors additionally test lazy rule reads, invalid Apply, preserving unrelated preferences, stale-editor draft retention and disconnect during a held read. Intake checks explicit handmade draft persistence with no publication on selection; original photo/retry/review flows remain covered. Final publishing-toggle labels were checked again in mobile Chrome. All provider responses are synthetic; no real stock, publication, payment, AI or account change occurs. Etsy OAuth, durable jobs and universal stock/holds remain unimplemented and unverified. [Setup and next-session handoff](ETSY-SETUP.md).

Program separation: Base runs on 4174 (`BASE_URL`) and Merchant on 4173 (`MERCHANT_URL`). Start both with `npm run start:all` for the dependency-free combined contract runner. The optional broad Base runner starts/tests Base independently and no longer requires Merchant. Historical single-host URLs below predate this split; select the owning program.

## Merchant’s Square data foundation

Current workflow checks: `tests/merchant-workflow.test.mjs` verifies original payloads, exact category/form identity, first-four AI copies, same-ID upload retry, scoped pending-write handoff, save acknowledgement and the real isolated local API's Auth/membership denial. Four `legacy-*.test.mjs` suites retain original normalization, form recovery and working-item contracts. `/merchant-workflow-checks.html` uses labeled network fixtures, real isolated IndexedDB/JPEG conversion and synthetic cameras. `scripts/merchant-browser-check.mjs` runs it alongside all existing harnesses at desktop/mobile widths, including native keyboard navigation and captures. It never uses the owner's browser profile or makes a paid GPT call. `supabase/tests/intake-research.sql` is the current BEGIN/ROLLBACK live write/worker/defaults/history test; `inventory-isolation.sql` is the historical SELECT-only foundation contract and is no longer the complete post-intake permission test.

Photo checks: `merchant-photos.test.mjs` covers fixed authenticated paths, header credentials, raster/MIME and streamed byte bounds, metadata ownership, immutable pages and stale response rejection. Merchant DOM checks cover real raster decoding, explicit original/AI selection, retry/empty/error states, mounted-node continuity and object-URL revocation. Server `.mjs` MIME handling is required by the retained original rule modules; the browser runner records fatal module errors immediately.

Preservation/import checks: `tests/preservation.test.mjs` covers allowlisted source reads, exact UTF-8 record/hash validation, hostile data encoding, immutable archive inserts and file/projection gates. `tests/import-files.test.mjs` exercises the offline verifier with binary fixture files and checks rejection of same-length corruption, unexpected files and missing fresh source files. `scripts/verify-import-files.mjs` compares retained originals, fresh source downloads and destination downloads and emits SQL only after success; it never executes remote operations. Actual archive/row/hash comparisons, source-read-only scope, owner/non-member file reads and fixture cleanup are recorded separately in STATUS.md and MERCHANTS-SQUARE.md. Do not replay a completed import to verify it.

`merchant-auth.test.mjs` and `merchant-source.test.mjs` cover minimal signup payloads/confirmation without grants, safe password authentication, canceled/malformed sessions, local-scope sign-out, private-data clearing, stale-response rejection and bounded pagination. `/merchant-checks.html` runs 17 DOM contracts using explicitly injected fixtures, without real signup/sign-in or provider requests. It checks native forms, signup confirmation, uncertain canceled signup, password clearing, authorized workspace choices, empty/error/loading states, table filters, zero/null and currency precision, panel node continuity, workspace-switch races, failed remote sign-out, canceled login, expiry, persistence exclusion, narrow layout and disposal.

`node scripts/merchant-browser-check.mjs` is an optional dependency-free development runner using installed Chrome and Node’s native WebSocket. It uses its own temporary profile and already running previews (`BASE_URL`, default port 4174; `MERCHANT_URL`, default port 4173), polls real browser time, runs all existing contract pages plus the Merchant checks at desktop and mobile sizes, and captures the real signed-out page. Set `BASE_BROWSER_EXECUTABLE` for another Chrome/Chromium path. Virtual-time `--dump-dom` is unsuitable for Base’s animation/requestAnimationFrame checks: it can suspend frames or report a false movement failure. The optional Playwright runner also includes the Merchant harness. Neither harness substitutes for real account confirmation/email delivery or an actual user sign-in; those remain acceptance steps.

`tests/merchant-inventory.test.mjs` uses labeled fetch/reader fixtures to exercise HTTPS/public-key validation, missing-session denial before I/O, header-only credentials, safe provider/network/JSON failures, cancellation, immutable projection, bounded ordered pages, foreign-workspace rejection, exact integer money, selector validation, empty/inaccessible item behavior and independent per-call sessions. Run `node --test --test-isolation=none tests/merchant-inventory.test.mjs` for individual results.

`supabase/tests/inventory-isolation.sql` records the earlier foundation policies with temporary auth users, two member workspaces and a non-member. Its absence-of-client-writes assertion describes that historical stage. Use `intake-research.sql` after the intake migration. Both scripts target Merchant's Corner only and end in ROLLBACK; never remove that boundary or run them against the source project. Confirm fixtures are absent afterward. SQL role/claims verification is separate from end-to-end owner sign-in or GPT acceptance. Security/performance advisors and observed outcomes are in STATUS.md.

## Information and universal field input

`/input-checks.html` adds 13 contracts: non-mutating hover, empty fields, explicit Apply/Cancel, native validation/FormData/events, stale edits, read-only/private controls, checkbox labels/selections, generic source adapters, capture provenance, separate notes, shared settings, disposal and keyboard/Escape behavior. Async validation locks the proposal and rechecks a disabled feature before writing. Pure tests are in input-information.test.mjs. The browser runner's input-scenarios.mjs drives actual hover/double-click/F2, native validation and payload, captured code-as-text, annotation isolation, shared settings and 390px layout. No physical device or online service is activated by these tests.

## Full 194-entry kit

The additive input/note layer adds `/notes-checks.html` (19 contracts; 20 with native-pointer driving) and the Notes scenarios in `scripts/notes-scenarios.mjs`. They test isolated IndexedDB transactions/conflicts, original/revision/draft preservation, full backup/import, a frame-batched pen surface, final synthetic audio chunks and pending-capture handoff, explicit online opt-in, and widget/panel continuity. The full runner uses fake camera/mic devices and synthetic audio; it never records a physical device. Actual Windows Ink is exercised when installed. Online recognition uses a labeled intercepted fixture, not a real service. Windows speech access was denied in this environment and Edge reported no local pack; that limitation is kept separate from successful audio capture.

Optional input extensions live in `extensions.js` and `extension-demos.js`; they do not change the original 194 sheet. Runtime code still has no third-party dependencies. `npm run check` includes the original server adapter and all test/scripts; on Windows the native ink test also exercises the fixed PowerShell worker. Restart the local server after recognition-worker changes; static-only hosting does not provide that worker.

Open `/library-checks.html` for 205 browser contracts: all 194 real examples plus native form/combobox/tabs, scoped themes, popover/modal behavior, chart variants/finite geometry, retained shell state, actual PNG/PDF bytes and share payload, panel continuity/pinning and owner-scoped canvas persistence/disposal. The fixture uses a memory repository and never loads the user's layout. Earlier `/atom-checks.html` and `/verify.html` remain separate regressions.

`npm run test:browser` uses an optional development Playwright module, not an application dependency. If it is not on Node's module path, set `BASE_PLAYWRIGHT_MODULE` to its local `index.mjs`. Set `BASE_BROWSER_EXECUTABLE` to an installed Edge/Chrome executable when the development tool has no downloaded Chromium. Then run `node scripts/browser-check.mjs`. It starts/stops its own localhost preview on 4174; set `BASE_URL` to test an existing preview instead. It does not use the user's browser profile.

The runner checks all three browser harnesses, then drives real keyboard combobox selection, modal Escape, themes, keyboard resize, minimize/restore/dock, local geometry-only save/load preserving a note, all 17 business presets, source stepping and a 390px reduced-motion page. Captures go to ignored `.local/browser/`. Review them separately; DOM assertions alone do not establish visual quality. No cross-browser/screen-reader certification is implied.

`npm test` now also covers 194 registry IDs/counts/source files, scale boundaries, formatters, event cleanup, immutable descriptor copies/invalid roles, row queries, history, proportional geometry, acyclic flow conservation, geographic projection, repository failures and statistical bounds. `node scripts/sync-checklist.mjs` regenerates the master document from its registry.

## Automated core checks

The layered workbench adds preset-model tests and a static module dependency check. The latter reads actual imports to reject outward dependencies and cycles; business presets must remain data-only consumers of foundations. Manual workbench scenarios are in SYSTEM-WORKBENCH.md.

Run `npm run check` and `npm test`. Without npm: `node scripts/check.mjs` and `node --test`. Current core tests exercise channel subscriptions/abort, formatting, URL restrictions, position clamps, saved-layout validation and storage failures.

## Real-browser contracts

Information-size contracts extend `/atom-checks.html`: signal → primary → compact → preview by measured width; live data forwarded to tabs; zero values and source-defined priority; same input through minimize/move/dock/restore; top-layer preview clamping/Escape/focus; no guessed metrics or HTML evaluation. Pure model/format/placement tests are in tests/summary.test.mjs. Manually exercise the live continuous-size bench in Atom Lab and the Sales/Notes minimize buttons in the workspace.

Atom/workspace extraction checks are at `/atom-checks.html`: native disabled/checkbox behavior, real form labels/data/validity, control replacement, safe icon names, tab updates/focus, runtime theme inheritance, registry examples, configured flyout geometry, measured dynamic tab packing, owner resize/disposal and scoped Escape isolation. The `/atoms.html` gallery is a manual state/theme bench, independent of workspace storage.

With the local server running, open `/verify.html` at a desktop viewport. The page executes against actual custom elements and shows each result. It creates a temporary fixture, never reads/writes workspace storage, and removes the fixture afterward. The intentional missing JSON request checks the error path.

It checks panel bounds, four-edge content continuity, flyout focus/toggle, integrated title/control geometry, focus without canvas/page scrolling, traveling tabs/inert state for every edge, floating close/reopen, reconnect listener cleanup, metric text rendering, mounted-resource disposal, sandbox rules, JSON error state, tooltip dismissal and display attributes. Geometry is intended for desktop; narrow layouts are a separate manual scenario.

## Manual workspace scenarios

1. Refresh `/`. No introductory workspace banner; titles stay inside the panel and close controls remain at the upper-right corner. Confirm content readable in each theme and both densities.
2. Focus a title handle: location and close controls remain available at the right. Drag on desktop and use arrows on the focused handle. Close/reopen from Tools; notes remain.
3. Dock a panel to each edge. Tab and panel move together. Quickly reverse motion. Close by tab and by Escape. Closed content must not appear in Tab order.
4. Turn on reduced motion at OS/browser level: flyout changes and decoration must not animate.
5. Scroll a tall panel: only its body scrolls. Resize below 700px: floating panels stack, edge tabs remain reachable, header wraps, notes stay available.
6. Change theme, notes and header message. Reload and confirm persistence. Layout reset retains notes/custom content. Denied storage must show the failure.
7. Pause demo and resume; header and panel metrics agree. Run embedded demo, count, clear, run again. Destination pages may block external embedding.

Mark checks in STATUS.md only after observing them. Screenshot inspection, DOM assertions, core tests and network availability are different kinds of evidence.

## Movable top bar panels

`scripts/bar-scenarios.mjs`, included in the browser runner, checks first-run bar defaults, keyboard reordering/detachment, actual pointer drag out/drop back, content-node identity across bar/floating/flyout changes, native note content and saved placement on reload, close/reopen through Tools, reachable flyout tabs and Escape, desktop coordinate preservation after mobile resizing, one-time legacy migration, and 390px wrapping without stack overlap. The library extension supplies an independent draft-input example. Pure contracts cover row wrapping, width bounds, empty/narrow owners and persisted placement validation. Use an isolated browser profile/context; these scenarios intentionally exercise layout persistence in their own context.

## Startup and reload recovery

`scripts/startup-scenarios.mjs` verifies no-store HTML responses, successful initial and warm reload, a deliberately outdated module missing current exports, visible recovery instructions, unchanged saved draft during failure and restored draft after the module is repaired. The intercepted response is a cache-mismatch fixture, not proof of the contents of a user's browser cache. `startup.js` owns application startup status; no reusable component owns page-level error handling.

## Service connector and integrity checks

`tests/connectors.test.mjs` exercises a labeled local provider and host-authorizer fixture: default denial, explicit write enablement, two-owner isolation, common UI/tool execution, validation and bounded copied JSON, revocation during waits, cancellation/deadlines and safe errors. It connects no external account and does not claim to implement an MCP transport. The extension library projects real definition metadata into internal tool descriptors.

The Notes browser harness also changes a mutable caller ID during a pending save and verifies that the validated snapshot ID still receives the proper optimistic revision check. A pure test ensures mount-time capability discovery does not construct or call a native browser speech recognizer. The complete browser runner exercises Notes without disabling its native speech APIs; conversion quality remains a separate platform test.

See INTEGRITY-REVIEW.md for the measured startup-import reduction and the reviewed long-term boundaries.

## Session profile/player shell and communication methods

`scripts/personal-scenarios.mjs` checks first-row top-right placement, keyboard launcher/expanded state, explicit Apply/Reset, native invalid email, stale source updates/history, late async host callbacks, invalid host results and disposal signals, form-node identity through bar/floating/flyout placement, player placeholder distinction, typed email/phone/WhatsApp link targets, external-tab isolation, rejection of embedded credentials, method removal, custom type adapters, exclusion from layout snapshots, session reset on reload and 390px overflow. It inspects handoff links without opening external apps or sending messages. `tests/personal.test.mjs` validates pure data/links; `core.test.mjs` checks reserved end geometry and saved alignment. Full-sheet and focused atom baseline counts stay unchanged; new composition examples are in the additive extension registry.

## Optional token and pack preview

`tests/monetization.test.mjs` covers catalog copies, mixed bundles, host-defined resource IDs, duplicate/unknown references, unsafe quantities, bounded display labels and absence of wallet/XP state. `scripts/monetization-scenarios.mjs` covers first-run off state, profile-to-settings discovery, explicit enable/disable, disabled checkout/unavailable wallet, panel identity and geometry, preference reload, hidden-feature access and Layout reset, custom catalog rendering, atomic invalid updates, disposal and 390px overflow. It uses example data and never enters a checkout or changes a balance.

The main browser runner explicitly invokes startup, bar, personal and monetization scenarios after the other page suites. Earlier startup/bar/personal scenarios had independent successful runs but were only imported, not invoked, by the main runner; that integration gap is now corrected. The full runner now exercises them together.

## Unified inventory and Shopify connector

`tests/merchant-catalog.test.mjs` verifies independent paging, incomplete-page SKU safeguards, preserved source warnings, late workspace replies, trusted connector authorization/409/no-retry behavior and real loopback versioned-edit routes. Five retained original inventory/pricing/stock suites supplement the earlier intake cases. `/merchant-inventory-checks.html` uses synthetic private/Shopify records to check merged rows, source-specific explicit edits, stale drafts, stable stock retry IDs/comparisons, safe evidence links, on-demand history, personal views, direct approval, pre-dispatch Cancel and non-blocking progress, mobile overflow and sign-out cleanup. The Chrome runner includes it at 1440px and 390px. These fixtures make no external AI/store writes.

`supabase/tests/inventory-connector.sql` runs a self-contained transaction on the destination only: mapping/job RLS and write denial, service-only publication RPCs, exclusive/retryable claims, rejection of a late confirmation, atomic completion, preserved private facts and idempotent audit. It always rolls back. Destination counts and deployed anonymous 401 checks are recorded in STATUS.md. Live paid GPT, physical cameras and store edits/publication require connected credentials and explicit user acceptance.

## Shows

`tests/merchant-shows.test.mjs` covers source-specific planning writes, serialized/versioned idempotent saves, stale drafts, channel isolation, curated groups/manual starts, measured-weight/offer-check CSV guards, formula escaping and HTTP membership. `supabase/tests/shows-planning.sql` is destination-only and always rolls back its temporary users/workspace. `/merchant-shows-checks.html` has thirteen synthetic browser scenarios, run at 1440px and 390px by `scripts/merchant-browser-check.mjs`. No external platform writes, event creation, real sales or paid AI calls occur in these fixtures. See SHOWS.md and STATUS.md for observed checks and live acceptance limits.

## Workspace service connections

`tests/connection-crypto.test.mjs` and `tests/merchant-connections.test.mjs` exercise encryption context isolation, unsafe domains, real HTTP authorization and onboarding scope. `supabase/tests/workspace-connections.sql` uses synthetic owners/member/outsider and always rolls back. `/merchant-connections-checks.html` is included in the Chrome runner at desktop/mobile sizes. See WORKSPACE-CONNECTIONS.md for observed provider evidence and remaining OAuth, Whatnot-sync, multi-location and Auth-configuration limits.

## Connected Whatnot shows

`tests/whatnot-shows.test.mjs` verifies provider/read-only/tenant/source contracts and real HTTP access checks. `/merchant-whatnot-checks.html` joins the Chrome runner at 1440px and 390px. Deployed anonymous access must return 401, and deployed files are compared against local source. No real provider write is part of verification; the signed-in owner validates token permissions and actual shows using Load Whatnot shows.

## Shared collections

`tests/collection-query.test.mjs` covers explicit-field queries, numeric/missing sorting, immutable records, opaque scope tickets and shared Shows data without duplicate reads. `/merchant-collection-checks.html` checks Enter tags, validation, keyboard removal/focus, header sort state, toggle/identity preservation, continuous compact rows, scroll retention and hover/focus preview resource cleanup. Inventory/queue checks also cover proposed price/gain, stale row saves and direct approval/Cancel. Inventory/Shows fixtures exercise the real composition and cross-panel button/card drop; connectors fixtures exercise supported-provider selection and draft clearing. These pages run at desktop/mobile widths.

The Chrome runner accepts `BASE_CHECK_PATHS=merchant-collection-checks.html,merchant-inventory-checks.html` for focused desktop/mobile checks and now captures uncaught runtime exceptions promptly. The default still runs the full suite.

## Persistent login

`tests/browser-proof.test.mjs` checks native signature interoperability, non-exportable keys and origin/action/session/expiry binding; persistent-session fixtures additionally reject copied cookies, wrong browser keys, replay and legacy auto-binding. `/browser-proof-checks.html` verifies actual IndexedDB CryptoKey persistence, concurrent first-time key selection and non-exportability at desktop/mobile widths. It uses an isolated database and removes its fixtures. No real owner password login is automated.

Scoped-cache verification: `tests/merchant-cache.test.mjs` covers freshness, copies, deduplicated reads, independent cancellation, scope teardown, denied-read clearing, mutation races, full-review version eviction and bounded invalidation retries. `tests/inventory-events.test.mjs` verifies private native WebSocket framing, metadata validation, renewed auth and scope disposal. `tests/inventory-changes.test.mjs` verifies the real HTTP changed-ID route's batch bound and server-authoritative workspace membership. Inventory browser checks assert no five-second idle queue reads and no unnecessary private fetch on a fresh document return, alongside existing price/draft/publication contracts. The final bounded-retry refinement was verified with the full Node suite after the affected browser run.

`supabase/tests/inventory-cache-events.sql` tests private workspace/session isolation, missing-claim denial, metadata-only trigger fanout and revoked-session exclusion inside a rollback transaction. Observed live results, fixture cleanup and a read-only authenticated private-channel join are recorded in STATUS.md. No provider write or paid AI call is part of these checks. See CACHE-AND-SESSION-SECURITY.md for freshness, fallback and threat-model limits.

`tests/persistent-sessions.test.mjs` checks cookie/origin/rotation/revocation/encryption/restart/scope contracts using synthetic providers. `/merchant-session-checks.html` runs real native workspace restoration, page recreation and BroadcastChannel sign-out at desktop/mobile widths. See PERSISTENT-LOGIN.md for the single-host store, loopback HTTP development exception, HTTPS production requirement and live acceptance boundary.

`tests/merchant-publication.test.mjs` covers grace/preflight cancellation without provider dispatch, frozen edits and expected-version/plan binding, duplicate-click suppression, concurrent independent items, no automatic retry and scope changes during a dispatched request. Inventory browser checks verify approval uses no modal, shows progress, keeps Review usable and locks the active item until confirmed. All publication test responses are synthetic.

## Shared adaptive panels

`panel-layout-checks.html` checks measured immutable context, CSS containers, form/row draft continuity, compact caption/overflow, all native keyboard resize handles, pinning, four-edge resize/keyboard detachment, explicit movement overriding narrow stacking, scoped docking previews and cleanup. The dependency-free browser runner adds real pointer capture/drag tests for all eight resize handles and tear-off from every flyout edge at 1440px/390px; use `BASE_CHECK_PATHS=panel-layout-checks.html node scripts/merchant-browser-check.mjs`. `tests/panel-geometry.test.mjs` covers opposite-edge preservation, bounds/minima, invalid geometry and safe saved dimensions.

Collections checks include zero preview construction on mount, cancellation on passing hover/scroll, intentional delayed hover and resource disposal. Queue checks assert that rows do not mount thumbnails. The account photo harness scrolls its explicitly selected lazy image into view before a bounded decode wait; an offscreen lazy image must not be treated as a failed download or waited on indefinitely.

Panel settings checks additionally cover user/workspace key isolation, geometry-only persistence, malformed records, restore/save suppression, defaults and controller recreation. Merchant inventory checks reconstruct the app and sign in again to verify placement/dimensions survive through the actual composition. The narrow-stack resize regression distinguishes docked viewport layout from floating placement. Shared collection checks verify pinned action access, overflow navigation, original action-node restoration and background-refresh protection at narrow widths.

## Manual approval after failed research

`merchant-review.test.mjs` exercises explicit manual pricing for an `attention` item, preserving failed research, rejection of automatic/missing prices, active lifecycle statuses, missing photos/condition, cost-floor prices and missing Whatnot weight. `supabase/tests/inventory-connector.sql` adds transactional failed-research cases for rejected automatic/stale/concurrent claims and confirmed manual completion/audit while retaining the existing member/nonmember/grant checks. All fixtures roll back. The desktop/mobile `merchant-inventory-checks.html` scenario drives the actual manual full-review button and verifies one dispatch, locked duplicate clicks and no research request. The existing row/manual label, cancellation, independent edits and normal publication scenarios remain covered.

Minimization checks in `panel-layout-checks.html` cover bottom/center icon packing, retained original coordinates/dimensions/input nodes, native restore activation, all four flyout minimize destinations, edge/bar restoration, absence of duplicate tabs, native settings controls and user/workspace preference isolation/reconstruction. `library-checks.html` additionally saves/restores a minimized Canvas layout and checks icon containment in its viewport. The earlier atom movement scenario explicitly selects legacy tile mode. Merchant checks require workspace selection to hide Account, verify Account reopens it, and preserve login-only presentation on sign-out. Node panel-settings checks validate compatible defaults, finite preference projection and scoped persistence.

## Queue confidence and identification

`tests/queue-model.test.mjs` verifies newest AI confidence, ignored fixed metadata, zero/missing/invalid values and conservative explicit-title section matching. `tests/inventory-changes.test.mjs` verifies score projection, bounded queue queries and authoritative workspace scoping through real fixture HTTP routes. Live read-only aggregate inspection confirmed the existing research field names and score ranges; no live item was changed.

`merchant-queue-checks.html` runs seven synthetic browser scenarios at desktop/mobile widths: search-first/footer layout, confidence order/header/select agreement, no eager second page, one scroll request, error-only explicit retry, unidentified-vs-failed separation, no eager photos/AI, preserved rejected feedback and exact versioned save-before-research ordering. It is included in the default Chrome runner. Shared collection checks cover a late rejected page after scope reset. Existing approval/draft/photo/Shows/workflow scenarios remain regressions; all AI/publication fixtures are synthetic.

## Program boundaries, general groups and function placeholder

`tests/programs.test.mjs` follows Base/kit imports transitively, rejects Merchant dependencies, exercises independent HTTP entries/asset policies/CSP/private route denial, and verifies that Merchant serves the original shared implementation bytes. Live probes additionally compared the workspace module served by both running programs. No account, business data or session-origin migration was made. Base-only previous-origin local data is discussed in PROGRAMS.md.

`tests/panel-groups.test.mjs` covers copied membership/metadata, independent logical grouping, linked movement bounds, wrapping and invalid attachment. `panel-tools-checks.html` covers unrelated tool grouping, native keyboard/pointer movement, pinning, detach, resize/reflow, group snapshots, locking minimized icons without overwriting full geometry, rejected-attachment rollback, native group controls, an empty function slot, explicit program callbacks and late feedback after clearing a scope. It runs at 1440px/390px. `workspace-settings`/Canvas regressions retain their prior checks; the Canvas fixture targets its Layout name input explicitly now that generic group controls contain additional inputs.

The Merchant workflow fixture opens the shared placeholder with its application-supplied Send current input to AI action, verifies no builder/eager invocation, and uses that action to exercise the original synthetic interrupted upload and same-item Retry send path. Actual paid AI/publication is never invoked by these checks. Scope/sign-out/persistence regressions remain separate and required.

## Connected notes, boxes and sheets

`tests/note-structure.test.mjs` adds ten pure contracts for old-notebook defaults, shared-source edits, pinned versions/stale rejection, nested tree containment/cycles, atomic text moves, retained drafts, whole crossing-stroke moves, image crop/overlap/original bytes, logical links/sheet identities and backup-bound editing drafts. Existing Notes contracts continue to cover capture, consent, original bytes and repository conflicts.

`notes-checks.html` additionally drives the actual note views/board: clickable text/area zoom, parent edits, read-only saved versions, stale-draft preservation, original inspection without revision switching, independent cut panels, sheet edits through the same source, image masks, ink moves, complete relationship persistence, draft remount and disposal. Its ordinary run has 19 contracts; `?note-pointer=1` adds a fixture awaiting native CDP ink-drag/Ctrl-cut/connection gestures. `scripts/note-structure-scenarios.mjs` drives those gestures and the actual app's capture → board → reload flow in the dependency-free Chrome runner.

With Base running, use `BASE_CHECK_ONLY=1 BASE_CHECK_PATHS=notes-checks.html,panel-tools-checks.html,library-checks.html,atom-checks.html,verify.html,input-checks.html node scripts/merchant-browser-check.mjs`. `BASE_CHECK_ONLY=1` omits the unrelated Merchant startup/screenshot tail; explicitly select Base contract pages when Merchant is not running. The runner still uses an isolated temporary profile. Native fixtures scroll their target into view again after a box changes panel content layout. All source fixtures are synthetic, and no hardware or recognition service is requested. Desktop/mobile board captures are `.local/browser/note-board-1440.png` and `note-board-390.png`; inspect them separately.

## Merchant item context and separated tools

`tests/item-context.test.mjs` verifies scope gating, selected identity, repeated-selection deduplication, held selections, and invalidation of late callbacks after session/workspace changes. The workflow harness checks independent Cameras/Input/Queue/Item viewer panels and retained native input nodes, alongside original upload/retry/return/camera shutdown. The inventory harness checks a detached source editor/review form, read-only hover overlays without duplicate popups, preserved focus/dirty forms, preview ownership when another panel is closed, all save-switch choices, failed-save retention, cached editor identity and original approval/Cancel/publication behavior. Collection checks cover deferred `onInspect` independently of activation and cancellation/disposal.

Run `BASE_CHECK_PATHS=merchant-inventory-checks.html,merchant-workflow-checks.html,merchant-collection-checks.html,merchant-shows-checks.html,merchant-checks.html,merchant-queue-checks.html node scripts/merchant-browser-check.mjs` with both previews running. The driver uses its own profile and synthetic provider/AI/write fixtures. It captures `.local/browser/merchant-item-viewer-1440.png` and `merchant-item-viewer-390.png` as well as the existing input/inventory captures. No actual owner publication, AI request or database migration is needed for this UI change. Contract: ITEM-VIEWER.md.

## Compact Merchant workspace

`tests/merchant-layout.test.mjs` checks bounded desktop/mobile defaults, independent viewer space, copied geometry, retained unrelated state and atomic rejection of pinned/locked layouts. `merchant-layout-checks.html` checks compact navigation, viewport fit, native disclosure validation, mounted control/draft retention, scoped settings persistence, visible pinned feedback and sign-out cleanup. The default compact driver uses native text insertion plus dispatched browser row/viewer pointer and Escape events, retaining the actual controllers and DOM. `BASE_NATIVE_COMPACT=1` instead uses CDP mouse/key delivery for the complete path. That opt-in run is currently inconsistent in headless Chrome (sometimes no hover or Escape event reaches the page); it is not counted as passed. Validation runs after the context scenario to keep native validation UI separate. All item/provider responses are synthetic; geometry reflow and hover must produce zero item writes.

Run `BASE_CHECK_PATHS=merchant-layout-checks.html BASE_CHECK_SIZES=1440x900,1366x768,1024x768,390x844 node scripts/merchant-browser-check.mjs` with the two preview servers running. Sizes are optional; the runner otherwise retains its original desktop/mobile defaults. Browser captures are `.local/browser/merchant-compact-{width}.png` and `merchant-compact-hover-{width}.png` (hover on desktop only). Inspect them separately from test counts.


## Merchant commercial foundation (2026-11-16)

`npm run check` checked 281 JavaScript files. `npm test` passed 236 tests with zero failures and one Windows-only skip. Affected Edge entry/shared TypeScript files also passed `node --experimental-strip-types --check`; this does not replace Deno deployment/provider acceptance.

With both preview servers running, run the following separately for each viewport (`1440x1000`, then `390x844`), starting a fresh browser process each time:

```sh
BASE_CHECK_SIZES=1440x1000 BASE_CHECK_PATHS=merchant-commercial-checks.html,merchant-workflow-checks.html,merchant-connections-checks.html,merchant-inventory-checks.html,merchant-shows-checks.html,merchant-queue-checks.html,merchant-checks.html,merchant-layout-checks.html node scripts/merchant-browser-check.mjs
```

Final observed counts at each size: commercial 10, token-enabled workflow 20, connectors 7, inventory 22, Shows 13, Queue 7, account/photo 21, compact workspace 8; all passed. A single-size run additionally checks the actual app's recovery request and callback entry with synthetic transport, without sending mail or changing a password. The commercial harness covers owned balances/history, no credit on approval redirect, double-click/refresh guards, late-scope clearing, pending purchase business binding, OAuth without secret inputs, recovery validation, actual Tokens panel mounting/callback business selection and changed-cost confirmation. The Node intake fixture verifies an unaffordable initial quote keeps the capture editable and performs no save/upload. Captures: `.local/browser/merchant-tokens-{width}.png` and `merchant-recovery-{request,reset}-{width}.png`; desktop/phone wallet and recovery captures inspected.

A combined desktop-to-phone run in one Chrome process intermittently fails the existing native photo-select ArrowDown despite retained focus. The final full matrix above passed in fresh single-size processes; the combined-process case is not claimed passed. The earlier optional native compact hover limitation remains separate.

`node scripts/merchant-commercial-sql.mjs` emits a single BEGIN/migrations/fixtures/ROLLBACK bundle; it does not connect or deploy. The bundle passed against the target database and rolled back. Fixtures cover pair pricing, technical retry release, duplicate grants/receipts/intents, zero balance, authorization, active allowance conflicts, missing-configuration denial, renewal leases and stale uninstall rejection. Final read-only inspection confirmed no billing schema, applied migration versions or synthetic test users remained. Cross-transaction load testing is not covered.

All five authored Shopify billing/identity GraphQL operations validated against Admin 2026-10 without executing them against a store. Real Shopify OAuth/renewal/uninstall/payment, mail delivery, public callbacks, Deno execution and independent-merchant production acceptance remain deployment checks; no real charge or provider write occurred. Deployment/configuration contract: [MERCHANT-BILLING.md](MERCHANT-BILLING.md).


## Queue correction (2026-11-16)

`npm run check`: 289 JavaScript files; `npm test`: 248 passed, zero failed, one Windows-only skip. Affected Shopify Edge TypeScript entry passed syntax stripping. Final separate desktop/phone browser runs (1440×1000 and 390×844) passed Queue **11/11**, workflow **21/21**, inventory **22/22**, compact workspace **8/8**. Run each size in a fresh process:

```sh
BASE_CHECK_SIZES=1440x1000 BASE_CHECK_PATHS=merchant-queue-checks.html,merchant-workflow-checks.html,merchant-inventory-checks.html,merchant-layout-checks.html node scripts/merchant-browser-check.mjs
```

The Queue harness now mounts its editor in a separate Item viewer and checks exact row/input identity across unrelated changes, channel-only section/action labels, no inline editor and rejection of stale deltas after publication. Existing four-edge action/popover, control retention during publication, hover/draft and manual-failure approval checks passed. Desktop compact and phone flyout captures inspected. Fixtures perform no real approval or AI work. The read-only live Queue API verified all 126 unique current IDs and saved listing links after reloading the preview; current sections are 43 Review, 7 Needs identification, 76 Already in Shopify. Image/catalog evidence and limitations: [QUEUE.md](QUEUE.md). Both authored Shopify identity queries passed official 2026-10 schema validation; real provider write/retry and deployed Edge acceptance remain unverified.


### Authorized Queue safeguard deployment

`create-shopify-draft` version 17 is ACTIVE as of 2026-11-16 22:34:41 UTC. All 15 source files matched readback; only the entrypoint and new identity helper differ from version 16. Thirteen live support files were preserved, excluding pending commercial/OAuth changes. Immediately before deployment, identity/Queue/cache tests passed 13/13 and the entrypoint passed TypeScript syntax stripping. Live anonymous/stale-version probes returned 401/409 before provider dispatch. Queue's first bounded page returned 200 with 50 unique IDs. A read-only database check retained 144 inventory rows and 90 mappings; no migration or live publication/stock/image cleanup was performed. These checks verify activation, source identity, authorization and stale-version rejection; real provider create/resume behavior remains a separate acceptance case. [QUEUE.md](QUEUE.md) records the full boundary.

## Tabbed panels

Panel tools contracts now cover tabbed frame state/geometry, saved selection, pinned membership, disposal, native settings and section tabs in the title row. The existing merchant-browser-check runner sends native group-tab clicks/arrow keys plus group drag at desktop/phone widths; captures are `.local/browser/panel-tabs-1440.png` and `panel-tabs-390.png`. `/library.html` includes General panel groups and Compact context viewer tabs examples. No provider traffic is involved.

Tab visibility update: narrow-frame scenarios require every group/section tab rectangle to fit inside its wrapping header, with no horizontal scroll overflow. Eight grouped contexts and seven story-style sections remain visible; the final section is explicitly selected. Panel tools now passes 19/19 at desktop and phone sizes.

## Shopify theme prototype

Run `npm run package:shopify`, `npm run check` and `npm test`. See [SHOPIFY-THEME.md](SHOPIFY-THEME.md#local-checks-and-labeled-fixture-preview) for the optional local Theme Check and isolated Chrome commands, temporary development-tool versions, fixture limitations and required real unpublished-store acceptance. The fixture never performs a real provider write or paid checkout.

## Shopify extracted-package engine checks

`PANEL_PACKAGE_CHECK=1 PANEL_LIQUID_MODULE=/absolute/path/to/liquidjs PANEL_BROWSER_MODULE=/absolute/path/to/playwright PANEL_AXE_MODULE=/absolute/path/to/@axe-core/playwright node scripts/shopify-cross-browser-check.mjs` builds/extracts and hash-checks the standalone ZIP before local fixture checks. These are optional external development tools, not theme/runtime dependencies. Install browser binaries separately. `PANEL_CHECK_ENGINES` selects engines (default chromium,firefox,webkit); `PANEL_WEBKIT_EXECUTABLE` supplies an optional compatible launcher; `PANEL_CHECK_OUTPUT` selects the local report folder. Inspect unavailable engines, errors and violations in `.local/browser/<folder>/result.json`; a skipped engine is not a pass. Current 0.2.1 evidence covers Linux engines, not physical mobile browsers or Shopify provider behavior. No real payments or emails are sent.

## Customer documentation and support checks

Run `node scripts/theme-support-browser-check.mjs` using optional external Playwright and Axe development tools (`PANEL_BROWSER_MODULE`, `PANEL_AXE_MODULE`; defaults point at `/tmp/panel-theme-tools/node_modules`). It starts an isolated local email fixture, never sending externally. `PANEL_SUPPORT_LIVE=1 node scripts/theme-support-browser-check.mjs` checks the published pages without sending a valid form. Both cover 1440/390/320 px; reports/screenshots are `.local/theme-support/{local,live}-browser-check.json` and corresponding images. The native skip link must move keyboard focus to the main region. Multipart failure must preserve text while clearing the file input; receipt failure after owner acceptance must not request a duplicate support submission. Handler Node scenarios additionally cover invalid origin, body/file bounds, image signatures, duplicate fields and fixed recipient behavior. One separately owner-authorized real request was accepted by the provider with its receipt; no test claims observed inbox arrival or arbitrary-recipient eligibility.

The generic theme preset was aligned with the demo's three-slide/four-section/three-footer-panel structure, without any owner resource references. The source-backed Chrome suite now passes **257** checks; extracted-ZIP Chromium/Firefox/WebKit suite **204** checks, zero errors or Axe violations. Preset changes required browser assertions to test all inactive slides, the third-slide wrap and the intended scoped collection/story content rather than assuming only two slides or a single product grid. These are explicit fixture results, not physical Safari/mobile/screen-reader or complete Shopify provider acceptance.

## Universal website embed

`node --test tests/embed.test.mjs tests/layers.test.mjs` checks bounded public config, safe snippets, copied state, public dependency closure, derived tokens, deterministic archives/checksums and no durable data APIs in the addon. `npm run verify:embed` builds/extracts the actual ZIP with `unzip`, starts two ephemeral loopback servers and drives installed Chrome through CDP. It exercises 1440×1000 and 390×844 conflicting-style host fixtures (including important positioning/pointer/variable overrides), native clicks/Escape, accessible names, multiple instances, all placements, scroll, repeated teardown/listener counts, script/config bootstrap, abort/removal, failure modes and real installer preview/download/code export. It records request bytes/layout shift and an ignored screenshot under `.local/browser/embed-mobile.png`. No external/provider request or commerce mutation is permitted by this fixture. Node/Chrome/unzip are development tools, not addon dependencies. See [UNIVERSAL-EMBED.md](UNIVERSAL-EMBED.md) for actual Square/site acceptance still required.

## Hobby Phase 1 / supplied record recipe

`node --test tests/reference-comparison.test.mjs tests/embed.test.mjs tests/core.test.mjs tests/layers.test.mjs` covers new dimensional comparison and bounded data, original addon compatibility/roundtrip, derived scoped CSS, and existing foundations/layer direction. `library-checks.html` now has 208 contracts including the three-domain recipe and missing/zero/incompatible states. The same `npm run verify:embed` preserves all original 51 checks and adds card/jewelry/equipment preview/export/remount, source-option identity/availability, history gaps, zero/incompatible references, layout, native touch, keyboard disclosures and internal scrolling at 1440×1000 and 390×844. Screenshots: `.local/browser/record-{card,jewelry,equipment}-{1440,390}.png`. Its network guard permits no external/provider/commerce requests. Run the existing `npm run verify:package` for the actual extracted Base payload as well. These are fixture checks; no live Square/Shopify or physical-device/screen-reader acceptance is implied. See SPINE.md for exact results and preserved baseline evidence.

## UC-08 exact collection completion

`node --test tests/collection-completion.test.mjs tests/reference-comparison.test.mjs tests/embed.test.mjs tests/layers.test.mjs` covers the approved unique-ID/quantity calculation and existing recipe/addon compatibility. The existing library harness adds progress/empty-state composition for all three domains. The same `npm run verify:embed` retains all earlier checks and adds quantity/unique/no-target display, keyboard disclosures, exported completion recreation, per-ID surplus caps and invalid-update preservation. `npm run verify:package` checks the actual Base payload as before. Receipts and unchanged environmental limits are in SPINE.md; screenshots are `.local/browser/completion-*.png`. No separate browser harness or provider call is introduced.

## UC-06 read-only image inspection

`node --test tests/image-inspection.test.mjs tests/reference-comparison.test.mjs tests/collection-completion.test.mjs tests/embed.test.mjs tests/layers.test.mjs` covers source/selection/view validation, stable IDs, no-source states, HTTPS/credential/bound rejection, immutable copies and existing record/addon roundtrip. The existing library harness adds empty/unavailable native-control cleanup. `npm run verify:embed` retains prior checks and locally fulfills explicit `image-fixture.example.invalid` HTTPS references with original SVG diagrams; no image provider is contacted. At 1440×1000/390×844 it tests both domains/views, fit/aspect ratios, responsive controls, independent keyboard zoom, keyboard/touch native scrolling, reset/source selection, export/recreation, same-node panel lifecycle, decode/CORS/unsafe source failures and pending-image disposal. The network guard permits only owned local fixtures plus those intercepted image references. Screenshots `.local/browser/inspection-{card,jewelry}-{1440,390}.png`; receipts in SPINE.md. Existing Base package regression remains required. No physical-device/screen-reader, production image hosting or live store acceptance is implied.

UC-17 supplied related records: [contract and lifecycle](RELATED-RECORDS.md). `core/related-records.js:relatedRecords/projectRelated` supplies exact-ID directed one-hop projections with first-appearance order, retained reasons/ranks and separate unknown/self/duplicate diagnostics. `components/related-records.js:createRelatedRecords` reuses itemCollection/native controls, copied event or guarded host activation, source selection/reset and disposal. Optional `record.related` uses the same record/addon preview/export/runtime/package path. Examples share fictional card/jewelry/equipment configuration; no provider, persistence or commerce write. Checks: `tests/related-records.test.mjs`, existing library and extracted-addon/package browser runners; observed results in SPINE.md.

UC-19 optional [public item sharing](PUBLIC-SHARING.md) uses explicit host-supplied public canonical URL/title/text/image, fixed configured visitor destinations, native device share and copy/manual fallback. `createPublicShare` composes existing controls; `record.sharing` flows through the existing addon preview/export/runtime/package. Existing collection actions can mount the same disposable component. Native Shopify blocks/cards use aligned Liquid markup with canonical generated validation/device/action modules; this repository’s Mayfaire shop requires provider `onlineStoreUrl`. No provider post, private record serialization, third-party script, commerce write or publication. Checks: `public-share.test.mjs`, library/addon/package runners, local Theme Check/Shopify fixture and extracted Mayfaire runner. Observed receipts: SPINE.md.
