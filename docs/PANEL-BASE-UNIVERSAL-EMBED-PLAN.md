# Panel-Base Universal Embed — development handoff

Historical development handoff; inherits [PANELBASE.md](../PANELBASE.md). For current implementation use [UNIVERSAL-EMBED.md](UNIVERSAL-EMBED.md); for active work use SPINE. Proposed tickets and original acceptance criteria are preserved, not a second active plan.

Repository: https://github.com/mayfairefinds-debug/panel-base
Reviewed main tree SHA: 7371d2bfe297afd49c142ad0d78f53afe34d3fcf; package version 0.7.0. Static review only; no tests executed or repository changes made.

## Goal
Install individual existing Panel-Base capabilities on third-party websites without replacing their themes, commerce systems, or layouts. Maine Vintage Toys is a potential consenting free pilot, not a committed customer. Do not create a second panel system or force predefined groups on users.

## Evidence and constraints
- Read AGENTS.md, README.md, docs/ARCHITECTURE.md, STATUS.md, SYSTEMS.md, KIT-API.md, PANELS-FLYOUTS.md, DISTRIBUTION.md, PLATFORM-SITES.md and CONNECTORS.md before editing. Follow existing layer rules, native modules, no new dependencies without justification.
- dist/components/panels.js: BasePanel uses shadow DOM and disconnect cleanup. dist/components/workspace.js: owner-scoped PanelWorkspace accepts HTMLElement and has dispose(). Reuse both.
- dist/tokens.css has :root and generic theme selectors; dist/library.css has global body/control/reset selectors. Never load either globally on a merchant site. Isolate in outer shadow root, derive host-scoped token stylesheet from canonical source; verify nested custom elements, inherited variables, fixed positioning, overlays/portals and focus behavior. Audit atoms/layout.js and atoms/overlays.js for body portals and global events. ThemeProvider in dist/platform/foundation.js accepts explicit host; do not mutate documentElement.
- dist/components.js exports existing components. dist/checklist.js and dist/extensions.js are canonical capability inventory; preserve original 194 IDs/counts. Embed metadata references them, not a duplicate component catalog.
- server/kit-assets.mjs and scripts/package-panel-base.mjs already define public distribution boundaries; build a separate allowlisted dependency-closure embed artifact, no Merchant modules, demo startup, secrets, private records or paid starter ZIP. Do not relax paid-download gates. Distribution of browser assets is inherently inspectable; do not promise DRM.
- docs/CONNECTORS.md defines provider-neutral metadata and server/connectors.mjs trusted execution. Merchant marketplace manager exists; MCP transport and universal marketplace architecture remain incomplete. No new browser credential handling.
- STATUS.md reports full-suite failures (47 file suites pass / 18 fail in recorded attempts). Establish baseline and distinguish preexisting failures from regressions. Do not claim clean suite without running it.

## Tickets (proposed IDs)

### PB-EM-001 — dependency audit
Inspect actual imports, custom-element registration collisions, global selectors, body portals, keyboard handlers, owner geometry, DOM readiness, observers and disposal. Record portability matrix by capability: ready, host adapter required, unsupported. Check local branch and compare remote main before work. Acceptance: dependency map and baseline test results; no rewrite.

### PB-EM-002 — isolated host
Add dist/embed/host.js and embed.css as composition outside kit. Mount an owned HTMLElement inside an outer ShadowRoot; reuse BasePanel and PanelWorkspace. Scope token values and light-DOM styles to embed; use canonical sources rather than hand-copying components. If a portal cannot be scoped, adapt its owning primitive with backwards-compatible explicit target. Acceptance: no host DOM/style changes outside owned node, closed flyout doesn't block host clicks, keyboard focus/escape and mobile scrolling work, no body lock on normal flyout. Host collision tests.

### PB-EM-003 — manifest and installable registry
Add versioned, bounded JSON manifest validation and allowlisted feature factories. Reference canonical library IDs; support initial text content, safe links, panel/flyout, user-selected placement. No eval, arbitrary remote JS or unsanitized HTML. Reject unsupported versions and invalid URLs/config; explicit error. Acceptance: validation and config roundtrip tests.

### PB-EM-004 — loader and lifecycle
Add dist/embed/loader.js and runtime.js. Proposed API mount({target,manifest}), update(manifest), dispose(); keep one runtime per explicit instance and load dependencies on demand. Bootstrap after DOM ready, handle duplicate script safely, fail open (host website unaffected) and abort requests. Check collisions with already-installed base-* elements and fail gracefully on incompatible versions. No global document event interception. Acceptance: repeat mount/update/dispose, missing assets, CSP, offline, duplicate loads, multiple instances, no leaks. Proposed install snippet uses version-pinned HTTPS script and public config URL; endpoint does not yet exist.

### PB-EM-005 — selection and preview
Add install/export action to existing library, reusing controls and preview. User selects and configures capabilities and placement; export JSON and copy code. Do not invent a second editor or impose layout. Local config/export first; hosted editing deferred. Acceptance: preview uses same runtime as install; exported manifest recreates selected features.

