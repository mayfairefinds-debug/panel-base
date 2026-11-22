# Panel Base Shopify: repository audit and implementation map

Date: 2026-11-19. Scope: Phase 0 / first work package of [the supplied master plan](Panel_Base_Shopify_Theme_Master_Plan.md). Source inspection and baseline checks only. No theme, storefront, credential, price, deployment or production data was changed. This document records the Phase 0 baseline; paths described as proposed were absent at that audit. The later local prototype and its remaining store acceptance are tracked in [SHOPIFY-THEME.md](SHOPIFY-THEME.md).

## Recommendation

Proceed with a separate, original Liquid theme beside the existing applications. Reuse the design tokens and selected visual primitives; render commerce and important content in Shopify's initial HTML. Start with one complete home → collection → product/variant → cart → checkout-entry path, then broaden templates and merchandising. Build the optional Local Theme Workspace after the theme is installable and its settings model is stable.

Keep the current repository structure. Do not move the existing kit into new packages or replace its workspace engine merely to match the master plan's illustrative tree. The first theme can use a small deterministic asset-export step. Extract shared tooling only when both outputs actually need it.

The proposed $39.99 direct-distribution theme is a separate product direction, not a replacement price for the existing $5 standalone kit. No price or license has been changed. Before selling either download, finish its payment/delivery and support/license terms; that does not block a local theme prototype.

## 1. Observed architecture and corrections to planning assumptions

| Subject | Evidence in this checkout | Consequence |
| --- | --- | --- |
| Framework | package.json uses ESM and Node scripts with no declared runtime dependencies. dist/app.js composes native DOM/Web Components. | No React/Flutter conversion or framework rewrite is needed. |
| Layers | docs/ARCHITECTURE.md, docs/KIT-API.md and tests/layers.test.mjs define the seven-layer import direction. | Theme code stays outside the reusable kit. Preserve the 194-entry baseline registry. |
| Panel chrome | dist/components/panels.js creates a shadow root, slots existing content, handles docking/resizing/minimization and cleans resources. | It is not a Liquid section or a merchant page model. Reuse selectively, not by transplanting the whole application. |
| Workspace | dist/components/workspace.js handles owner-scoped geometry, stacking, grouping and layout changes. dist/app.js owns the demo IDs, feeds and persistence. | Customer storefronts should not require this entire desktop workspace or its demo data. |
| Styling | dist/tokens.css defines colors, spacing, geometry and motion. dist/components/panel-styles.js emits shadow-root CSS and imports atom CSS through a module-relative URL. | Tokens are directly exportable; shadow CSS needs deliberate adaptation and dependency handling. |
| Browser state | dist/platform/storage.js and layouts.js use origin-local storage; notebooks.js owns IndexedDB notes. | This is not Shopify merchant configuration or remote theme version control. |
| Real accounts | dist/merchant/main.js, server/merchant/, supabase/ implement Merchant's Square Auth, memberships, inventory and provider credentials. | Keep these in the separate Merchant app; the theme needs none of them. |
| Public Base identity | dist/app.js and docs/PROFILE-COMMUNICATIONS.md use a session-only profile/communication shell. | The plan's existing Base Supabase/community claim is not established. No implemented community was found to migrate or duplicate. |
| Attribution | dist/index.html has a normal removable Made with Panel Base link. | Preserve this existing standalone behavior. Independently distributed theme attribution should be separately opt-in; official Theme Store rules differ. |
| Public commerce example | dist/platform/shopify-storefront.js plus storefront-config.js/purchase.js provide a tokenless headless reader and explicit checkout preparation. deliveryReady is false. | Useful experience and tests, but a native Shopify theme should use Liquid/native cart routes instead of this owner-specific headless configuration. |
| SEO | dist/core/product-seo.js is portable. Merchant's checker/approval SEO integration is separate; the activated functions are recorded in STATUS.md. | A theme can render saved Shopify SEO and product data without installing Merchant or calling its AI service. |
| Existing packaging | scripts/package-panel-base.mjs, scripts/release/{zip,verify,serve}.mjs build strict, deterministic standalone ZIPs. | Reuse generic archive/hash primitives. Create a distinct theme file-selection/packaging contract. |
| Existing deployment | scripts/cloudflare-release.mjs and publishing-status.mjs distinguish local and published Base assets. | Preserve manual publishing. These do not stage or synchronize a Shopify theme. |
| Actual Fire source | docs/SYSTEMS.md identifies /home/finds/Projects/mff-site as the current customized Fire storefront; this repo also retains an older composition. | Do not mistake the older Mayfaire composition for the active theme or overwrite the separate project. |
| Theme tooling | No themes/, packages/, tooling/, Shopify theme configuration or Shopify CLI executable was found on PATH. | Native theme scaffold, CLI setup and Shopify preview acceptance remain work to do. |

