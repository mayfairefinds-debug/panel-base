# Architecture

**Current target direction (2026-11-23):** Read [User-owned composition direction](COMPOSABLE-WORKSPACE-DIRECTION.md) before planning structural changes. The separate Base and Merchant programs described below are the current implementation baseline, not the long-term product boundary. Merchant's Square is intended to become a composed PanelBase workspace; direct human capability discovery and optional Planner/Guild delegation share underlying operations. Preserve service ownership and security boundaries during migration.

Merchant marketplace direction is recorded in [MARKETPLACE-ARCHITECTURE.md](MARKETPLACE-ARCHITECTURE.md): central application services own inventory, approval, rules, reservations and durable synchronization; marketplaces are capability-based adapters on the existing connector boundary. Etsy is the next adapter. Current Shopify stock ownership and browser-owned publication work are migration baselines, not the target architecture.

Panel Base and Merchant’s Square are separate programs sharing one kit implementation. Base starts independently on port 4174; Merchant keeps its existing 4173 origin and owns all account/business services. See [PROGRAMS.md](PROGRAMS.md) for entry points, dependency guards and delivery behavior.

Read this first when changing structure. The full seven-layer kit extends this original map: see [START-HERE.md](START-HERE.md), [LAYERED-KIT.md](LAYERED-KIT.md) and [KIT-API.md](KIT-API.md). For individual behaviors, read [SYSTEMS.md](SYSTEMS.md). Earlier custom-element APIs remain in [COMPONENTS.md](COMPONENTS.md).

## Layers

