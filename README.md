# Panel Base

Start development at [the canonical current spine](https://github.com/mayfairefinds-debug/panel-base/blob/integration/spine-single-entry/docs/SPINE.md). This accepted checkpoint is not the current combined test candidate. This README describes local use and distribution.

[Public item sharing](docs/PUBLIC-SHARING.md): optional public canonical-link actions for existing collections/panels, addon preview/export and local Shopify/Mayfaire compositions. Explicit native share, copy/manual fallback and configured visitor destinations; no automatic posting or publication.

[Development spine](docs/SPINE.md): current capability and delivery workstreams, implementation receipts, verification baseline and next task.

[Website addon](docs/UNIVERSAL-EMBED.md): install individual panels/flyouts on an existing website with isolated styles and site-owned public configuration. Open the library’s **Install / export** page locally; `npm run package:embed` prepares a self-hostable ZIP. No backend, durable visitor data or live publication. Square pilot acceptance is pending.

[Shopify theme prototype](docs/SHOPIFY-THEME.md): original editable panel sections with native Shopify commerce and SEO. `npm run package:shopify` creates a separate uploadable ZIP locally; it never publishes or replaces a store theme. Real unpublished-store acceptance is still required.

[Portable SEO](docs/SEO.md): the starter includes site/page metadata settings, an explicit static generator and read-only store-context suggestions. `npm run seo:preview` reports changes without applying or publishing them.

Live program: **https://panel-base.site**. Local is the working copy; changes go live only when explicitly published. `npm run publish:status` compares the working and published releases; `npm run prepare:deploy` prepares a verified release without publishing. [Manual publishing workflow](docs/PUBLISHING.md).

Mayfaire Fire is now a separate public-shop composition using this kit: `npm run start:mayfaire` → **http://127.0.0.1:4176**. It has the owner's brand story, a large piece viewer, collection panel and unique-piece bag, connected to the existing Shopify shop. `npm run prepare:mayfaire` prepares its own Cloudflare website release without publishing. [Shop setup, collection and limits](docs/MAYFAIRE-FIRE.md).

Local **Get Panel Base · $19** opens the purchase panel. The original [shared Shopify storefront adapter](docs/STOREFRONT.md) reads public products/catalog and can prepare a provider checkout after an explicit request. `npm run storefront:status` checks the connection without creating a cart. Purchases remain disabled until product publication and paid download delivery are ready; private R2 file hosting is complete, buyer delivery is not. No live site changes happen on save.

Create the standalone download with `npm run package:base`. The ignored `releases/` directory receives a complete editable starter ZIP, an upload-only website ZIP, and a verified installation folder. Neither ZIP includes Merchant code, credentials or saved business data. [Distribution contract and setup](docs/DISTRIBUTION.md). Optional extracted-package browser verification: `npm run verify:package`.

The current starter ZIP is private in Cloudflare R2. Shopify-paid, seven-day buyer-link delivery is implemented and deployed **disabled**, pending the store webhook signing secret and customer-email setup. Unsigned downloads return **403**. [Exact setup and status](docs/PAID-DOWNLOADS.md).

The workspace now includes **What you can build** and **Try the atoms** panels, with a native Apply form updating real shared stat/progress/trend displays. [Product and linked-site direction](docs/PRODUCT-DIRECTION.md) records panel-base.site, the Mayfaire shops, and the distinction between current capabilities and planned publishing/updates.

Panels now resize from every edge/corner and flyouts detach by dragging the title bar. Edge drops show docking previews. Shared controls/collections adapt to their panel's available space without replacing drafts. Try [adaptive panel checks](http://127.0.0.1:4174/panel-layout-checks.html); read [the panel contract](docs/PANELS-FLYOUTS.md). Merchant panel positions and sizes now persist per user/workspace on this device through [shared layout settings](docs/PANEL-SETTINGS.md).

A compact workspace foundation made from original, dependency-free Web Components. Panels float or become edge flyouts; the same content stays mounted. Metrics, tooltips, decorative displays and content hosts can also be used on their own.

This repository contains programs using one shared kit:

| Program | Start | Address |
|---|---|---|
| Panel Base · reusable workspace and tools | `npm start` or `npm run start:base` | http://127.0.0.1:4174 |
| Mayfaire Fire · public handmade shop | `npm run start:mayfaire` | http://127.0.0.1:4176 |
| Merchant’s Square · inventory, AI and selling workflows | `npm run start:merchant` | http://127.0.0.1:4173/merchant.html |

`npm run start:all` runs both. Merchant consumes the same kit files, so shared UI changes reach both after refresh. Read [program boundaries](docs/PROGRAMS.md), [Panel Base](apps/panel-base/README.md), and [Merchant’s Square](apps/merchant-corner/README.md). Merchant’s existing account origin, data and server session files remain in place.

[Information & form input](http://127.0.0.1:4174/forms.html): hover/focus an atom, double-click its value or use Edit/F2, then Apply to change the real field. Shared settings control hover, capture methods, history and separate field notes. Native validation/FormData remain intact; generic atoms use explicit source adapters. [Integration contract](docs/INPUT-INFORMATION.md).

New: [Notes](http://127.0.0.1:4174/notes.html) combines typing, pen/tablet ink, recorded voice, photos and files, preserving originals alongside text revisions and configurable output. Try the [Input lab](http://127.0.0.1:4174/peripherals.html). Read [creating an atom](docs/CREATING-ATOMS.md), [peripheral contracts](docs/PERIPHERALS.md) and [embedding the note widget](docs/NOTE-WIDGET.md). Recognition is local by default; availability depends on browser/OS recognizers, with optional online conversion after explicit opt-in. **Notes & sheets** opens source-bound boxes/trees, drawn note connections, identity-preserving sheets and Ctrl-selection cut-outs. ↑ opens the preserved original. Read [Program Notes](docs/PROGRAM-NOTES.md) for saved-version and selection behavior.

Start with [the project map](docs/START-HERE.md). The full supplied **194-entry sheet** now has implementations and examples across all seven layers. Open the [full atom library](http://127.0.0.1:4174/library.html), [layer assembly page](http://127.0.0.1:4174/layers.html), or [browser checks](http://127.0.0.1:4174/library-checks.html). Business items are data configurations of the general kit.

The portable API is documented in [KIT-API.md](docs/KIT-API.md); behavior and limits in [LAYERED-KIT.md](docs/LAYERED-KIT.md). Completion here means implementation/example coverage, with observed tests tracked separately in STATUS.md.

Panels can join a logical group without moving. Panel settings → Panel groups also offers horizontal/vertical attachment, relative-position locking, and group minimize/restore/close. User functions is a reserved area: Panel Base leaves it empty; Merchant supplies its own actions there. The function builder is deferred. See [groups and program functions](docs/PANEL-GROUPS.md).

## Run

From this folder, run `npm start` (or `node serve.mjs`) for Panel Base at http://127.0.0.1:4174. Use `npm run start:merchant` for Merchant’s Square at http://127.0.0.1:4173, or `npm run start:all` for both. Refresh an already open page after source edits. No installation or build step is needed.

`npm run check` checks JavaScript syntax. `npm test` runs core tests. Open http://127.0.0.1:4174/verify.html for real-browser component checks. See [verification](docs/VERIFICATION.md) for the remaining manual scenarios.

## Profile/player shell and communication methods

Top-right profile and communication icons open ordinary movable panels. Edit a session-only profile with Apply/Reset, or add email, phone, WhatsApp, chat app and other service shortcuts. Reload clears these personal values; saved panel placement remains. Skills, levels and Player bag are unconfigured host extension areas, separate from store inventory. There is no sign-in, real inbox, integrated calling or game progression yet. [Contract and extension APIs](docs/PROFILE-COMMUNICATIONS.md).

## Optional token & pack preview

Enable **Token & pack preview** in Appearance & header (also linked from Profile). A wallet launcher opens the usual movable panel with example token packs and mixed access bundles. The module starts off; its preference and panel position save locally. Prices and wallet are unconfigured, checkout stays disabled, and no tokens, charges or player rewards are granted. [Contract and expansion direction](docs/MONETIZATION.md).

## Service connector foundation

[Connector contract](docs/CONNECTORS.md): one provider operation implementation for manual UI and AI callers, with host-controlled enablement and authorization. The foundation and labeled library definition example are implemented; real provider login, account storage and MCP transport are not connected. See the [integrity review](docs/INTEGRITY-REVIEW.md) for current findings and verification.

## Movable top bar panels

The workspace header now contains ordinary panels for branding, live information, clock, navigation and workspace controls. Drag a grip out to float, or drop a floating panel over the bar to place it there. Use the panel location menu for Top bar / Float / edge placement. With a bar grip focused, Left/Right reorder and Down floats. Compact actions appear on grip hover/focus. The bar wraps on narrow screens. Content stays mounted; saved arrangements override first-run defaults. See [panel placement](docs/PANELS-FLYOUTS.md).

## Information at every size

Workspace panels minimize to bottom-centered icons by default; Panel settings can select center-screen icons, an edge flyout, or the original movable live summary. Click an icon to restore the original full panel. Its explicit data becomes up to three values, one primary value, then an icon/status/tracker as available space shrinks. Flyout tabs and small hover/focus previews use the same model. Full content stays mounted. See [INFORMATION.md](docs/INFORMATION.md), and try the continuous-size bench in Atom Lab.

## Atom lab

The [System Workbench](http://127.0.0.1:4174/system.html) shows how the layers compose: inspect each layer, change business presets, step/run a source, theme the atoms, shrink the information, and move/minimize/dock the same tool. [How it is built](docs/SYSTEM-WORKBENCH.md).

The canonical full catalog is `/library.html`, driven by `dist/checklist.js` and `library-demos.js`. `/atoms.html` remains the focused 22-example bench for existing custom-element, native-form, information-size and flyout contracts; its fixture list is `dist/atoms/catalog.js`. It is not the master checklist.

Read [the atom audit](docs/ATOMS.md) and [atom/workspace APIs](docs/ATOM-API.md).

## Read / change

- [Architecture](docs/ARCHITECTURE.md): layers, ownership, dependency direction, future account boundary.
- [System contracts](docs/SYSTEMS.md): find the contract and checks for the system you are editing.
- [Panel and flyout design](docs/PANELS-FLYOUTS.md): title handles, attached tabs, transitions and focus.
- [Component APIs](docs/COMPONENTS.md): attributes, methods, events, tokens and portability.
- [Extension recipes](docs/RECIPES.md): use one component, bind data, mount tools.
- [Current status](docs/STATUS.md): verified facts and known limits.
- [Working process](AGENTS.md): read contract → identify behavior → implement in owning layer → verify → update documentation. Ask about material unspecified behavior.

## What is here

A wrapping live header of movable panels, compact floating surfaces with integrated titles and top-right close controls, clipped corners, attached animated edge tabs, three themes, compact/comfortable density, shared demo metrics, notes, an ambient display and a content mounting example. At narrow widths the header wraps and floating panels stack.

Sales counters are simulated; chart and transactions are illustrative. Notes, layout, theme and header message stay in this browser. Layout reset preserves notes. Accounts, shared storage and real sales integrations are future layers.

The portable entry point is `dist/components.js`; import individual files in `dist/components/` to take only the parts needed. The demo composition is `dist/app.js`. The browser preview server is local-only.

Inventory picture hover panels: /inventory.html. Reuse and ownership: docs/HOVER-PANELS.md.

Panel settings → Panel groups now offers **Tabbed together** for one compact shared frame. Existing `tabs()` sections can also occupy a panel title row using `panelHeaderTabs()`. [Setup and behavior](docs/PANEL-GROUPS.md#tabbed-groups-and-compact-section-tabs-2026-11-17).
