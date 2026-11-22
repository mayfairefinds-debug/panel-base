# Panel Base → Shopify Theme: Complete Product, Engineering & Release Plan

**Version:** 1.0 (planning document)  
**Date:** November 19, 2026  
**Status:** Requirements and proposed architecture; **not** an audit of the current Panel Base source code  
**Intended readers:** Project owner, Codex/AI development agents, engineers, testers

## 0. Executive summary

Convert the existing **Panel Base** visual system into a genuinely functional, distinctive, affordable Shopify storefront theme, provisionally called **Panel Base Shopify**. Preserve the existing Panel Base application, website, Supabase authentication, community, and local development/update workflow. Do **not** replicate the Panel Base community in the theme: provide an optional, editable link to `https://panel-base.site` instead.

**Key commercial concept:** Sell an independently distributed theme for **$39.99** (proposed price). Shopify's official Theme Store currently requires a **$100–$500 price in $10 increments**, and official listings are exclusive to that store. The same Theme Store-listed theme cannot simultaneously be distributed directly; any later Theme Store strategy requires explicit licensing/distribution review and an appropriately distinct edition if relevant.

**Key product differentiator:** An optional **Local Theme Workspace** for store owners: take a local copy of their theme, edit it safely, track changes, use offline mock previews where possible, compare with the Shopify version, push to an **unpublished** Shopify theme, preview with actual store data, then explicitly approve publishing. This must not make the storefront itself dependent on Panel Base servers, user accounts, or a local computer remaining online.

**Architecture principle:** **One maintainable repository/workspace, two independent deliverables**: existing Panel Base app and Shopify Liquid theme. Share design tokens, styles, build tooling, and portable browser behavior where practical; do not promise that framework-specific application UI or its database models can be directly deployed as Liquid.

## 1. Established decisions from conversation

| Topic | Decision |
|---|---|
| Brand/product | Panel Base Shopify, using Panel Base's distinctive customizable panel UI |
| Product quality | A complete, reliable storefront; no featureless or fragile low-price theme |
| Initial sales channel | Independent/direct distribution; planned **$39.99** price |
| Official Theme Store | Potential future goal; separate eligibility, pricing and exclusivity constraints |
| Existing Panel Base | Preserve current application, website, Supabase auth, community, and local build/update workflow |
| Shopify database | Use **Shopify** for products, inventory, variants, collections, carts, customer accounts, orders, media, merchant storefront content |
| Additional theme backend | **None required** for core theme functionality |
| Community | No copied community functionality: optional configurable **external link** to actual Panel Base site |
| Authentication | Shopify customer accounts for storefront buyers; existing Supabase auth remains in Panel Base app only |
| Cross-product maintenance | Shared source for portable styles/tokens where useful; independently built/tested/deployed releases |
| Customer editing | Shopify native theme editor **and** optional local-edit / stage / approve workflow |
| Deployments | Never silently publish changes to a merchant's live storefront |
| Data duplication | Never mirror merchants' whole Shopify catalogs into a central Supabase database |
| Offline capability | Local editable copy with genuine offline source editing and limited local/static previews; Shopify live data and deployment need connectivity |

## 2. What this project is—and is not

### 2.1 Deliverables

1. **Panel Base main app/site:** Remains available, maintainable and independently deployable; Supabase-dependent features stay here.
2. **Panel Base Shopify theme:** Self-contained theme ZIP using Shopify Liquid, JSON templates, sections, blocks, snippets, assets, locales and settings.
3. **Optional Local Theme Workspace:** A user-friendly local editing, backup, preview, staging and publishing workflow for theme buyers. Could be a desktop utility, a guided local CLI UI, or a feature of the existing Panel Base application, **but its delivery mechanism must be validated against the current codebase**. Do not assume the current Panel Base app can directly manage Shopify Admin credentials without proper authorization.
4. **Development and release tooling:** Shareable build processes, tests, versioning, migration checks, and customer update packages.
5. **Commercial materials:** Demo store, installation docs, local workspace guide, support policy, screenshots, licensing and download flow.

