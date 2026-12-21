# Universal website embed

Inherits [PANELBASE.md](../PANELBASE.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [PROGRAMS.md](PROGRAMS.md). Owns the public website installation contract; trusted local features and general composition remain separate.

Local implementation, 2026-11-27. This is an optional website addon: a site owner installs selected Panel Base features without replacing their website. It adds no backend, local listener, account, telemetry or durable visitor/business-data store. Public configuration belongs on the owner's host. Private-data passthrough and commerce connectors are outside this release; future adapters must pass authorized requests to the owning service rather than introduce a second business-data store.

## Trigger, result and boundaries

An explicit module script plus a public manifest, or `mount({target,manifest})`, adds one owned element to a connected target in the current document. An outer shadow root isolates the existing `BasePanel` and `PanelWorkspace`. No theme is applied to `documentElement`, no global stylesheet is installed, and no existing host nodes or styles are edited. Normal flyouts remain non-modal and never lock body scrolling. Keyboard interception stays inside the owned workspace, including nested panel previews.

This is a new composition outside the reusable kit, not a replacement panel engine or the separate trusted feature/MCP bridge. The baseline 194 catalog IDs and extension registry remain unchanged. `embed/manifest.js` references the canonical `workspace-panels-3` entry for panel/flyout installation. Optional `feature.record` now composes existing displays via the [supplied-record recipe](RECORD-DETAILS.md), using the same panel/flyout factory and lifecycle. Other kit capabilities are not implicitly installable.

## Preview and export

Run `npm start`, then open `/library.html` → **Install / export**, or `/embed/index.html`. Choose panel/flyout, placement, theme, title, plain text, an optional HTTPS link, and optionally a fictional supplied-record example. **Apply preview** validates and uses the same runtime as installation; **Export JSON** downloads the last successfully applied configuration. **Remove preview** disposes it. Enter the actual loader/config HTTPS URLs to generate installation code; copying falls back to selecting the text if clipboard permission is unavailable.

The editor configures one feature at a time. The public manifest/API supports 1–8 independently identified features. Edit exported JSON for multiple features; this release does not impose groups or add a second workspace editor.

## Public manifest v1

```json
{
  "version": 1,
  "theme": "light",
  "features": [{
    "id": "information",
    "type": "flyout",
    "catalogId": "workspace-panels-3",
    "title": "Information",
    "text": "Your public information.",
    "placement": "right",
    "links": [{"label": "Details", "url": "https://your-site.example/details"}]
  }]
}
```

Only `panel` and `flyout` factories are allowed. Placements: `floating`, `left`, `right`, `top`, `bottom`; a `flyout` requires an edge. Theme: `light`, `graphite`, `midnight`. IDs are unique, start with an ASCII letter, and contain only letters, digits, `_`, `-`, up to 64 characters. Titles/link labels: 100 characters, text: 8,000, links: 12 per feature. The UTF-8 manifest is bounded at 32 KiB, including streamed network responses. Unknown fields, versions, factories, duplicate IDs, unsafe URLs and invalid placements fail explicitly. URLs must be absolute HTTPS without embedded credentials. Text is rendered through `textContent`; no HTML, eval, user-supplied module URLs or arbitrary remote JS is accepted.

## Runtime API

```js
import { mount } from 'https://your-assets.example/panel-base/0.7.0/embed/loader.js';
const instance = await mount({ target: document.body, manifest });
instance.update(nextManifest);
const copiedConfig = instance.manifest;
instance.dispose();
```

Each mount owns one runtime. Mount returns a promise and optionally accepts an `AbortSignal`; aborting during setup cancels mounting, and aborting after mounting disposes it. `update()` validates before replacing its owned panels. A valid update resets their transient geometry/open state to the new configuration, intentionally replacing content; invalid updates leave the existing content untouched. Within ordinary move/resize/minimize/dock operations the existing kit preserves content identity. Configuration and transient state stay in memory; there is no layout persistence in this addon. Disposing removes listeners/observers, media subscriptions, previews and owned DOM; repeated disposal is safe. Updating/reading configuration after disposal throws. Custom-element registrations remain for the lifetime of the document, as required by the platform.

Unknown existing `base-panel`, `base-tab`, `base-icon`, `base-summary` or `base-preview` registrations are rejected before mounting. Repeated mounts from this same runtime reuse registrations. Another independently loaded kit version, including an existing unmarked installation, is not certified compatible and fails with an explicit conflict rather than overwriting it. Shadow DOM isolates CSS; it is not a security boundary against the website's own scripts.

## Automatic installation and rollback

```html
<script type="module"
  src="https://your-assets.example/panel-base/0.7.0/embed/loader.js"
  data-panel-base-config="https://your-site.example/panel-base-manifest.json"></script>
```

The loader waits for DOM readiness. Each explicit matching script found when the module bootstraps represents an instance; scripts inserted later with an already-evaluated module URL use `install(script)` explicitly; repeated `install(script)` calls return the same handle `{ready,dispose}`. Events `panel-base-ready` (runtime detail) and `panel-base-error` (message detail) are dispatched on that script. Failure never replaces the host page. HTTP/module/style errors, size limits and a 20-second startup deadline fail the instance; pending config fetches abort on removal. Removing the script disposes its automatic instance, including after setup. API users call `dispose()` before removing their scope. Retry after correcting a failed install by calling `install(script)` again or reloading the page.

Remote public config is fetched with `credentials:'omit'`, no referrer and redirects rejected. HTTPS is required in generated production snippets; loopback HTTP config is permitted for development only. There are no secrets, customer records, cookies, analytics, payment operations or business-data forwarding in this release. A public manifest must contain public content only. Hosting providers may retain ordinary access logs under their own policy; the addon itself does not collect them.

## Packaging and hosting

`npm run package:embed` prepares `releases/embed/panel-base-embed-0.7.0.zip`, its SHA-256 sidecar and a version directory. Nothing is published. This separate allowlisted dependency closure contains the original panel/workspace sources, required atoms/core/platform modules, isolated CSS, public manifest example and installer. It excludes Merchant, startup/demo code, backend services, credentials, private records and the paid starter archive. Assets are inherently inspectable; this is not DRM.

Unzip and upload under an immutable versioned HTTPS directory. Keep the relative tree intact. The same package works at the root or under a subdirectory and on a separate public asset origin. Serve `.js` as `text/javascript`, `.css` as `text/css`, `.json` as `application/json`, with `X-Content-Type-Options: nosniff`. For public cross-origin modules/styles/config use `Access-Control-Allow-Origin: *`, without credentials. Use long immutable caching for released versioned assets; use revalidation for owner-editable JSON. Never overwrite a deployed immutable version with different bytes: choose a new release version. Checksums cover the payload; the ZIP has a separate checksum.

`embed/tokens.css` is derived from canonical `dist/tokens.css` by replacing root/theme selectors with `:host` selectors and strengthening owned token declarations against outer-document important rules. The wrapper’s important reset/geometry/pointer declarations likewise prevent generic host `div` styles from covering the website. The checked-in derived file must match `scopedTokens()`; the package always derives its copy from current canonical tokens. `embed.css` and the derived tokens are loaded only inside the outer shadow root. `tokens.css` and `library.css` must never be loaded globally on someone else's site. Base starter builds include the linked installer subtree for a closed dependency graph; existing prepared Base/Shopify archives are not modified or published.

CSP must permit the asset origin in `script-src` and `style-src`, and the manifest origin in `connect-src`. The existing components also use inline shadow styles and style attributes. Sites forbidding these are unsupported in this release; do not weaken an existing merchant policy to force installation. No eval permission is needed. This is a current-browser module/custom-element/shadow-DOM/ResizeObserver/Popover integration, not a legacy-browser shim. Parent transforms/containment may change fixed positioning if API users mount in a transformed subtree; automatic installs target body. Existing top-layer host dialogs remain above ordinary embed surfaces. z-index defaults to 1000; verify against the particular host. Embeds are non-modal but open panels intentionally cover part of the page.

## Portability audit

Initial checkout: branch `feature/atom-capability-bridge`, HEAD `8c8d059a14130cac7b10c480ba934f679adc3653`; cached `origin/main` `7371d2bfe297afd49c142ad0d78f53afe34d3fcf` matches the handoff review. Cached remote comparison only; no fresh remote fetch claimed. Capability/agent branch work and unrelated marketing changes were preserved. No MCP dependency enters the embed.

`npm run package:embed` traverses literal module imports, dynamic imports, module-relative URLs and CSS imports, rejects nonlocal/forbidden dependencies and symlinks in each path segment. `checksums.json` is the actual dependency map with byte counts and hashes. Canonical catalog sources are metadata, not imports. The original baseline closure had no body-portal atoms. The record recipe adds transitive table/navigation helpers whose overlay definitions are bundled but never invoked as body portals; the context-menu chart shell is deliberately excluded. See [per-capability matrix](EMBED-PORTABILITY.md).

| Capability | Readiness for public embed | Evidence / limit |
|---|---|---|
| `workspace-panels-3`, panel and flyout factories | Ready locally | Existing panel, tabs, icon, summary, preview and workspace; desktop/phone fixture acceptance |
| Canonical tokens and explicit-host `ThemeProvider` | Ready as dependencies | Derived host selectors, provider bound to owned element; host document unchanged |
| `BasePreview` | Ready as panel dependency | Native top-layer popup remains nested; `eventTarget` scopes Escape to owned workspace, default remains document for existing consumers |
| `layout.portal(node,target)` | Host adapter required | Explicit target already supported; not exposed by manifest |
| Popover/tooltip/dropdown/context-menu atoms | Host adapter required | `atoms/overlays.js` can append to body and capture document events; excluded, no implicit enablement |
| Modal/drawer/confirm | Unsupported in public installer | Native modal/body portal can change host interaction; no factory |
| Toast | Host adapter required | Existing explicit `host` option; excluded pending independent acceptance |
| Notes/capture/recognition, charts/data renderers | Host adapter required | Need source, resource and permission/lifecycle contracts; not mounted by public configuration |
| Provider/account/merchant/commerce operations | Unsupported | Require independently authorized trusted services; never browser credentials |
| Other canonical library entries | Not installable through this v1 | Existing library examples are not proof of embed isolation; explicit adapters/acceptance required |

The panel/workspace observe their owners and clean observers, pointer/window listeners and animation frames on disposal. Global resize/scroll observations do not intercept host input. Preview previously captured Escape on document; the additive `eventTarget` property fixes this for explicit embed owners without changing standalone behavior. No global keyboard shortcuts or body lock are introduced. DOM readiness and removal handling belong only to the loader.

## Verification

`npm run check`, `npm test`, `npm run verify:embed`. The browser runner uses installed Chrome, Node's built-in CDP/WebSocket and `unzip`, no runtime dependency. It builds and independently extracts the actual ZIP and serves it from a second loopback origin under `/v0.7.0/`, exercising conflicting host styles, two embeds, native clicks/keys, focus/inert state, all placements, reduced motion, scroll, safe text, update rejection, disposal and repeated mounting. It also covers public script/config bootstrap, duplicate install, removal/abort, missing modules, offline, CORS, CSP, collisions, oversized config and installer preview/export. Network inspection checks zero provider/external commerce requests. It checks accessible control names and listener counts; this does not substitute for screen-reader or physical-device acceptance.

Initial sandbox suite: 52 file suites passed, 18 failed because localhost listeners are denied. Outside the sandbox, pre-change baseline: 328 passed, one Windows-only skip. Tests use ephemeral `127.0.0.1` servers and stop them afterward. Runtime installation opens no listener. Final exact results and unavailable checks are recorded in STATUS.md; broad `npm run test:browser` needs an unavailable optional Playwright installation.

## Parallel delivery acceptance

The completed addon baseline and current record recipe are independent of Square acceptance. Capability work continues from SPINE.md while an owned test site is arranged. The pilot gates only installation/acceptance on that platform, not universal capability development.

## Square pilot gate

No Square/merchant installation has been performed. First use an owned test site and one owner-selected feature; confirm available editor controls and actual published CSP/module behavior. Test home, catalog, product, mobile navigation, host cart and checkout independently; record screenshots/network/rollback evidence. Preserve existing commerce; never target Square internal selectors. Removing the code and republishing is rollback. Maine Vintage Toys requires its owner's permission before any installation.

Square's current [custom header/footer code guidance](https://squareup.com/help/us/en/article/6957-add-custom-tracking-code-to-your-website) lists eligible free/paid plans and places installation under Channels → Square Online → Settings → Tracking Tools. Its separate [visible embed-code section guidance](https://squareup.com/help/us/en/article/6899-add-external-content-and-widgets-with-embedded-code-in-square-online-store) lists Plus/Premium access. Verify actual account access; these are different insertion paths, not evidence that this module works on Square. Official docs checked 2026-11-27.

The [Snippets API](https://developer.squareup.com/docs/snippets-api/overview) remains early access, excludes checkout and has separate distribution requirements. No API installation, OAuth, hosting platform, marketplace listing or paid campaign is implemented. Commerce connector, hosted public-config editing and future MCP remain deferred behind the handoff's review gates.

## Additive image inspection (UC-06)

The same optional record payload accepts `inspection`; the existing editor adds two optional public HTTPS URL/label fields and an initial single/side-by-side view selector. Empty fields preserve prior behavior and make no image requests. The same preview/export/runtime/package lifecycle applies, including invalid-update retention and disposal. Cross-origin image hosts must permit anonymous image reads, and the website CSP must allow the image source. This adds no provider, upload/proxy service, durable store or private-image credential handling. [Approved interaction/source contract and reuse audit](IMAGE-INSPECTION.md).

## Panel-owned flyouts (UC-18)

Optional `owner:{featureId,direction,span,align,offset,depth}` on a flyout references another feature in this same manifest. Its existing `placement` supplies the edge. Referenced owners can themselves be flyouts; missing/self/circular references reject before replacing mounted content. Workspace-edge features without `owner` retain inward behavior. Same loader/runtime, update/dispose, public JSON, snippet and dependency-closure packaging. The single-feature form remains intact; supply/edit public JSON for multi-feature ownership. [Complete schema and lifecycle example](PANEL-OWNERSHIP.md). No durable data or provider integration is introduced.

UC-15 adds optional `record.builder` for an ordered quantity draft from supplied public IDs/labels/measures/constraints. The existing recipe selector, preview, runtime, configured JSON export and closure package are reused. Apply confirms a copied session snapshot; it does not silently rewrite the public manifest or store data. Hosts explicitly own saving/revision checks through the component's Apply adapter/event or a revised manifest. [Configuration and lifecycle](COLLECTION-BUILDER.md).

UC-16 optionally accepts `record.recordComparison` through the same public manifest. It compares explicit typed field mappings and reuses the source-bound image inspector. Earlier `record.comparison` numeric-reference behavior stays unchanged. Configured initial pair/filter/image references export normally; transient selections do not silently rewrite the manifest. Invalid typed/mapping/image configuration preserves mounted content. [Source/view contract](RECORD-COMPARISON.md). No provider discovery or data persistence.

UC-17 supplied related records: [contract and lifecycle](RELATED-RECORDS.md). `core/related-records.js:relatedRecords/projectRelated` supplies exact-ID directed one-hop projections with first-appearance order, retained reasons/ranks and separate unknown/self/duplicate diagnostics. `components/related-records.js:createRelatedRecords` reuses itemCollection/native controls, copied event or guarded host activation, source selection/reset and disposal. Optional `record.related` uses the same record/addon preview/export/runtime/package path. Examples share fictional card/jewelry/equipment configuration; no provider, persistence or commerce write. Checks: `tests/related-records.test.mjs`, existing library and extracted-addon/package browser runners; observed results in SPINE.md.

UC-19 optional [public item sharing](PUBLIC-SHARING.md) uses explicit host-supplied public canonical URL/title/text/image, fixed configured visitor destinations, native device share and copy/manual fallback. `createPublicShare` composes existing controls; `record.sharing` flows through the existing addon preview/export/runtime/package. Existing collection actions can mount the same disposable component. Native Shopify blocks/cards use aligned Liquid markup with canonical generated validation/device/action modules; this repository’s Mayfaire shop requires provider `onlineStoreUrl`. No provider post, private record serialization, third-party script, commerce write or publication. Checks: `public-share.test.mjs`, library/addon/package runners, local Theme Check/Shopify fixture and extracted Mayfaire runner. Observed receipts: SPINE.md.

## Discovery-to-configuration proof (Phase 3 candidate)

Development-only acceptance in `tests/embed.test.mjs`: resolve canonical housing and collection completion with the existing host admission list, select the existing fictional card record, configure `feature.record.completion`, validate and roundtrip the manifest, then evaluate the existing completion function. The housing is installable; completion is a composed record dependency, not an independent factory. A second equipment configuration uses the same capability without domain-specific code. Unsupported factory IDs and negative quantities must fail. Existing extracted-addon browser checks already cover export/recreation, exact completion display, invalid update retention and disposal. No new runtime, manifest fields, public factory, permission or packaged dependency added. Fresh execution pending; this is a candidate proof, not a verified milestone. User-defined arrangement of arbitrary record sections remains outside v1.