| Order | Layer | Owners / responsibility |
|---|---|---|
| 1 | Foundation | core/* pure data, geometry and rules; platform/* browser adapters/hooks; tokens.css theme contract |
| 2 | General UI | atoms/* native-control styling, layout, text/icons, input semantics, overlays and navigation |
| 3 | Universal display | display/* values, measures, series, collections and descriptor rendering |
| 4 | Charts | charts/* shared parts/marks, original SVG families, stateful graph/table shell |
| 5 | Workspace | components/* panels/flyouts, content lifecycle, owners, canvas and general compositions |
| 6 | Alive and fun | effects/* optional motion, ambient/reward/personality, reduced motion and cleanup |
| 7 | Business presets | presets/* data-only labels, priorities, simulations and general-atom configurations |
| Outside kit | Application composition | Root page modules connect sources, state, settings and persistence; no server authorization here |

Imports flow from composition into reusable components and adapters, then into core. Components never import app.js or storage. Content's optional JSON method uses the small anonymous JSON adapter. It can be replaced with an application-owned service that passes a Node to `mount()`.

No build step, dependencies, framework, global application singleton, generated templates, or third-party copied component code. Custom elements use shadow DOM for their chrome and slots for application-owned content. `components.js` is a convenience barrel; individual modules can be imported directly.

The canonical `/library.html` contains the supplied 194-entry sheet. `/layers.html` demonstrates all seven layers and binds the same preset/source to a general renderer, a panel and an explicit small summary. The earlier `/system.html` remains a focused information workbench (SYSTEM-WORKBENCH.md). Static import direction and cycles are checked by tests/layers.test.mjs. The user's complete sheet supersedes the earlier introduction-only document; implementation/example coverage is recorded in the master checklist.

Notes content relationships live in `core/note-structure.js` and the existing Notebook, not workspace geometry. Portable note views and the board consume that shared source for version-bound boxes, independent cut notes, logical links and identity-preserving sheets. The Notes page owns IndexedDB/backup lifecycle; panel controllers retain their generic geometry/focus responsibility. Existing notebooks gain default relationship/view-draft metadata without migrating assets or ownership. Read NOTE-WIDGET.md and PROGRAM-NOTES.md.

Panels compose shared surface/scroll styles, native select, icon button and independent tab atom. `core/docking.js` is the single edge table. `components/panel-styles.js` generates directional geometry and reads size/span/inset/gutter/motion tokens. `PanelWorkspace` owns measured tab packing, owner-responsive stacking and scoped Escape; app.js no longer implements these policies. See ATOMS.md and ATOM-API.md.

## Data flow

Demo interval → DataChannel.update → subscribers → metric.value → text rendering.

Explicit source snapshot → panel.summary → adaptive summary atom → minimized tile, data-bearing tab and small preview. Core chooses detail from available size; the source owns metric priority and accuracy. Full panel DOM remains mounted through minimization/docking; no content is cloned or scraped. Read INFORMATION.md for this contract.

User input → app settings/layout state → local repository → versioned browser snapshot.

Panel event → workspace orchestration → tab positions, activity list, persistence.

Content operation → previous resource disposed → placeholder/mounted/loading/error state. Replaced JSON requests are aborted and cannot overwrite newer content. Hiding a panel does not unmount its children; removing its content host does dispose mounted resources.

## Accounts and later layers

The Base demo’s profile shell remains independent of real accounts. Merchant’s Square has separate account/inventory composition at `/merchant.html`, backed by `dist/merchant/` and `supabase/`: minimal Supabase email/password signup, explicit password sign-in, an in-memory session controller, membership RLS and a read-only repository. The verified owner has a provisioned private workspace and imported inventory. Trusted preservation code in `server/preservation.mjs` maintains a private source archive, file-verification gate and transactional inventory projection; it is not mounted as a browser endpoint. Reusable kit modules import none of this application code. Read [MERCHANTS-SQUARE.md](MERCHANTS-SQUARE.md).

The existing intake/research/review service is now adapted under `server/merchant/router.mjs`, with retained application rules under `dist/merchant/legacy/` and native Base form/panel composition in the Merchant entry. `/api/merchant/` accepts an explicit bearer/workspace binding, verifies Auth and membership per request, and invokes the original operation sequence. Personal settings and scoped working-photo drafts are durable; authentication and fetched inventory remain in memory. Database versions/history and deployed original GPT workers own authoritative writes. This expands the original SELECT-only foundation deliberately; it does not introduce business logic into kit atoms or React into the runtime. Read [WORKFLOW-MIGRATION.md](WORKFLOW-MIGRATION.md) before modifying or asking about existing behavior.

Add identity/session and domain services outside visual components. The composition layer will pass authorized data and capabilities to components. A future authenticated repository can replace local persistence through an adapter; changing the visual components should not be required.

Before that work, decide provider, anonymous behavior, ownership (user vs workspace), server authorization, secrets, sign-out cleanup, and conflict handling. A client-side permission flag cannot enforce access. Never store server secrets in these static files.

## Portability

The owner's Base program now deploys to Cloudflare Workers Static Assets through separate original deployment tooling under `deployment/` and `scripts/`; see [PUBLISHING.md](PUBLISHING.md). Source is local, publication is explicitly chosen, and the live marker identifies the verified package. The adapter imports no Merchant service and changes no kit dependency. It is not a customer updater, hosted page editor or shared-data service.

Site distribution supports copying ordinary public web files to a suitable standard host. The first [standalone Base package](DISTRIBUTION.md) is implemented through an original local release builder: unchanged Base browser program/kit/examples, upload-only ZIP, editable starter, integrity manifest and optional Node preview. Neither the reusable kit nor this browser-local installation requires the original platform or a specific vendor to render. Full private backups and server secrets are excluded. See [the portable site proposal](PLATFORM-SITES.md) for later optional data/backend and deployment adapters. Customer workspace exports, hosted project editing, deployment automation and automatic engine updates remain unimplemented; this package supports manual copy updates.

Copy the desired component plus its imports. Tokens are optional because component styles have fallbacks. Use `tokens.css` to share themes. app.js and the demo page are optional. The content host's mounted DOM lives in its shadow root; include its styles there or use a custom element that owns its own styling. Slotted panel content remains in light DOM and uses the host application's styles.

Panel hosting requires a positioned container with nonzero dimensions. `PanelWorkspace` chooses stacked mode using owner width and a configurable threshold. Standalone panels retain declared layout rather than guessing from viewport media queries. Stacked floating panels are relative; stacked flyouts use the viewport, offset by `--workspace-top` (zero by default). The lab disables stacking to demonstrate a bounded independent owner.

## Panel placement and program defaults

In the base program, visible tools and header groups are movable panels composed from reusable atoms. The top bar is a panel placement area. It uses the same `base-panel` identity and content as floating and edge placements. Compact bar presentation belongs to the panel; row packing, ordering, drop targeting and reserved canvas space belong to `PanelWorkspace`. Atoms remain unaware of placement and persistence.

Programs supply first-run panel contents, positions and order. Saved user arrangements take precedence on reload; changing program defaults does not reset an existing arrangement. The explicit Layout action restores the program defaults while preserving notes. Older snapshots receive defaults only for newly introduced header panels. Source updates remain application-owned and continue across placement changes. Bar placement is additive; the four physical flyout edges retain their contracts.

## Connector service boundary

Public storefront commerce is separate from Merchant's private business connectors. `platform/shopify-storefront.js` provides tokenless public product/catalog reads and explicit single-item cart creation; the owning site supplies `storefront-config.js`, `purchase.js` and normal panel composition. No Admin credential, buyer persistence or payment authorization enters the kit. See [STOREFRONT.md](STOREFRONT.md). Future purchase verification/private downloads belong on a trusted service, not in this public adapter.

`dist/core/connectors.js` defines copied public operation metadata. The optional trusted-host dispatcher in `server/connectors.mjs` consumes that core without exposing server code, tokens or account stores to the UI kit. UI and AI requests invoke the same provider handlers. Providers and writes are disabled unless explicitly enabled; a host authorizer is required. No endpoint, account system or real provider adapter is mounted by the preview. See CONNECTORS.md for the contract and the decisions required before connecting an account.

The workspace imports individual components it actually uses; `components.js` remains an optional convenience barrel for consumers that want the full set. Importing a reusable visual does not require importing the connector service.

## Profile/player and communication composition

The base program's profile and communication shell uses native atoms inside the existing panels. `core/personal.js` validates session presentation data and explicit external handoffs. Reusable editors own drafts, revisions and method lists, never authentication, browser persistence or provider tokens. Application composition supplies the unconfigured player extension sections (skills, levels and Player bag); future host adapters may supply actual profile commits and custom communication method types. No XP rules, business inventory or reference-app implementation is imported. See PROFILE-COMMUNICATIONS.md.

The user's current choice is session-only profile/contact data. Layout snapshots store their panel geometry/alignment only. A future account/social service must define durable identity, ownership and public projections separately before these values become authenticated or shared data.

## Optional monetization presentation

`core/monetization.js` validates public resource/pack catalog data; `presets/monetization.js` supplies labeled examples; `components/token-packs.js` renders a disabled-by-default preview. Application composition owns the preview preference, wallet launcher and ordinary panel creation/layout. The enabled checkbox controls presentation only. No wallet, payment, token ledger, billing authorization or player progression is held in this UI or its browser snapshot. Consumable resource units and entitlement-style bundle contents are metadata for future host systems. See MONETIZATION.md before implementing real commerce.

Merchant inventory now combines bounded private records with live Shopify variants in application composition. `server/merchant/shopify-connector.mjs` registers the provider with Base’s trusted connector dispatcher; both manual calls and future authorized AI callers share its operation definitions/executor. Edge handlers own provider secrets and verify explicit store/workspace binding. Full catalog replication is unnecessary. Publication uses a preview, reviewed version and service-only lease/atomic completion. Read [INVENTORY.md](INVENTORY.md).

Shows remains application composition: a native Base board consumes retained business rules and the existing catalog connector; it stores only the caller's show settings through versioned invoker RPCs. General preference saves merge atomically without overwriting show plans. Source data stays separate from reusable atoms. Read [SHOWS.md](SHOWS.md).

Merchant’s Square’s API & connectors composition now manages workspace-owned encrypted credentials. Private SQL RPCs enforce membership, active Auth sessions and owner/admin management; provider functions resolve those credentials without a customer-global fallback. Solo-account workspace creation is explicit and narrowly authorized. Read [WORKSPACE-CONNECTIONS.md](WORKSPACE-CONNECTIONS.md).

Searchable collections keep pure explicit-field query rules in core, native tagged search in atoms and table/card composition in components. Merchant owns image adapters, session-scoped drag tickets and show planning actions. Inventory supplies the shared catalog to Shows; there is no second catalog loader in the running application. See COLLECTIONS.md.

Merchant persistent login is owned by server/merchant/{persistent-sessions,session-store}.mjs and the application platform adapter, not atoms. Opaque HttpOnly cookies reference encrypted single-host server records; browser refresh tokens are prohibited. In-memory access renewal keeps existing authenticated sources in their own account scope. See PERSISTENT-LOGIN.md.

Merchant's shared read cache and session-scoped change feed live in application platform adapters, not atoms/components. Server authorization and write preflight remain authoritative. Persistent host sessions now require origin/action/session-bound browser-key challenges. See CACHE-AND-SESSION-SECURITY.md for the memory-only cache, browser-key storage distinction and threat limits.

## General groups and function extension area

Group membership/spatial metadata and geometry calculations live in core; PanelWorkspace applies bounded movement/attachment to the same mounted panels. Native group controls contain no knowledge of cameras, inventory or provider actions. Layout adapters persist metadata in the host's existing scope. See PANEL-GROUPS.md.

The User functions area is a reserved reusable action slot. Panel Base leaves it empty. Merchant supplies its existing Send current input to AI operation from application composition. The builder is explicitly deferred; no executable definitions or arbitrary source are saved. Generic components do not infer business meaning from group membership. Merchant now supplies shared item context and separate Cameras, Input inventory, Queue and Item viewer panels. Hover uses a temporary read-only overlay; explicit selection offers Save/Keep draft/Stay. Existing inventory/review editors retain scoped drafts and authoritative versions. Reusable collection callbacks report inspection intent only; application composition owns business meaning, caching and writes. Read ITEM-VIEWER.md.

Merchant compact workspace geometry is application composition in `merchant/workspace-settings.js`, using the shared snapshot API. It never resets an existing saved arrangement implicitly or remounts editors. Scoped native disclosures and responsive field grids compact the same review form; generic panels/atoms have no Merchant geometry or business logic. See ITEM-VIEWER.md.

Merchant prepaid access is application/service code, separate from Base's disabled pack preview. The private billing schema owns user wallets, ledger, purchase intents and research reservations; job completion/failure and allowance settlement share a transaction. OAuth handoff/password recovery belong to the host, encrypted renewal to application platform/Edge, and business panels compose native controls. Neither a UI balance, XP counter, workspace-owner role nor a redirect authorizes paid access. Read MERCHANT-BILLING.md.

## Native Shopify theme composition

`themes/panel-base-shopify/` is an independent Liquid/JSON composition outside the kit. `scripts/build-shopify-theme.mjs` exports the canonical token CSS and packages only Shopify theme directories; it does not import the application workspace, Merchant services or storefront adapter. Shopify owns all commerce data and form processing. The local LiquidJS fixture is optional development tooling and is excluded from runtime/distribution. [Theme contract and acceptance boundaries](SHOPIFY-THEME.md).

UC-18 logical panel ownership extends the same direct-child BasePanel/PanelWorkspace housing. Pure placement/clamping stays in core/panel-geometry.js; internal components/panel-ownership.js tracks explicit DOM-owner references, visibility/focus and cleanup through the existing workspace controller. No DOM reparenting, second panel/runtime or data store. Public contract: PANEL-OWNERSHIP.md.

## Development architecture enforcement (candidate)

Pinned source: d2d0865f27fa6c45e3e374b6091a2bd1471f11b1. Run `node scripts/check-architecture.mjs` or `node --test tests/architecture-baseline.test.mjs` (also included in npm test). The 115 path candidates in tests/architecture-baseline.json cover existing HTML surfaces, root and embed JS (including support modules), native theme roots, host launchers, deployment and backend function entries. Existing paths are grandfathered, not blanket architecture approval. New or removed candidates need explicit review. New reusable layer modules are not banned. Catalog validation uses the existing projection; it does not prove coverage of every public export or independently freeze checklist IDs.

Reviewer must compare guardrail and baseline changes against an independently obtained trusted revision. baselineExpansion is a pure comparison helper, not a protected CI gate. No security policy is enabled; an agent can still change these checks. No automatic baseline growth. Limitations: conservative path rules can flag legitimate helpers; dynamic routes/mounts, arbitrary other entry locations, semantic duplicates and unregistered exports are not comprehensively detected. Existing layer/program/distribution/embed checks remain authoritative for their scopes. No provider operation, release behavior or UC-20 change. Fresh tests pending.

The baseline also freezes original ID/name identities (194 master entries and 35 checkpoint extensions); additions remain allowed in the live catalog, but changing the frozen identity requires review. This is development evidence derived from the pinned inventory, not a second runtime registry. `policyChanges` compares independently supplied baseline objects; removals of entry paths are permitted by that comparison but still require review. No independent enforcement is implied.

Independent review tooling: `node scripts/review-architecture.mjs TRUSTED_SHA CANDIDATE_SHA` reads committed Git objects without executing candidate code. Run the reviewed copy from an independently controlled checkout; exact trusted SHA is chosen by reviewer, not implementing agent. Nonzero means review required or baseline violation, not necessarily malicious behavior. Guardrail path coverage is conservative and incomplete; ordinary catalog edits intentionally require review. This is a local review aid, not a GitHub protection policy or an automatic approval mechanism. Candidate runtime checks must still run separately in an isolated environment.

Phase 6 adversarial candidate: independent reviewer now flags added mount/registration/admission syntax in changed dist/apps/server source, including direct document body insertion, custom-element definitions and new workspace/feature-host construction. This conservative line scan catches some existing-file entry expansion but is not a JS parser or complete mount inventory; computed calls, multiline forms and other locations can evade it. Review findings are advisory until independent enforcement exists. Tests authored; no runtime changes.

Reviewer provenance refinement: the reviewed script's own checkout must be clean and at exactly TRUSTED_SHA, even when candidate Git objects are supplied from another local repository. Keep receipt files outside that checkout. Git replace objects and external diff/text conversion are disabled for the committed review. Candidate tree entry modes are inspected for nonregular entry candidates. These checks improve provenance but do not independently authorize the trusted revision or replace repository protection; a compromised reviewer environment is out of scope. Node/Git integration execution remains pending.