### 2.2 Not in the scope of a Shopify theme

- Replacing Shopify Admin, Shopify checkout, or Shopify's inventory/order databases.
- Hosting a second complete product catalog in Supabase.
- Rebuilding the Panel Base community or account system inside each merchant's storefront.
- Injecting custom controls into Shopify Admin or the native theme editor without a supported app integration.
- Promising that any Shopify theme setting or storefront can be fully rendered offline with real product data.
- Using merchants' access tokens inside public Liquid/JavaScript storefront assets.

## 3. Product experience

### 3.1 Merchant storefront features

A merchant installs a theme that **works immediately** with sensible defaults. They can choose and rearrange panels for storefront modules such as:

- Hero/announcement/promotion;
- Featured products and collections;
- Collection/product grids with appropriate filtering and sorting;
- Rich text, image, video, galleries and storytelling;
- Product information, price, options, purchase and media;
- Menus, search, cart and footer;
- App blocks and Custom Liquid insertion points where appropriate;
- Optional Panel Base community/website link (disabled by default or clearly merchant-controlled).

Panels should have practical settings: width/layout presets, order, spacing, visual theme, background, borders, typography, visibility, mobile behavior and content sources. The default UX must remain accessible and fast; drag-and-drop is a product ambition only within supported Shopify editor controls or a separately authorized companion tool.

### 3.2 Core Shopify integration

Shopify owns the data and commerce logic. Theme code renders Shopify objects and uses the supported storefront features for cart and navigation. Theme settings / JSON templates hold layout preferences. Shopify metafields and metaobjects provide merchant-specific structured content when needed. Product images are stored in Shopify; there is no cross-merchant central image warehouse.

**Customer identity:** Shopify's native customer accounts. **Developer/community identity:** Existing Supabase setup on panel-base.site. These are separate identity domains. Clicking the community link navigates to the Panel Base website; it does not imply a single sign-on or sync of customer information.

### 3.3 Customer update promise

- Customer can update without replacing the live storefront as the first step.
- Update process backs up the current state and retains merchant content/configuration where compatible.
- The theme never requires an external subscription or a running local desktop computer to serve visitors.
- “One-click update” is **not** promised until settings migration, conflicts and authorization have been implemented and tested.

## 4. Optional Local Theme Workspace (high-priority differentiator)

**User story:** “I downloaded/installed Panel Base Shopify. I want a safe local copy to edit however I want, make mistakes offline, and push only when I'm happy, rather than risk breaking my live store.”

### 4.1 Scope of offline functionality

| Action | Internet required? | Notes |
|---|---|---|
| Edit downloaded Liquid/CSS/JS/JSON and local assets | No | Real local source files |
| Browse local files / compare saved versions / undo | No | Git or snapshots |
| Local static UI mock preview | No | Uses fixtures/mock products; approximate, not fully Shopify-rendered |
| Run static code checks | Mostly no | Once installed dependencies are available |
| Full Liquid preview using Shopify store products/collections | Yes | Shopify dev preview requires store services |
| Pull latest changes made in Shopify theme editor | Yes | Must authenticate and access correct merchant store |
| Push changes to an **unpublished** theme | Yes | Staging operation, not automatically live |
| Preview staging theme with real Shopify data | Yes | Preview URL is served by Shopify |
| Publish staging theme live | Yes | Explicit deliberate action |

**Important:** The local workspace is a development tool, not a browser cache of a full storefront. Shopify checkout, inventory, live customer data and theme editor behavior are not reproducible offline in a trustworthy way.

### 4.2 Safe merchant workflow