### PB-EM-006 — packaging
Add scripts/package-embed.mjs and npm script package:embed; deterministic versioned public artifacts with checksums, correct MIME/CORS for modules, explicit CSP needs, no private files. Offer self-hosting. Existing Base and Shopify releases unchanged. Prepare only; no production publishing without approval. Test package from a separate origin and subdirectory. Target small loader, lazy imports; measure network and layout shift rather than promising arbitrary budgets.

### PB-EM-007 — Square pilot
Start with owned test Square Online site and manual header/footer code or embedded code block. Confirm current plan access and actual CSP behavior. Manual docs: https://squareup.com/help/us/en/article/6957-add-custom-tracking-code-to-your-website ; https://squareup.com/help/us/en/article/6899-add-external-content-and-widgets-with-embedded-code-in-square-online-store . Square Snippets API https://developer.squareup.com/docs/snippets-api/overview is early access, excludes checkout, requires marketplace approval for listing; avoid internal selectors. Test home/catalog/product/mobile navigation, cart and checkout unchanged; no data collection, no merchant credentials, easy remove and rollback. Only install on Maine Vintage Toys with owner permission. Pilot one owner-selected feature. Free access to pilot does not mean making paid ZIP public.

### PB-EM-008 — optional Square commerce connector
Only after pilot confirms demand. Inspect existing server/merchant/marketplace-manager.mjs, server/connectors.mjs, dist/core/connectors.js, workspace connection contracts. Start read-only catalog/inventory via server-owned OAuth, least privilege, workspace authorization and token encryption/revocation. Keep provider identifiers/locations and stock semantics explicit. Writes require approved operation, idempotency and reconciliation. Separate from public embed. Verify official Square API scopes at implementation time.

### PB-EM-009 — optional hosted config
Only if requested: per-site public manifests, authenticated owner edits, tenant isolation, revision history and rollback, safe immutable release URLs, cache policy, disable switch. Never expose private data via public manifest. Hosting and entitlement choices need owner approval.

### PB-EM-010 — future MCP
Expose permitted feature metadata, preview/export operations and explicit authorized install/update/remove through existing boundaries. Transport is not implemented. Do not let model execute arbitrary code or bypass authorization. Defer until manifest and lifecycle contracts stable.

## Verification and completion gate
Run npm run check, npm test, relevant browser checks (npm run test:browser, npm run verify:package, npm run check:shopify where applicable), plus new fixture with intentionally conflicting styles and host controls. Test two embeds, focus return, reduced motion, mobile, screen-reader naming, mount/dispose, remote failure, cross-origin module loading and rollback. Confirm zero unexpected commerce mutations. Update docs/SYSTEMS.md, STATUS.md, relevant API/distribution contracts and examples; record exact commands/results and untested paths.

## First milestone
A plain third-party HTML fixture loads a version-pinned script and opens one existing Panel-Base flyout with user-selected content without global styles, host interaction changes, backend or account. Removing the script removes the feature. Then validate on owned Square test site. Stop and review before commerce integration, hosted platform, or marketplace distribution.

## Implementation checkpoint — 2026-11-27

The original handoff above is preserved. [Implementation contract and evidence](UNIVERSAL-EMBED.md) describe the local result and its limits.

| Ticket | Current outcome |
|---|---|
| PB-EM-001 | Local dependency/portability audit, cached main comparison, clean unrestricted baseline; matrix and package checksums |
| PB-EM-002 | Owned outer shadow host; original panel/workspace; isolated canonical tokens; scoped preview Escape |
| PB-EM-003 | Bounded versioned public manifests; allowlisted panel/flyout factories, plain text/safe links, canonical IDs |
| PB-EM-004 | Mount/update/dispose, cancellation, DOM readiness, duplicate handling, removal rollback and collision refusal |
| PB-EM-005 | Library install/export link; native local editor, real runtime preview, JSON download and installation-code copy |
| PB-EM-006 | Separate deterministic self-hostable versioned ZIP, checksums, dependency closure and extracted cross-origin/subdirectory checks |
| PB-EM-007 | Pilot instructions prepared; actual owned Square site, plan/CSP confirmation and storefront acceptance remain external gates |
| PB-EM-008 | Deferred as specified: review demand after pilot, then approve commerce integration |
| PB-EM-009 | Deferred as specified: no hosted configuration platform requested or ownership/hosting decision made |
| PB-EM-010 | Deferred as specified: no MCP transport; preserve independent agent work |

Owner clarification: addon does not keep its own durable visitor/business data. Current public configuration is site-owned; runtime is memory-only. Future private-data features must pass authorized requests to the owning service. No production publication, merchant-site change or commerce mutation was performed.

Owner clarification, 2026-11-27: delivery acceptance and universal capability development are parallel workstreams. PB-EM-007 acceptance gates Square installation, not further capability work. Hobby Phase 1 reuses and extends the completed PB-EM-001–006 mechanisms additively; see SPINE.md. The original baseline receipts and archive remain preserved.
