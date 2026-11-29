# Merchant’s Square rebuild

Inherits [PANELBASE.md](../PANELBASE.md) and [PROGRAMS.md](PROGRAMS.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

Product intent and recovered prepaid-token plan: [MERCHANT-PRODUCT.md](MERCHANT-PRODUCT.md). The operator is also a user of this customer-facing inventory product.

The active application lives in `~/Projects/merchants-square/panel-base`. Base is its reusable foundation. The earlier `~/Downloads/MerchantsSquare` composition is a separate attempt and is not imported here. Following the owner's instruction to move the working workflow, original Right2Inv rules/API handlers and deployed GPT workers are now retained in explicit application/service modules; the Base UI composition remains separate. Read WORKFLOW-MIGRATION.md for provenance and adaptations.

## Confirmed direction

- Compose Base’s documented exports. Inspect the relevant atoms for every workflow; add a generic atom with examples only when an actual gap exists. Business workflows stay outside reusable atoms.
- Use the existing new Supabase project, Merchant’s Corner (`yvhrbqtvvhjraetboawr`), for Merchant’s Square.
- Preserve the existing MayFaireFireInventory project (`pftuhfiasjmfilcdhguw`) as the source. Source queries in this pass are read-only.
- The existing inventory belongs to the owner’s private business workspace. Other customers get separate workspaces; membership in one grants no access to another.
- Authentication uses Supabase email/password. Access tokens stay in memory; the current host supports encrypted server-owned persistent sessions as documented in PERSISTENT-LOGIN.md. Minimal account creation collects those same two fields, without a profile form; email confirmation follows the hosted project configuration. Creating an identity grants no workspace membership. No account mapping or business ownership is inferred from an email, profile or dashboard login.

## Historical first increment: read-only inventory foundation

This is a new requirement, not a defect in Base. Trigger: a host supplies an authenticated Supabase access token and an explicit workspace ID to list/get inventory. Result: a bounded, validated immutable summary page, an absent item, or a typed failure. The database independently enforces membership. A workspace selector, local profile, browser visibility setting, project dashboard login or client-supplied user ID is never authorization.

Affected owners:

| Owner | Responsibility |
| --- | --- |
| `supabase/migrations/*_merchants_square_inventory_foundation.sql` | Five tables, indexed membership checks, composite workspace/item foreign keys, explicit grants and RLS |
| `supabase/tests/inventory-isolation.sql` | Transactional real-database tests, including temporary auth identities; all fixtures roll back |
| `dist/merchant/platform/supabase-rest.js` | Application-owned GET-only HTTPS Data API transport; caller-supplied session/signal; safe failures |
| `dist/merchant/inventory-repository.js` | Application-specific inventory projection, selectors, validation and pagination |
| Base UI atoms | No change in this increment; later inventory composition uses the existing table, fields, state surfaces and panels |

Database contract:

- `workspaces`: business scope; no public projection.
- `workspace_members`: trusted provisioning only. An authenticated user reads only their own membership rows. Roles retain source vocabulary (`owner`, `admin`, `member`) as metadata; this increment grants every member read access and grants none of these roles client writes.
- `inventory_items`: business facts, integer minor-unit money, source lifecycle labels, versions and timestamps. Status labels are preserved text; the schema does not invent lifecycle transitions.
- `inventory_photos`: private file metadata. Composite item/workspace foreign keys and workspace/item/photo path prefixes prevent cross-workspace attachment references. No bucket, file upload, public URL or signed URL service is created yet.
- `item_pricing_records`: historical price/research snapshots; composite item/workspace keys. The first schema does not yet model attribution or live research jobs; source records must be preserved in full before any import, including fields not represented here.
- `authenticated` gets SELECT only; `anon` and PUBLIC get no table privileges. Membership is checked with database `auth.uid()`, never editable user metadata. No security-definer functions or callable RPCs are introduced. Trusted `service_role` has table access but no secret is fetched, saved or sent to the browser.
- Foreign-key deletion is restrictive. This is a preservation measure for this foundation, not a final account deletion/retention policy. Customer onboarding and deletion need an explicit lifecycle contract before implementation.
- Membership revocation takes effect on subsequent database statements without waiting for JWT role claims to refresh. The application cancels pending loads and clears displayed private data when switching/signing out or expiring. There is no push subscription for membership revocation: already displayed records remain until the next refresh or session change.

Adapter contract:

```js
const reader = createSupabaseReader({ url: projectOrigin, publishableKey });
const inventory = createInventoryRepository({ reader });
const page = await inventory.list({ workspaceId, accessToken, signal, limit: 50, offset: 0 });
const item = await inventory.get({ workspaceId, itemId, accessToken, signal });
```

`page` contains frozen `items` and `nextOffset` (null at the end). Lists request at most 101 rows, return at most 100, and order by creation time and ID. Offset pagination is not a cross-request snapshot: concurrent insertions/deletions can shift subsequent pages. Revisit cursor/snapshot behavior when inventory writes are implemented. Archived rows are retained; filters must be chosen explicitly in the later inventory UI.

No token is persisted. Every call takes its own token; missing tokens fail before I/O. Modern publishable keys are accepted; secret and legacy keys are rejected. HTTPS origin-only configuration, header credentials, no cookies, no-store and redirect rejection constrain the transport. Cancellation rejects late responses; there are no retries or writes. Error responses never expose raw provider bodies. Item reads return null for both absent and inaccessible IDs. Summary projection excludes descriptions, research blobs, file locations, actors and connection details. Monetary values must be exact safe integers; an out-of-range JSON number fails rather than rounding or silently changing value. Database bigints retain their original range.

These adapters belong to Merchant’s Square composition, outside the reusable kit; no atom or kit adapter was added, so the 194-entry registry and its extension catalog remain unchanged. The application entry is `/merchant.html`, linked from Base’s navigation. `/` retains the original Base demo and its own saved state.

## Account and inventory composition

When signed out, only the Account/login panel is visible, centered horizontally and positioned slightly above the vertical midpoint in the full-height workspace with viewport gutters and a height bounded for small screens. Successful sign-in removes this presentation override and returns to ordinary workspace panel layout. Navigation and all business panels are hidden before mounting and after sign-out, cancellation, failed authentication or expiry. Successful sign-in restores their prior session visibility; existing data cleanup, authorization and capture shutdown still apply.

`merchant/workspace.js` composes native Base fields/buttons/select, status/empty surfaces, `PanelWorkspace` and ordinary movable/resizable panels. `inventory-view.js` consumes the existing sortable/filterable table and read-only key/value details; no reusable atom needed modification. The navigation bar scrolls internally on narrow screens, while stacked panels reserve its height. The Base navigation panel’s preferred width increased to 270px for the added application link; other saved panel state is retained. Merchant panel placement is currently session-only.

`merchant/platform/auth.js` implements the documented Supabase Auth HTTPS password/signup/logout endpoints without application dependencies. Only the modern publishable key and project origin are in `config.js`; no administrative key is requested. Explicit submission sends only email/password. Native validation blocks empty/invalid fields, passwords clear on submission, and cancel/dispose invalidates late responses. No profile, name, address, contact list or editable authorization metadata is collected. Supabase owns password hashing and its own authentication records/logs; the application does not store passwords. A browser password manager remains the user’s independent choice.

Create account requires an explicit action. Its response never signs the user in, creates a workspace or claims inventory access. The confirmation message is deliberately generic for both new and obfuscated existing addresses. Cancellation stops waiting and rejects late responses; it cannot undo a request already received by Supabase. Canceled or uncertain network outcomes tell the user to check email before retrying. Live public settings observed email authentication enabled, signup enabled, anonymous authentication disabled and email auto-confirmation disabled. No settings were changed. Confirmation email delivery and the project’s configured return URL require actual user acceptance; after confirming, return to `/merchant.html` and sign in. Callback access/refresh fragments are stripped without accepting them as an app session. No test signup or email was sent by verification.

Successful password sign-in retains only access token, expiry, user ID and email in memory. It reads at most 100 authorized workspaces (rejecting oversized responses rather than silently hiding them); one membership selects that workspace, while multiple memberships require a choice. Zero memberships show “No workspace assigned.” The displayed identity is not a permission. Only database policies authorize inventory access.

The running host now uses **persistent sign-in**: an opaque HttpOnly/SameSite cookie indexes encrypted server-owned provider tokens for up to 30 days. Refresh tokens never enter browser JavaScript or storage; access tokens remain memory-only for the existing direct RLS/photo readers. Restore/renewal validates Supabase Auth, preserves the same logical identity and does not reconnect sources or discard drafts. Sign-out synchronizes tabs and deletes the saved session. Pagehide clears private views while a future reload revalidates the saved cookie. Production requires HTTPS; the current development cookie is loopback-only. See [PERSISTENT-LOGIN.md](PERSISTENT-LOGIN.md) for the exact ownership, cookie, encryption, concurrency and deployment boundaries. Earlier direct password-auth adapters remain for signup and standalone callers/tests; their historical memory-only statements do not describe the current host composition.

`inventory-source.js` owns request cancellation and revision checks. Switching workspaces or signing out immediately removes private rows; late responses cannot repopulate them. Refresh and network/authorization failure clear the old view. Page appends deduplicate overlapping IDs; table search/sort applies only to loaded records, and the count explicitly says so. Money is displayed in read-only item details using each currency’s minor-unit precision, keeping null separate from zero; prices are not sorted as formatted strings. These read adapters do not mutate items. Intake, upload, research and review now have a separate migrated workflow described below; publication, purchases and automatic enrollment remain unconnected.

## Import mapping and preservation gate

Read-only inspection on 2026-11-12 observed 144 inventory items, 495 photo records, 706 pricing records and 955 stored objects in the source. These are separate counts; storage includes more than inventory photo records. The destination initially had no public tables, auth users or stored objects.

| Source | Destination / decision |
| --- | --- |
| Workspace membership and auth identities | Explicit old-to-new identity/workspace mapping after verified sign-in; never infer ownership from an email or display name |
| Inventory descriptive fields, quantities, prices, versions and dates | Corresponding inventory fields, retaining original IDs where possible, exact integer amounts and explicit currency; no status reinterpretation |
| Photos and original/AI file objects | Private destination storage; rewritten workspace paths; original filename, size, hash, order and removal state retained and verified |
| Pricing history, research results/sources/jobs and audit events | Preserve complete originals and attribution first; map historical evidence without replaying jobs, sending requests or granting rewards |
| Preferences, show/session data and `right2inv_private` progression tables | Preserve full private records and original lineage; identify business vs personal ownership before exposing or translating |
| Shopify mappings, connections, publish jobs and webhooks | Preserve historical evidence separately; reconnect/re-authorize credentials explicitly. Never replay publication or copy provider secrets |
| Credits, allowances, approval receipts and usage events | Preserve records as historical evidence; do not turn old owner allowances, XP or receipts into new financial grants |

Before importing: capture a consistent source export/manifest privately; enumerate all application schemas and storage buckets; inventory embedded preference/show data and every unmapped field. Do not put private exports or tokens in `dist`, Git or browser layout snapshots. Obtain verified destination identity and create its private workspace through trusted provisioning. Record a durable source-to-destination mapping and import identity to make retries idempotent. Verify counts, ID relationships, sample values, archive/removal flags and file bytes/hashes. Preserve originals and produce an exception report for unmapped values; never silently skip them. No source updates/deletes, external publication, research replay or progression/billing grant is part of import.

## Completed owner preservation and import

The owner import is complete as of 2026-11-12 local time (2026-11-13 UTC). This supersedes the pending provisioning/storage/import descriptions of the original foundation above. The confirmed destination identity has explicit owner membership; its mapping to the source identity is recorded in the private import run. New account creation still grants no automatic membership.

Run `cfeddb44-f8b7-49d3-a3c4-7675b769feb2` has status `imported`. Destination counts are 144 inventory items, 495 photo metadata records, 706 pricing-history records and 955 private stored files. All 5,024 preserved records across 28 allowlisted relations match their source manifests by count, UTF-8 byte length and SHA-256. The active projection matches all destination-schema fields from the preserved records, with explicit actor identity mapping and retained original actor IDs; comparisons found zero mismatches. Unmodeled source fields and other historical relations remain private archive evidence, not silently discarded or exposed as active features.

`merchant_private` owns `import_runs`, `source_manifests`, `source_records` and `file_verifications`. Browser roles have no schema/table access. RLS is enabled without client policies intentionally. The preservation migration adds historical attribution and AI photo keys, private `inventory-originals` and `business-logos` buckets, and membership-scoped reads. The later intake migration deliberately adds member photo-upload policies and versioned inventory writes for the original workflow. Original workspace-prefixed object paths remain because the destination workspace retains its source ID. Photo display uses authenticated, bounded raster blobs and revokes their object URLs on scope changes; no public/signed display URL is persisted.

`server/preservation.mjs` owns bounded source queries, JSON-as-text verification (including exact large numeric values), immutable archive-page inserts, archive validation, file-evidence validation and transactional projection. The state gate is `preparing` → `archived` → `files_verified` → `imported`. This is trusted operator code, not a mounted service or browser import button. File evidence requires every original object, matching source/destination byte lengths and matching file digests. Missing size metadata fails closed. Projection requires the file gate and an empty destination inventory; it rejects a completed import retry rather than duplicating or overwriting data.

`node scripts/verify-import-files.mjs <private-import-directory>` performs offline three-way SHA-256 comparisons of retained originals, fresh source downloads and destination downloads. It also rejects missing/extra files. Success writes `file-verification.json` and `file-verification.sql`; it does not execute SQL. Operators must check the exit status before using those outputs. All 955 files (260,036,987 bytes) passed. Source downloads were read-only; no jobs, publications, credits or progression were replayed.

Recovery artifacts live in ignored `.local/imports/cfeddb44-f8b7-49d3-a3c4-7675b769feb2/`, outside the preview server's `dist/` root. `manifest.json` is the original relation manifest. `archive-records-text.json` is the canonical exact-text backup: all 5,024 rows were independently revalidated against all 28 original manifests after export. `source-files/` retains the initial downloads; `source-check/` and `target-files/` hold the fresh verification downloads. The file-verification report records the completed comparison. Keep these private and do not copy them into Git or browser storage.

Recovery resumed at storage archive ordinal 441 after confirming ordinals 1–440 already existed; all other relation archives were complete. It did not reinsert completed pages. Recursive CLI uploads append the local directory basename: uploading the bucket directory to that same bucket incorrectly nests it. Upload the workspace directory into the bucket root instead. Directory removal needs the prefix without a trailing slash in the installed CLI. Extra destination copies created during recovery were removed through the Storage API; final object count is exactly 955 with no misplaced prefixes. Do not replay this completed import. Check the private run status and manifests first after any uncertain tool response.

Live transactional tests passed existing inventory RLS/constraints and actual imported-owner/non-member reads, including private files. Fixtures rolled back and follow-up counts were zero. Owner access was tested using database JWT claims, not a real password login. Security advisor reports intentionally inaccessible archive tables as informational no-policy notices and an existing leaked-password-protection warning; no Auth setting was changed.

## Next work

Photo display and the existing quick-intake → Send to AI → review/return workflow are now migrated. The original GPT function and worker are deployed, and personal tab/form preferences and current research evidence are restored. Read [WORKFLOW-MIGRATION.md](WORKFLOW-MIGRATION.md) for the original source documentation, operation contracts, deliberate adapters, database grants and verification. Add the destination's server-side GPT key, then perform real owner/GPT/camera acceptance. The unified inventory/editor and Shopify publication connector are implemented; live Shopify credentials and acceptance remain. Read [INVENTORY.md](INVENTORY.md). Shows, Studio/social, general onboarding and remaining full-application parity are separate work.

References checked for this implementation: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [API privileges](https://supabase.com/docs/guides/api/securing-your-api), [changelog](https://supabase.com/changelog.md). The installed CLI generated the local migration at `20261112221902`; after remote application the snapshot was renamed to the actual server-assigned version `20261112223005`, matching migration history. Deployment and observed verification are recorded separately in STATUS.md.

Account presentation: after successful sign-in, Account remains available while choosing/creating a business workspace. Once a valid workspace is selected it hides automatically; Account in navigation reopens it for switching/sign-out. Signed-out/expired/canceled sessions still expose only the login panel. Panel settings opens shared minimization controls and uses the existing device/user/workspace layout repository; it stores no business data or credentials.