The existing app is more portable than the plan assumed, but the local merchant theme-editing product does not already exist. It must be built as an explicitly authorized tooling layer, not relabeled browser-local layout persistence.

## 2. File-based component reuse matrix

| Existing source | Reuse decision | Shopify conversion |
| --- | --- | --- |
| dist/tokens.css | Reuse from one canonical source. | Export theme asset; map reviewed native settings to CSS variables. Retain reduced-motion and contrast checks. |
| dist/atoms/{atoms.css,inputs.js,ui.js} | Reuse applicable visual rules and semantics, after inspecting each dependency. | Essential controls and content should be Liquid/native HTML, with theme-specific selectors; do not load JS just to produce a button. |
| dist/atoms/icon.js; dist/favicon.svg | Candidate original icon source. | Emit selected SVG snippets/assets; audit rights and accessibility per icon. Do not automatically ship brand artwork. |
| dist/components/panel-styles.js | Reuse design decisions, not its absolute workspace geometry wholesale. | Theme-specific panel shell CSS for sections/cards. Preserve the current component implementation. |
| dist/components/panels.js | Optional progressive enhancement only after a focused spike. | Never put purchase-critical content exclusively behind JS, draggable chrome or a closable desktop panel. Native merchant section ordering drives the first version. |
| dist/components/{workspace,panel-group-tabs,panel-header-tabs}.js | Keep the full workspace in Base; evaluate small behaviors individually. | Native sections/blocks and selected tabs/disclosures with editor lifecycle support. |
| dist/components/preview.js | Candidate for nonessential previews after semantics review. | Product quick-view/cart interactions need the correct dialog/focus behavior, not a tooltip-only role. |
| dist/components/item-collection.js; core/collection-query.js | Reuse layout/search experience and tests, not its whole client-side dataset model. | Liquid product cards, pagination, collection filters/sort and real product links. Do not fetch an entire merchant catalog into the browser to recreate Shopify search. |
| dist/core/product-seo.js | Portable suggestion primitive, optional for tooling. | Theme reads Shopify page_title/page_description/canonical_url and product data; metadata changes stay in merchant/admin tooling. |
| dist/platform/shopify-storefront.js | Retain for independent/headless sites; not the native theme commerce layer. | Liquid objects, Shopify product forms and Ajax Cart/section rendering where enhancement is useful. |
| dist/platform/{storage,layouts}.js | Retain for Base. | Merchant storefront settings belong to Shopify theme settings/JSON templates; visitor preferences must not become store-wide configuration. |
| dist/{app,index,style,purchase,storefront-config}.* | Do not use as a theme entry point. | New layout/sections/templates, no demo sales feed, owner product IDs or source-site configuration. |
| dist/merchant/, server/merchant/, supabase/ | Exclude from theme ZIP and storefront requests. | Optional separate authorized tool only. No storefront dependence on developer Auth or private catalog mirrors. |
| scripts/release/{zip,verify}.mjs | Reuse archive/hash infrastructure with theme-specific selection. | Theme ZIP has Shopify's normal root directories; operator receipts and merchant backups remain outside it. |

Current ESM imports and atomStyleURL assume the existing relative asset graph. Shopify serves theme assets differently. The first version should export simple CSS/icons; any later shared JS export needs an explicit asset-URL/import transformation and tests. Copying all dist/ files into assets/ is not a conversion.

## 3. Theme conversion and data ownership

