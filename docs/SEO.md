# Portable SEO and context suggestions

Inherits [PANELBASE.md](../PANELBASE.md) and [PROGRAMS.md](PROGRAMS.md). The specialized behavior below applies to this capability or host, not to every PanelBase installation.

Trigger: an owner configures search/sharing information now or later, requests drafts from an explicitly chosen public store, or applies reviewed settings. This is a new packaging feature. Original tools outside the browser kit own metadata/file I/O; page content, atoms, customer data, stock, prices and purchase readiness remain unchanged.

## Static settings

The starter contains `seo.config.json`, `site-seo.mjs` and its `release/seo.mjs` helper. Set `siteName`, your actual HTTPS `siteUrl`, `language` and optional absolute HTTPS `socialImage`. The site URL starts blank so customer sites do not inherit the developer's canonical domain. Include a hosting subdirectory in siteUrl when appropriate. Each `pages` entry names an existing relative HTML `file`, `title`, `description`, optional sharing-image override and boolean `index`. Add entries when real pages exist; no empty product pages are manufactured.

In an extracted starter (Node 22+, no dependencies):

```sh
node site-seo.mjs --directory public
node site-seo.mjs --directory public --apply
```

These are also `npm run seo:preview` and `npm run seo:apply`. In the source repository those commands target dist/ through scripts/site-seo.mjs. Without Node, edit the same metadata directly in each HTML head.

Preview validates all pages and reports changed files without writes. Apply first saves original files and a list of newly created paths in `.seo-backups/<unique-id>/` beside the public directory, then replaces files using temporary writes/renames. Backups remain until explicitly removed. Multi-file replacement is not transactional: restore from the backup after an interrupted disk write. Repeating Apply with identical inputs changes nothing.

Generated static HTML contains title/description, canonical and og:url when a site URL exists, robots indexing choice, Open Graph/Twitter tags and document language. Blank images are omitted. The tool owns marked metadata blocks, replacing duplicate standard metadata on configured pages. Existing application JSON-LD, scripts, styles, unrelated head tags and body content remain. It does not invent ratings, offers or schema types.

With siteUrl, sitemap.xml includes configured indexable pages and robots.txt references it. Without siteUrl, canonical/og:url/sitemap are omitted. An existing sitemap blocks a blank-URL run, and existing custom robots rules block replacement. Generated crawler files are supported by the Base/standalone previews, package allowlist and prepared Cloudflare MIME table. Noindex is a discovery preference, not access control.

Apply changes local source only; explicitly redeploy it when ready. Intentional edits change the original installation manifest's hashes. This is not a customer updater, ownership verification or Search Console submission.

## Suggestions from actual store context

The first adapter reuses the existing public Shopify Storefront reader:

```sh
node seo-suggest.mjs --directory public --shop your-store.myshopify.com --name "Your actual shop"
```

For a chosen collection add `--collection collection-handle --collection-title "Actual collection name"`. Optional `--description` supplies factual overall site copy. In this repository use scripts/seo-suggest.mjs and --directory dist.

It makes one bounded read of at most 20 public products and prints source-bound drafts, including whether the sample is partial. Drafts reuse supplied product names/descriptions/alt text, preserve custom SEO values if an explicit adapter provides them, and flag missing descriptions/images/alt text. This is deterministic text composition/excerpting, not generative AI; no paid service, Admin credential, provider write, checkout or automatic pagination is involved. It does not infer material authenticity, certifications, shipping promises or keyword volume. Source claims and proposed image descriptions still require review. Missing fields remain explicit.

Other hosts can call `suggestSEO(context)` with explicitly selected public facts. It never guesses targets or reads private notes/browser state. Suggestions do not automatically become page settings or Shopify changes. The public reader does not fetch Admin SEO overrides. A finished in-app comparison/Apply panel, account adapter and Shopify writer are future layers requiring the existing source/input/version contracts. The current deliverable is the portable foundation and read-only suggestion adapter.