1. **Install** the purchased theme normally on Shopify; no app/account required for storefront operation.
2. **Create local workspace** using an official/theme-owner-authorized Shopify connection. The utility detects the intended shop and theme, asks before pulling, and never reads another store.
3. **Baseline backup:** Save immutable snapshot/ZIP of selected source and current merchant configuration plus theme ID, timestamp, version and checksum. Avoid storing secrets.
4. **Edit locally** via a simple interface or the user's preferred editor. Offer preview mock data, change list, validation and undo. Support direct code edits for technical users.
5. **Compare** local files to latest remote theme snapshot. If Shopify Admin was edited in the meantime, detect drift and require review/merge before pushing.
6. **Build and validate:** Liquid/schema/JSON checks, Theme Check, static accessibility tests, file safety checks; optionally run visual tests.
7. **Push to staging**, preferably a new **unpublished** theme or a designated preview theme. Never overwrite `live` by default. Protect merchant settings and unmodified resources.
8. **Preview online** using real products, collections and cart; check desktop/mobile and key storefront flows.
9. **Confirm publish** explicitly. Display shop domain, current live theme, proposed theme, backup identifier and a clear irreversible-effects warning before executing Shopify publish.
10. **Verify production and retain rollback:** Check critical pages after publish. Retain the prior published theme and record how to republish it if rollback is needed.

### 4.3 Local Workspace UI concept

Three large controls: **Edit Local Copy** → **Preview on Shopify** → **Publish Approved Version**. Additional smaller controls: **Pull Latest**, **Changes**, **Backups**, **Restore**, **Validate**, **Sync Conflicts**, **Open Files**. Make state visible: offline/online, local changes count, remote changes since last pull, last snapshot, staging theme ID, currently published version.

**Never design an ambiguous one-click “Sync” that might silently overwrite a merchant's live site.** Distinguish clearly between Pull, Push to Draft/Unpublished, and Publish Live.

### 4.4 Authentication and access control for workspace

- **No Supabase account required** to buy/use the theme or edit local files.
- Shopify store connection must use supported authorized methods (e.g., authenticated Shopify CLI flow for the merchant, or a properly built and installed companion Shopify app if needed). Shopify customer logins do **not** grant theme admin access.
- Never embed Shopify Admin tokens, Supabase service keys, or app secrets in theme code, public JavaScript, source-control commits, or shared exported ZIP files.
- If an app is required to simplify merchant sync, make it an **optional tool** and document permissions, app review, maintenance and security separately.
- The companion utility only modifies themes for stores where the authenticated merchant has sufficient privileges.

### 4.5 Merchant configuration preservation and conflicts

Shopify files include merchant-specific settings (e.g. `config/settings_data.json` and JSON templates) that can be changed in Admin independently of local edits. A blanket push can overwrite them. Implement:

- A three-way comparison: **baseline pulled**, **current remote**, **edited local**.
- Default safeguards that exclude merchant-owned setting files from code-only updates, *unless explicitly intended and reviewed*.
- Explicit migration tooling where theme setting IDs or block structures change.
- Dry-run preview showing changed, new and deleted files.
- A conflict-resolution flow with options **keep remote**, **keep local**, **manually merge**.
- Pre-publish backup and post-publish health check.
- Rollback plan via retained prior theme; never promise automatic rollback of real customer orders or unrelated Shopify state.

### 4.6 Workspace phases

**V1**: Download/pull, local folder, Git snapshots, source editing, Shopify CLI staging preview and manual approval to publish. This has strong value without inventing a custom Shopify rendering engine.  
**V1.1**: Friendly desktop wrapper, local mock preview, visual diff, validation dashboard, guided backup/restore.  
**V2**: More advanced no-code panel editing, conflict-aware merge/migrations, guided release/update handling. Validate feasibility and security before promising any one-click experience.

## 5. Proposed source organization (audit dependent)

