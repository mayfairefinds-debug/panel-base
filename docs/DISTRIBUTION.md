# Standalone Panel Base distribution

Inherits [PANELBASE.md](../PANELBASE.md) and [PROGRAMS.md](PROGRAMS.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

Trigger: run `npm run package:base`. Expected result: a deterministic Base-only installation directory, complete starter ZIP, and upload-only website ZIP under ignored `releases/`. Building is local and performs no provider/account/payment operation. This implements the first portable package in PLATFORM-SITES.md, not its hosted editor, customer platform, independent backend or update service.

## Contents and ownership

The starter also includes optional original [SEO tools](SEO.md): editable site/page settings, static metadata/robots/sitemap generation with preview and backup-before-Apply, and bounded read-only public Shopify context drafts. A customer canonical URL starts blank. Generator/config/docs stay outside public/ and outside the website ZIP. Existing public source remains byte-for-byte selected; generated crawler files are allowed only as robots.txt/sitemap.xml and use appropriate MIME types. Existing custom robots rules are not overwritten.

`public/` contains the unchanged browser program, seven-layer kit, 194-entry registry, additive examples and Base browser contract pages. Selection uses the existing Base asset policy plus a strict ordinary-file/extension/path check. Merchant modules/pages, browser-proof fixtures, server implementations, Supabase, root/private configuration, dotfiles, session stores, business records and backups are never selected. Included symlinks and unexpected file types fail the build instead of following them. Missing local JS/CSS/HTML dependencies fail the build. No application implementation is copied from another project; the builder copies this repository's original files byte-for-byte.

The full starter includes original dependency-free Node preview and manifest verification tools, a minimal package.json, setup/customization instructions and release notes. Node is optional for hosting: upload the contents of public/ or the website ZIP to an ordinary static web host. Do not upload the enclosing project folder. A static host must serve JS modules with correct MIME types. Use HTTPS for browser device APIs; opening index.html directly with file:// is not supported.

Output identity derives from the version and sorted file hashes. The file manifest records every payload file's byte length and SHA-256. Verification rejects changed/missing/extra files and symlinks. Hashes detect accidental change; an unsigned manifest is not a signature or trusted automatic-update mechanism. The builder uses original ZIP generation with Node zlib, no new dependency or installed archive tool requirement. Existing artifacts with matching identity are verified and reused; a corrupt existing artifact is an error, never silently replaced.

## Preserved behavior and limits

Sample counters remain samples. Notes/layout/settings stay on the current browser origin, never become shared server records. Changing host/domain/subdirectory may change browser-local scope; back up notes before moving. Profile/contact values remain session-only. No automatic transfer of the operator's state or credentials. Native browser recognition stays platform-dependent; the optional Windows/local recognition bridge and online service are not included in static hosting. Capture/original preservation and manually typed transcription remain usable without those services. No physical hardware permission is requested just to install.

No customer accounts, purchase entitlement, site-content editor, private server write API, payment collector or automatic updater is introduced. The working source now includes the original [public Shopify storefront adapter and purchase-panel composition](STOREFRONT.md), with owner-specific public identifiers in `storefront-config.js` and sales readiness disabled. Replace the public configuration when adapting a copy for another store. Public product/cart access does not grant access to the operator's private records or R2 files. Source files are editable and manually redeployable. Commercial license, pricing/delivery terms and Shopify product configuration remain owner decisions; creating this release does not settle them.

## Cloudflare path

**Current correction, November 22:** the shared URL was closed after the owner objected to unrestricted access. It now returns **403**, and the Worker has no bucket binding. Buyer-only access remains required; the shared-link publication recorded below is history, not authorization to republish it. [Current status](DOWNLOAD-LINK.md).

**Current owner direction, November 22, 2026:** a shared download URL is now deployed at **https://panel-base.site/downloads/panel-base-starter.zip** for the owner to use in Shopify delivery. It serves the current verified R2 release; it does not check an order or issue buyer-specific access. This explicit request supersedes the earlier no-shared-link restriction below. [Current implementation, release and update procedure](DOWNLOAD-LINK.md). Older entries below remain the setup history.

### Buyer-only release hosting

The owner selected **buyer-only after payment** for the Cloudflare download on 2026-11-17. Do not put the paid ZIP in public static assets, expose an R2 public domain, or treat knowledge of a URL as purchase verification. Package creation remains local; hosted release updates require an explicit publish action. This affects distribution, private provider storage and future Shopify delivery authorization, not kit components or browser-local data.

Private R2 storage is the intended origin for the archives. Immutable release objects and a latest-release pointer should identify separately what was purchased and what is currently available. Buyer-facing delivery must verify payment through a trusted service before issuing bounded access; storing a ZIP privately alone does not implement that gate. Shopify Digital Products attachment/delivery remains a separate operation and has not been verified working. No public or buyer-facing Cloudflare download URL exists yet.

Provider check on 2026-11-17: listing R2 buckets returned **HTTP 403 / Cloudflare code 10042**, “Please enable R2 through the Cloudflare Dashboard.” Cloudflare's [R2 setup instructions](https://developers.cloudflare.com/r2/get-started/) require completing the R2 subscription checkout in Storage & databases → R2 → Overview. No subscription, billing change, bucket or object was created. Resume with private storage creation/upload/readback after the owner enables R2, then implement and verify paid delivery before advertising a working download.

**Resolved 2026-11-17 20:19 UTC:** after the owner enabled R2, created private bucket `panel-base-releases` in account `d7fb2173684a6cab80b63254d5ce258a` (default jurisdiction, Standard storage, provider-selected ENAM location). Uploaded release `b01c65de326f19bf102165b0ae2a11409f959cea39126358363b721811cc7ca4` as:

| Object beneath `releases/<contentHash>/` | Bytes | SHA-256 |
|---|---:|---|
| `panel-base-starter.zip` | 298852 | `31f074120a6613c22302ab51961bff6151664023c23b41ef5be93f4cef73fc1b` |
| `panel-base-website.zip` | 282308 | `061eaace03c9ee160ce9ba0efab23a1e801547ae37b4b13bc78f8dda73c06d6a` |

Authenticated binary download of both objects matched local byte lengths and SHA-256 values. `releases/<contentHash>/manifest.json` records these objects; bucket-root `latest.json` contains the same manifest and was read back. The managed r2.dev domain is disabled and custom domains are empty. There is no public download endpoint. These hash-addressed keys are retained by publishing convention; object-lock enforcement is not configured.

For an explicitly requested download release: build/verify locally, inspect `releases/latest.json`, upload archives under the full content-hash prefix through authenticated R2 object PUT, download and hash both objects, write the per-release manifest, then advance bucket-root `latest.json` and read it back. Preserve earlier release prefixes. Do not advance the pointer on incomplete/failed verification. This is a manual operator workflow, not an automatic save watcher or an integrated Publish button. Website deployment and Shopify delivery attachments remain independent release actions; a future buyer download service can resolve the private pointer only after trusted purchase verification. The existing $19 Shopify product still reads DRAFT with no files/links after this upload.

The website ZIP is a ready-to-upload static asset bundle. Cloudflare documents folder/ZIP upload through [Cloudflare Drop](https://cloudflare.com/drop): preview first, then claim into the customer's own account and connect a domain. The temporary preview expires after one hour unless claimed. The package itself never requires access to the operator's Cloudflare account. New hosting should use Workers Static Assets; no paid service, DNS change or publishing is performed by the builder.

Automatic deployment from panel-base.site, public Git templates, domain automation, checkout handoff and inherited updates remain separate. There is no fabricated Deploy button pointing at an unpublished repository. Shipping the manual package is supported independently of those integrations.

The owner's own program is now hosted at https://panel-base.site through a separate [explicit publishing adapter](PUBLISHING.md). This does not make Cloudflare a kit dependency or automatically change Shopify's attached ZIP/customer installations. The version-label correction generated a newer local package identity; earlier package artifacts remain intact.

## Verification

After source updates, run `npm run package:update` to refresh the customer starter/website ZIPs and the separate Shopify theme ZIP using the existing deterministic builders. Read the current archive paths from `releases/latest.json` and `releases/shopify/latest.json`; previously shared hash-addressed paths continue to identify their older release. The existing `npm run prepare:deploy` and `npm run deploy:base` commands run this local refresh first and stop if it fails. Editing source or committing Git alone does not run packaging. This refresh does not upload Shopify attachments, advance private hosted downloads, publish a theme or update customer installations; those remain explicit owner-authorized delivery operations.

`npm run package:base` creates/validates the payload and archives; `node <release>/verify.mjs` verifies the extracted full starter. `node <release>/serve.mjs` previews public/ on loopback (default 4180), including optional `BASE_PREFIX=/example` for subdirectory verification. The preview refuses paths outside public/, symlinks, unsupported methods and unavailable API endpoints. It is a development tool, not a production application server.

Distribution tests verify real package exclusions, original-byte hashes, dependency closure, deterministic ZIPs, extraction/integrity, corruption/extra-file/symlink rejection, root/subdirectory serving and missing-file 404s. Existing browser contracts run against the extracted package at desktop/phone sizes. A second independent static server verifies ordinary-host compatibility. Local checks do not establish a deployed Cloudflare installation; live acceptance is recorded separately in STATUS.md.

Sources checked 2026-11-17: [Cloudflare Drop](https://developers.cloudflare.com/changelog/post/2026-07-08-cloudflare-drag-and-drop/), [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/), [Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/).

## Separate public embed artifact

`npm run package:embed` prepares a separate deterministic, versioned public dependency-closure ZIP and checksum sidecar under `releases/embed/`. It does not include or unlock the paid starter, ship Merchant/backend code, publish assets or change Shopify packages. Self-host the relative module/CSS tree and a public site-owned JSON manifest; MIME, CORS, CSP and rollback requirements are in [UNIVERSAL-EMBED.md](UNIVERSAL-EMBED.md). The Base library links to the local installer, so new starter builds include that installer subtree and its public example JSON to retain a closed dependency graph. Previously prepared archives stay unchanged.

Phase 1 additive record recipe: the same embed closure builder now follows required display/chart/preset dependencies and derives `embed/record.css` from canonical library styles inside a record-only CSS scope. No alternative packager or paid-delivery change. The original completed-addon ZIP is preserved in `releases/embed/` and `.local/hobby-baseline/`; current local preparation uses `releases/embed-hobby-preview/`. These are local development artifacts with the existing package version, not different bytes published to an immutable release URL. Choose a new release identity before any eventual publication. [Current receipt](SPINE.md).

UC-19 optional [public item sharing](PUBLIC-SHARING.md) uses explicit host-supplied public canonical URL/title/text/image, fixed configured visitor destinations, native device share and copy/manual fallback. `createPublicShare` composes existing controls; `record.sharing` flows through the existing addon preview/export/runtime/package. Existing collection actions can mount the same disposable component. Native Shopify blocks/cards use aligned Liquid markup with canonical generated validation/device/action modules; this repository’s Mayfaire shop requires provider `onlineStoreUrl`. No provider post, private record serialization, third-party script, commerce write or publication. Checks: `public-share.test.mjs`, library/addon/package runners, local Theme Check/Shopify fixture and extracted Mayfaire runner. Observed receipts: SPINE.md.