## Product-checker workflow integration

This integration lives in the separate Merchant application in the source repository. The static starter ships the common core and read-only context tool, not Merchant accounts, backend services or its inventory editor.

Merchant now connects its existing research description to SEO after public evidence filtering. No new model call or research stage is added. `core/product-seo.js` is the original shared, browser-independent generator (70-character title/160-character description bounds), also used by standalone context drafts. Application callers explicitly omit only their exact generic description-disclosure suffix; product-specific uncertainty remains in the source. The full listing still retains its disclosure.

New items expose **Search listing preview** in full review. Initial metadata is bound to the item version. **Preview SEO from description** sends the current unsaved review to `/items/:id/seo-preview`; the server rechecks Auth, workspace membership and expected version, applies the existing review/evidence rules in memory, and returns a read-only draft. It never saves the item, calls AI or publishes. Description edits invalidate pending previews, and scope/version changes prevent late results from replacing the current view. Approval derives metadata again from the final public listing and supplies Shopify's native seo fields only when creating a new product. New image alt text uses the final public title instead of the capture filename. Existing mappings/channel approvals/resumes do not overwrite custom SEO.

Existing Shopify products show their actual SEO fields when the updated inventory connector returns them. **Suggest SEO from saved description** uses the current saved Shopify title/body and fills a local draft. Unsaved product edits must be applied first; manual SEO drafts are not overwritten by another suggestion. **Apply SEO to Shopify** uses a dedicated metadata-only connector action with product/variant timestamps. Ordinary description edits leave custom SEO untouched; a stale/uncertain SEO write keeps the draft and does not retry. Older connector responses without SEO data show an unavailable message rather than blank editable overrides. No bulk catalog rewrite occurs.

Provider preparation uses the live function snapshots, not the working tree's unrelated pending backend work. `node scripts/prepare-product-seo.mjs` makes reviewable payloads under `.local/product-seo-2026-11-19/` without deployment. It preserves all unrelated live support bytes and existing authentication settings; the local Edge bridge is replaced in that prepared payload with the exact original core module bytes. There is one maintained implementation, no additional dependency and no database migration. Provider activation remains an explicit owner choice. See STATUS.md for actual deployment state; local tests are not live write acceptance.

## Shopify theme edition and discovery

A Shopify edition is a separate Liquid/Online Store 2.0 adapter using real product/collection context, page_title, page_description, canonical_url and product/image data, with merchant overrides respected. A complete theme also needs templates/sections, variants/cart/search, accessibility, localization, performance, editor compatibility and install testing. No theme is created or published by this foundation change.

Downloads are not a direct ranking metric. Useful demos, legitimate editorial references and voluntary relevant links can help discovery. There is no forced footer/link network or automatic promotional posting. Current Shopify Theme Store requirements prohibit designer-credit/affiliate links in theme files and require exclusive distribution of listed themes through that store, originality and review. The standalone kit's distribution model cannot be treated as an approved Theme Store product.

## Checks and references

tests/site-seo.test.mjs covers escaping, idempotence, page/URL scopes, previews/backups/conflicts and source-based suggestions. Distribution/Cloudflare/program tests cover the packaged tools and crawler MIME boundaries. Verify generated initial HTML in a browser, not just client-side document.title. Observed results and publication limits are in docs/STATUS.md in the source repository.

- [Google title links](https://developers.google.com/search/docs/appearance/title-link)
- [Google canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
- [Google link spam policies](https://developers.google.com/search/docs/essentials/spam-policies)
- [Shopify theme SEO](https://shopify.dev/docs/storefronts/themes/seo/metadata)
- [Shopify dynamic sources](https://shopify.dev/docs/storefronts/themes/architecture/settings/dynamic-sources)
- [Shopify Theme Store requirements](https://shopify.dev/docs/storefronts/themes/store/requirements)