```text
panel-base/
  apps/
    panel-base/                 # existing application; retain existing structure if safer
    local-theme-workspace/     # optional merchant tooling, only if warranted
  themes/
    panel-base-shopify/
      assets/
      blocks/
      config/
      layout/
      locales/
      sections/
      snippets/
      templates/
  packages/
    design-tokens/             # color, type, spacing, shapes, theme definitions
    panel-styles/              # portable panel CSS, responsive tokens
    browser-utils/             # only truly portable UI logic
  tooling/
    build-theme/
    test-theme/
    theme-release/
    local-workspace/
  docs/
    architecture/
    merchant-install/
    merchant-local-edit/
    merchant-updates/
    support/
```

**Caution:** Shopify's GitHub theme integration expects the standard theme structure at the repository/branch root. If using a monorepo, publish compiled theme output to a dedicated deploy branch/repository in that structure. Do not assume Shopify will consume `themes/panel-base-shopify/` as a nested folder by itself.

### Sharing boundaries

| Reusable | Needs Shopify-specific implementation | Keep in main Panel Base |
|---|---|---|
| Colors, typography, spacing, visual tokens | Liquid templates, JSON sections/blocks | Supabase auth and community |
| Portable CSS, icons, compatible simple animations | Product/variant/cart rendering | Existing app features and user profiles |
| Tests, design specs, mock fixtures | Shopify editor settings and translations | Existing backend tables and service logic |
| Some browser-only interactions | Merchant configuration migration | Application-specific state & APIs |

Do not refactor the existing production Panel Base app aggressively before verifying current implementation. Begin with a read-only architecture audit and extract shared pieces incrementally behind tests.

## 6. Shopify theme requirements and acceptance criteria

The independent version should be built to robust Shopify standards even though it is not initially submitted to the official Theme Store. The official Theme Store additionally enforces its own full requirements, review, support, originality and distribution policies.

### 6.1 Technical architecture

- [ ] Liquid layout and snippets, valid theme directories, JSON templates.
- [ ] Sections and blocks with meaningful schema; no giant uneditable hardcoded layout.
- [ ] Theme editor reliably supports merchant-customizable panel design and content.
- [ ] Locales/translations, Shopify URL routes and localization.
- [ ] App blocks in required contexts and Custom Liquid where appropriate.
- [ ] No app/Admin/editor injection masquerading as a theme capability.
- [ ] No mandatory Panel Base backend request for basic storefront functionality.
- [ ] Original code or eligible Skeleton Theme starting point for possible Theme Store application; do not derive a submission from Dawn/Horizon.

### 6.2 Commerce functionality

- [ ] Home page and featured product/collection displays.
- [ ] Product pages: media, title, price, availability, description, options, variants, quantity, add to cart, relevant payment/pickup/product data.
- [ ] Robust behavior for unavailable/out-of-stock variants and gift cards where applicable.
- [ ] Collections, sorting, filters and paginated content.
- [ ] Functional search, cart and valid Shopify checkout handoff.
- [ ] Customer account links using Shopify customer-account functionality.
- [ ] Navigation, header/footer, blog/article, page, search, 404, password and other required templates.
- [ ] Appropriate localization/currency display and SEO/social metadata.

### 6.3 Panels and usability

- [ ] Distinctive panel layouts that provide actual merchant value, not just cosmetic changes.
- [ ] Shopify-editor-supported ordering, spacing, appearance and content.
- [ ] Mobile-first responsive arrangements.
- [ ] Keyboard navigation and visible focus states.
- [ ] Image sizes, alt text, accessible forms and labeled controls.
- [ ] Works with zero, one, many products; missing images; long text; slow connection; large catalogs.
- [ ] Reduced-motion support and no layout shifts caused by gratuitous animations.

### 6.4 Performance and tests

- [ ] Shopify Theme Check passes without unreviewed findings.
- [ ] Valid schema, Liquid and JSON checks in CI.
- [ ] Lighthouse desktop/mobile across home, product and collection pages.
- [ ] **Official Theme Store minimums currently:** average Lighthouse **performance ≥60** and **accessibility ≥90** across home/product/collection pages for desktop and mobile, with populated benchmark content.
- [ ] Internal aspiration: performance ≥90 and accessibility ≥95 where feasible; do not confuse aspirations with Shopify's acceptance thresholds.
- [ ] Test search, navigation, variants, cart, checkout entry, localization, mobile, app blocks, theme editor and local update workflow.
- [ ] No hidden Shopify or Supabase secrets in browser requests/files.