Shopify owns products, variants, stock, collections, media, cart, customer accounts and orders. Liquid renders the saved store data. Theme settings and JSON templates define merchant presentation. Dynamic product/collection sources should be connected at their supported section/block scopes; do not assume every general theme setting supports them. [Shopify dynamic sources](https://shopify.dev/docs/storefronts/themes/architecture/settings/dynamic-sources).

| Existing experience | Theme equivalent |
| --- | --- |
| Movable panels | Distinctive panel-styled native sections/blocks; layout presets and responsive settings. Free-positioned editing is deferred. |
| Creation/item viewer | Product template with real media, options, variant availability, quantity and purchase form. |
| Collection list | Paginated collection template with real product links, filters and sort. |
| Unique-piece bag | Shopify cart and stock/checkout rules; support arbitrary merchant quantities and variant types. |
| Owner story tabs | Native rich-text/image sections or blocks using merchant-owned content. |
| Profile/community launcher | Shopify customer account link; optional external Panel Base website link for a direct edition. No fabricated community login. |
| Static metadata generator | Native Liquid head metadata and product structured data. Existing SEO overrides win; content remains available before JS. |

A native theme should work without an Admin token, Supabase account, paid AI integration, developer API or running local computer. Optional description/SEO tooling writes to Shopify through its own reviewed account workflow; the theme consumes the resulting ordinary Shopify fields.

## 4. Architecture alternatives and decision

| Alternative | Fit | Decision |
| --- | --- | --- |
| Drop the Base app into a theme | Carries absolute workspace behavior, JS-rendered composition, owner-specific commerce settings and a different asset graph. | Reject for the core storefront. |
| Replace Base with a new framework/monorepo package tree | Large unrelated migration, with no demonstrated prerequisite. | Reject for the first theme. |
| Original native Liquid theme using exported design tokens and selected primitives | Preserves Base while using Shopify's existing commerce/editor/data model. | Recommended. |
| Start from approved Skeleton Theme | Possible route under current Shopify originality rules, but introduces external source/provenance decisions. | Not necessary yet; original implementation fits this repository's working rules. |
| Build a complete local visual editor first | Defers testing whether the theme actually shops well and fixes an unstable settings format too early. | Defer until the storefront/settings contract works. |

Decision: add themes/panel-base-shopify/ and narrowly scoped scripts, retaining apps/ and dist/ as-is. Generate the common token asset from dist/tokens.css. Theme-specific Liquid/commerce CSS remains in the theme. Separate release identities and manifests; no automatic cross-deployment.

## 5. Proposed file-by-file implementation sequence

These are a work breakdown, not created files or a completed theme.

| Work package | New/proposed files | Dependencies and acceptance |
| --- | --- | --- |
| T1: theme boundary/build | themes/panel-base-shopify/.shopifyignore; scripts/build-shopify-theme.mjs; tests/shopify-theme-build.test.mjs | Strict allowed output, generated token asset, no private/Merchant/owner configuration. Existing Base package output remains independent. |
| T2: native shell | layout/theme.liquid; config/settings_schema.json; config/settings_data.json; assets/theme.css; locales/en.default.json; locales/en.default.schema.json | Required Shopify layout placeholders, real language/routes, theme settings and metadata; semantic initial HTML. No developer domain baked into canonical tags. |
| T3: navigation | sections/header.liquid; sections/footer.liquid; sections/header-group.json; sections/footer-group.json; snippets/icon.liquid | Store menus/account/cart links, mobile keyboard navigation, configurable footer and explicit direct-edition attribution choice. |
| T4: first merchandising panels | sections/panel-hero.liquid; sections/panel-featured-collection.liquid; sections/panel-rich-text.liquid; snippets/card-product.liquid; templates/index.json | Three useful configurable modules with real selected resources and good empty states. Readable without JS. |
| T5: core shopping path | sections/main-product.liquid; snippets/{price,product-media}.liquid; templates/product.json; assets/product-form.js | Multiple/unavailable variants, product media, quantity, accessible validation and Shopify product-form/cart behavior. No inferred SKU/variant identity. |
| T6: catalog and cart | sections/{main-collection,main-search,main-cart}.liquid; snippets/pagination.liquid; templates/{collection,search,cart}.json; small optional cart enhancement asset | Pagination/filter/sort/search, line changes/removal, discounts and checkout entry. Functional native form fallback. |
| T7: remaining templates | sections/{main-page,main-blog,main-article,main-list-collections,main-404,main-password}.liquid; corresponding templates; gift-card support where required | Complete navigable store, native account integration, app blocks/Custom Liquid in reviewed contexts, localization. |
| T8: theme release | scripts/package-shopify-theme.mjs; tests/shopify-theme-package.test.mjs; docs/merchant-install.md; theme changelog/license/support materials | Reproducible installable ZIP, root structure, version/checksum and clean-store setup. No runtime credentials or merchant-specific settings in sold artifacts. |
| W1: local workspace model | tooling/local-workspace/{manifest,compare,snapshots}.mjs; tests/theme-workspace.test.mjs | Only after T1–T7 stabilize; source identity, pure three-way comparison, explicit tombstones and immutable backups. |
| W2: authorized Shopify adapter | tooling/local-workspace/shopify-cli.mjs; separate environment/auth configuration | Supported CLI authorization, explicit shop/theme selection, no tokens in files/logs/ZIPs. Install/discover CLI when this phase starts. |
| W3: staged update flow | tooling/local-workspace/{pull,plan,stage,publish}.mjs; tests/theme-workspace-flow.test.mjs; docs/merchant-local-edit.md | Fresh remote comparison, reviewed change set, unpublished staging, verified preview, separate publish decision and retained prior theme. |
| W4: friendly wrapper | apps/local-theme-workspace/ only if a concrete host is selected | Reuse Base controls/panels for a local UI; do not present a static web page as authorized filesystem/theme-admin access. |

The first implementation milestone is T1–T6 as one usable purchase path; T7 completes the broader storefront before calling it a sellable theme. A proof store should start with representative jewelry, but templates must also handle general catalogs. No support/price promise is inferred from a successful prototype.

## 6. Local Theme Workspace feasibility and conflicts

Feasible using real local files, existing ZIP/hash tooling, a new three-way comparison model and official Shopify CLI. No new central catalog database is needed. Existing Base notes/layout persistence can support the workspace interface later, but cannot replace filesystem permissions, Shopify authorization or remote change detection.

Offline: edit/source diff, snapshots, static checks with installed tools, and clearly labeled fixture previews. Online: authenticate, pull remote files, get actual Shopify previews, stage and publish. A local mock is not proof of Shopify Liquid rendering or checkout behavior. [Shopify CLI for themes](https://shopify.dev/docs/storefronts/themes/tools/cli).

Each workspace should record selected shop, theme ID/role, baseline file hashes, settings snapshot, local revision and staged output identity. Secrets belong only in the supported credential/session mechanism. Sold release artifacts, personal merchant backups and developer source releases are different outputs.

Three-way comparison is baseline/local/current remote, across all files—not only settings_data.json. Merchant edits can affect templates, section groups, locales and code. Unchanged local files accept remote changes; unchanged remote files accept reviewed local edits; equal edits agree; different concurrent edits and change/delete collisions require resolution. Renames must not be guessed from visual similarity.

Before staging, show changed/added/deleted files and identify merchant configuration. Default code updates preserve merchant settings and selected content. Changing setting IDs/block structures requires a versioned migration and a tested rollback/backup path. Do not silently reset settings_data.json to factory defaults.

Stage to a new or explicitly designated unpublished theme, verify its uploaded file/settings hashes and test the actual preview. Before publishing, re-read the target identity/role and verify that the reviewed staging snapshot has not drifted. Local locks cannot prevent Shopify Admin edits; do not claim a cross-system atomic merge or zero-race publish until supported API semantics are established.

Retain the previous live theme and instructions for republishing it. Theme rollback is not order/customer-data rollback. The optional utility must never infer theme-admin authority from a storefront customer login.

Shopify GitHub integration expects the standard theme directory structure and writes Admin edits back to the connected branch. Use an explicit theme-only build output branch/repository if adopting it; do not connect the whole application repository or assume a nested theme folder is selected automatically. [Shopify GitHub integration](https://shopify.dev/docs/storefronts/themes/tools/github).

## 7. Shopify authorization and permissions

No new permissions are needed to audit source or develop local files. Theme visitors need no developer account or Admin token. Existing Merchant scopes in supabase/functions/_shared/workspace-connections.ts are product/inventory/location/publication scopes, not a proven theme-management grant. Do not broaden that connection automatically.

For the first staging workflow, prefer the merchant's supported Shopify CLI account authorization and an explicitly selected store/theme, or Theme Access where appropriate. Check staff/collaborator Themes permissions. Custom-app token use requires the documented read_themes/write_themes scopes; public apps that modify themes may also need an exemption. These are separate from product SEO writes. Keep tokens out of command arguments, logs, public assets and archives; use the provider-supported session/environment mechanism. [CLI authorization](https://shopify.dev/docs/storefronts/themes/tools/cli), [Theme Access](https://shopify.dev/docs/storefronts/themes/tools/theme-access), [theme API permission rules](https://shopify.dev/docs/api/usage/access-scopes).

The CLI is not currently on PATH here. No install, login, scope change, Partner setup or development-store provisioning was performed in this audit. CLI commands must be discovered against the installed version before scripting pull/dev/push/package/publish. The advertised local workspace remains unfinished until store selection, drift handling and staging are exercised against a test store.

## 8. Licensing, commerce and corrected launch gates

No LICENSE/COPYING/NOTICE file or declared external package dependency was found in the inspected repository. That is not a legal permission grant or proof that every asset is cleared. docs/DISTRIBUTION.md leaves commercial licensing/support terms undecided. Establish authorship, redistribution rights and customer terms before sales. Keep Merchant's retained migration code and owner brand/product artwork out of a generic theme release.

The inspected dist tree contains favicon.svg and two Mayfaire SVG illustrations; it has no bundled font files. The current Fire project has separate branding/media and needs its own asset-rights review if used for demo content. Use only explicitly cleared store/demo images.

The master plan's current official Theme Store pricing statement is confirmed: $100–$500 USD in $10 increments. Its $39.99 direct edition should not be advertised as an official listing at that price. Theme Store exclusivity/no-designer-credit constraints are also confirmed; use distinct distribution decisions rather than treating external attribution as an SEO engine. [Listing/pricing rules](https://shopify.dev/docs/storefronts/themes/store/review-process/listings), [Theme Store requirements](https://shopify.dev/docs/storefronts/themes/store/requirements).

The existing kit has a private R2 release workflow and Shopify purchase-panel source, but paid delivery is not verified complete and deliveryReady remains false. Keep the $5 kit and proposed theme SKUs/releases separate. A successful theme preview does not complete payment, license entitlement, download delivery, support or update terms.

## 9. Tests, acceptance and observed baseline

Observed now: `npm run check` passed **329 JavaScript files**. `npm test` passed **280**, failed **0**, with **one Windows-only skip**. The suites exercise layer/import boundaries, separate program routes, original packaging/integrity, metadata and existing Merchant/provider rules with fixtures. Baseline log: /tmp/shopify-theme-audit-tests.log. This audit did not repeat browser suites because no UI code changed. Prior browser observations remain recorded in STATUS.md.

Not run: Shopify Theme Check, Liquid/theme schema validation, real Shopify Theme Editor/commerce tests, theme Lighthouse tests, theme install/pull/push/merge/publish/rollback. There is no theme or installed CLI to test yet. Do not report the Node baseline as theme acceptance.

Required gates for subsequent implementation:

1. **Isolation/build:** no changes to Base/Merchant behavior; generated theme contains only its declared assets and templates. Common token edits trigger both app and theme tests; baseline registry remains 194.
2. **Static/theme validity:** actual Liquid/JSON/schema checks; unique settings IDs; translated interface strings; required layouts/templates; supported app blocks. Inspect theme editor section load/unload/reorder behavior without leaked listeners.
3. **Commerce:** use a test store with zero/one/many products, missing media, long text, multiple/unavailable variants, varying stock, sale prices, discounts and localization. Verify forms, search, filter/sort, pagination, cart updates and checkout entry with no paid order created as a test.
4. **Accessibility/responsiveness:** keyboard/focus, screen-reader labels, reduced motion, dialog semantics, phone layouts and real product data. Critical content and navigation are server-rendered and usable before enhancement.
5. **Performance:** populated home/product/collection at desktop/mobile; record measurements. The master plan's higher internal targets are aspirations, not observed results or a Theme Store approval.
6. **SEO:** unique source-appropriate title/description/canonical, saved overrides preserved, native crawlable product/category links, correct image descriptions and structured product data. No fabricated material/authenticity or review claims.
7. **Workspace:** shop/theme identity binding; immutable backup; concurrent settings/code edits; identical edits; add/delete conflicts; stale stage; interrupted upload; no publish on failed validation; staged preview before explicit publish; retained previous theme. Real provider acceptance is required.
8. **Commercial install:** a nontechnical buyer can install the ZIP and configure a small shop without code changes or mandatory Panel Base accounts. Document support/update/license/delivery terms and test the actual paid download separately.

## Phase 0 outcome

The master plan is technically plausible after correcting the current-account/community assumptions and separating the theme from the existing app. Source evidence supports beginning the original native storefront milestone. Preserve the plan's local-workspace ambition, but validate the first shopping path and theme settings before building its friendly wrapper. No production migration or destructive change is justified by this audit.