## 7. Development and deployment pipelines

### 7.1 Developer changes

```text
Existing Panel Base source + Shared Design System + Shopify theme source
                     │
                 Local edits
                     │
           Lint / unit / theme tests
                     │
      ┌──────────────┴────────────────┐
      ▼                               ▼
 Panel Base build               Shopify theme build
      │                               │
 Existing deployment               Shopify CLI
      │                               │
 Production via separate      Unpublished dev/staging theme
 approval                          │
                               Real storefront QA
                                   │
                            Explicit publish approval
```

### 7.2 Shopify CLI tasks

Commands should be discovered/checked against the installed Shopify CLI version. Representative commands include:

```bash
shopify theme pull --store example.myshopify.com
shopify theme check
shopify theme dev --store example.myshopify.com
shopify theme push --store example.myshopify.com --unpublished
shopify theme package
```

Avoid scripted `--live` pushes for customers by default. Publishing an approved unpublished theme should be a separate, explicit step, with the target theme and shop shown before confirmation.

### 7.3 Shopify Admin / GitHub drift

Shopify's GitHub integration can synchronize theme edits in both directions, but connecting a branch requires matching the normal Shopify theme root structure. If merchants also use Shopify Admin to customize their site, a locally edited copy can become stale. Local tooling must detect and reconcile remote changes before pushing. A simple repository clone without drift handling is **not** a safe update system.

### 7.4 Separately releasable products

- Panel Base app updates do not automatically publish Shopify changes.
- Theme releases do not require a Panel Base app release.
- Shared CSS/token changes trigger tests for **both** products.
- Version and release notes for each output are independent.
- No vendor-initiated silent remote pushes to customer live stores.

## 8. Theme distribution and $39.99 business model

**Current owner direction (2026-11-20):** sell Panel Base through the official Shopify Theme Store. The earlier independent ZIP sales direction is historical. Complete the current requirements and submission review before offering the theme. See [current source gaps and publication status](SHOPIFY-THEME.md#theme-store-direction-and-publication-refusal-2026-11-20). The existing standalone kit remains a separate product; the owner approved a **USD 100** Theme Store listing price on 2026-11-20; support email is **support@panel-base.site**, forwarding to their existing Gmail inbox. No listing has been submitted.

**Official Shopify Theme Store:** Current Shopify listing guidelines set **$100–$500** pricing in **$10** increments. Its policies require exclusive Theme Store distribution for listed themes and prohibit theme developer credits/links within theme files. A branded community link in an official Theme Store edition needs careful review: it must not be a disguised promotional/developer credit or affiliate link. For the independent edition, make any such link strictly opt-in, editable/removable, and not a storefront dependency.

**Do not claim:** A $39.99 theme can be submitted unchanged at $39.99 to Shopify's official marketplace. It cannot under the documented price policy. Also do not assume official Theme Store revenue-share rates or ancillary charges without rechecking at time of listing.

**Commercial deliverables:**

- Downloadable installable theme ZIP, versioned.
- Purchase instructions and clear store license.
- Demo storefront with example panel presets and responsive screenshots.
- Installation + customization manual, troubleshooting guide, local-edit handbook.
- Support email/form, support policy, issue and security-update process.
- Changelog, upgrade/migration instructions and recovery procedures.
- License/attribution review of existing Panel Base code, fonts, images, icons and third-party packages.

## 9. Risks, unknowns and decisions deferred until code audit

1. **Current stack unknown:** The current Panel Base source code has not been inspected in this conversation. We cannot yet know whether its panels are CSS/JS portable or tightly coupled to React/Flutter/another framework and Supabase.
2. **Current local updating mechanism unknown:** Preserve it and map build targets onto it rather than replacing blindly.
3. **Panel position model unknown:** Shopify's native sections/blocks offer configurable ordering and layouts, not unrestricted desktop canvas editing. Any no-code free positioning tool may need a separate authorized companion.
4. **Local tool format undecided:** Desktop app vs optional companion vs scripts. Prefer simplest maintainable method; consider the merchant's platforms and actual codebase.
5. **Offline preview fidelity:** Must disclose difference between static/local mock content and true Shopify Liquid/store previews.
6. **Conflicting settings and deletions:** High-risk area: explicit three-way merge and safe default exclusions required.
7. **Shopify auth:** Verify supported flow and minimum permissions before implementing merchant sync/push.
8. **Theme compatibility:** App blocks, account components, supported settings and Theme Store policies change; verify against current docs when implementing.
9. **Merchant support burden:** Low price still implies bug fixes, documentation, secure release processes and support. Scope support sustainably.
10. **Theme Store exclusivity:** Do not plan on distributing the same officially listed theme in a separate $39.99 channel.

## 10. Phased implementation plan

### Phase 0 — Repository audit (read-only)

- [ ] Inspect actual latest Panel Base code, architecture, dependencies and deployment.
- [ ] Identify Supabase auth, community and data paths; mark as **main app only**.
- [ ] Identify every panel, shared style, reusable UI primitive and update mechanism.
- [ ] Identify licensing of all code/assets.
- [ ] Produce component reuse matrix and architecture decision record.
- [ ] Establish baseline tests before any refactor.

**Exit:** Approved migration architecture based on real files, no production changes.

### Phase 1 — Shopify-compatible MVP

- [ ] Create compliant Liquid/JSON Shopify theme scaffold.
- [ ] Create design token/theme style export from Panel Base where practical.
- [ ] Build header/footer, home, collections, products, search, cart and core templates.
- [ ] Implement 3–5 useful native-configurable panel modules.
- [ ] Integrate Shopify product/variant/inventory data without any Supabase dependency.
- [ ] Add optional editable Panel Base site link.
- [ ] Validate on development store with real representative inventory.

**Exit:** Complete purchase flow works from browsing to checkout redirect on phone and desktop.

### Phase 2 — Merchandising polish and configurability

- [ ] Expand panel library and theme settings.
- [ ] Improve navigation, filters, product pages, media and app block compatibility.
- [ ] Accessibility, responsive design, SEO, performance.
- [ ] Support varied catalog sizes and incomplete/messy merchant data.
- [ ] Publish docs and demo presets.

**Exit:** Repeated merchant setup tests succeed without code edits.

### Phase 3 — Safe Local Theme Workspace MVP

- [ ] Pull/download selected theme into named local workspace.
- [ ] Baseline backup, Git/snapshots, offline editing, local validation.
- [ ] Detect remote modifications; produce human-readable change list.
- [ ] Push to unpublished theme and obtain preview link.
- [ ] Require explicit merchant approval to publish.
- [ ] Test rollback via retained previous theme.
- [ ] Verify no merchant configuration overwrites and no secret leakage.

**Exit:** A test merchant can edit locally, make deliberate mistakes, discard changes, stage a safe version, then publish confidently.

### Phase 4 — Productization & sales

- [ ] Create one-click/reproducible packaged release.
- [ ] Support/licensing/upgrade guides and screenshots.
- [ ] Payment/download flow for independent $39.99 distribution.
- [ ] Versioned ZIPs, release notes, integrity/hash checks.
- [ ] Beta with real merchants and track setup confusion, failures, and support workload.

**Exit:** A buyer with no coding background can install the theme; technical buyers can use local editing workflow with guidance.

### Phase 5 — Optional enhancements

- [ ] Desktop-friendly UI wrapper for the local workflow.
- [ ] Visual diff and safe setting migration assistant.
- [ ] Extended panel library, importable presets.
- [ ] Evaluate a **separate** official Theme Store route under pricing and exclusivity rules.

## 11. Non-negotiable safeguards

- Preserve Panel Base production and existing Supabase app.
- Avoid double storage of Shopify merchant catalogs.
- Core theme is usable without accounts/subscriptions/local workspace.
- No Shopify Admin tokens or Supabase secrets in themes, ZIPs or public JS.
- No silent pushes to live Shopify storefronts.
- Backup and conflict detection before remote edits.
- Preserve storefront configuration across compatible updates; warn when incompatible.
- Keep published fallback and explicit rollback instructions.
- Honor existing intellectual property licenses.
- Test real shopping and admin customization paths; not just visual screenshots.

## 12. Instructions to Codex: first work package

> **Project:** Panel Base Shopify Conversion + Safe Offline/Local Theme Workspace
>
> Read this plan completely. Start by auditing the current, latest Panel Base repository **without modifying live/production files**. Identify the framework, the precise panel architecture, shared styling, local edit/deploy mechanism, Supabase integration, community screens, and all relevant build scripts. Do not assume the repo matches the proposed folder structure.
>
> Produce `docs/shopify-audit.md` with (1) file-based component reuse matrix, (2) Shopify theme conversion map, (3) local workspace technical feasibility, (4) settings synchronization/conflict risks, (5) architecture alternatives and recommendation, (6) phased task breakdown with dependencies, (7) required Shopify permissions/auth, and (8) tests and acceptance criteria.
>
> Protect the existing Panel Base app: preserve its Supabase login, community, website and current local editing/updating. Shopify's theme uses Shopify for products, collections, inventory, customer accounts and checkout. Do not recreate Shopify's catalog in Supabase or embed a Panel Base backend requirement into theme rendering. Community is an optional editable external link to `https://panel-base.site`, not a copied feature.
>
> Build a Shopify-compatible self-contained Liquid theme using original implementation or the approved Skeleton Theme. Expose panels as Shopify-compatible sections/blocks and theme settings. Share only portable design primitives and code. Test real commerce paths before visual embellishments.
>
> Treat **Local Theme Workspace** as a first-class product feature: local source copy and snapshots; source editing while offline; mock offline previews clearly labeled; online remote pull/compare; safe staging to an unpublished Shopify theme; real preview with merchant data; explicit approval before publish; rollback. Never overwrite live theme or merchant settings by default. Use supported Shopify authorization and CLI interfaces; keep credentials out of exported files.
>
> Run comprehensive checks and return a file-by-file implementation plan before destructive changes. Verify current Shopify docs rather than relying on remembered CLI flags or policies.

## 13. Official references (verified November 19, 2026)

- Theme architecture: https://shopify.dev/docs/storefronts/themes/architecture
- Theme Store requirements: https://shopify.dev/docs/storefronts/themes/store/requirements
- Theme Store listing and price rules: https://shopify.dev/docs/storefronts/themes/store/review-process/listings
- Theme testing: https://shopify.dev/docs/storefronts/themes/store/test-theme
- Shopify CLI theme commands: https://shopify.dev/docs/api/shopify-cli/theme
- Shopify CLI overview: https://shopify.dev/docs/storefronts/themes/tools/cli
- Customize a merchant theme: https://shopify.dev/docs/storefronts/themes/getting-started/customize
- GitHub integration: https://shopify.dev/docs/storefronts/themes/tools/github
- Version control guidance: https://shopify.dev/docs/storefronts/themes/best-practices/version-control
- Theme Store exclusivity / prohibited actions: https://shopify.dev/docs/storefronts/themes/store/success/prohibited-actions
- Official theme updates: https://shopify.dev/docs/storefronts/themes/store/success/updates

---

**Bottom line:** A merchant should be able to buy a good $39.99 theme, install it without extra infrastructure, edit through Shopify normally, **optionally keep a safe local working copy**, test a staging copy with real Shopify products, and publish changes confidently. The Panel Base application and community stay separate but remain maintainable alongside the theme from the same local development workspace.
