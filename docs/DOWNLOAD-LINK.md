# Panel Base hosted download

Inherits [PANELBASE.md](../PANELBASE.md) and [PAID-DOWNLOADS.md](PAID-DOWNLOADS.md). Host-specific rules and dated evidence below do not impose a universal account, service or commerce requirement, or authorize provider operations.

**Current buyer-only implementation:** see [PAID-DOWNLOADS.md](PAID-DOWNLOADS.md). The owner authorized Shopify-paid delivery with seven-day links, replacement on request and refund revocation. It is deployed disabled pending the store signing secret and customer-email setup. Older shared-link and closure records below are history. Do not restore the public handler.

**CURRENT: PUBLIC DOWNLOAD DISABLED (November 22, 2026).** The owner objected to unrestricted access; the earlier request for a URL did not remove the buyer-only requirement. The shared-link implementation below is historical, not the accepted delivery design. Worker `panel-base-download` now runs `deployment/panel-base-download-closed.mjs`, has **no R2 binding**, and returns **403** at the download URL. Closure deployment `e177c9c29f6a4c6983286050cd06e895` was verified live. Private ZIPs and the current release pointer remain intact. Do not redeploy the open download handler or expose this as a functioning buyer download before a trusted payment gate exists.

Owner direction, November 22, 2026: create a stable HTTPS address for the existing Cloudflare-hosted ZIP, for the owner to put into Shopify's digital delivery. This supersedes the earlier requirement that no shared download URL be exposed. The link is shared access: it does not authenticate a buyer, verify payment, generate individual codes or send emails. Shopify delivery configuration and product publication remain separate actions.

Download URL: **https://panel-base.site/downloads/panel-base-starter.zip**

`deployment/panel-base-download.mjs` is an independent Worker named `panel-base-download`, bound to the existing private `panel-base-releases` R2 bucket as `RELEASES`. One exact route maps the URL above to that Worker. The R2 bucket's managed public domain stays disabled; there is no bucket listing or arbitrary-object endpoint. The website Worker and other routes are independent.

Trigger: GET or HEAD of the exact download URL. Expected result: resolve bucket-root `latest.json`, validate its release identity and exact starter archive key, and stream the current ZIP with `application/zip`, an attachment filename, content length and release header. HEAD reads archive metadata only. Other methods return 405; invalid/missing release metadata or files return 503 without private object details. Responses use no-store and noindex headers. The URL is not linked from the public homepage. Anyone with the URL can download; robots headers are indexing instructions, not access control.

To publish a newer download, build and verify the Base-only starter, upload both archives under the immutable content-hash prefix, read back and compare sizes/SHA-256, write that release's manifest, then update and read back `latest.json`. The existing URL resolves the new pointer on subsequent requests. Saving source or publishing only the public website does not advance downloads. Preserve older release prefixes.

Published November 22: release `71cf1d8f859e807ce4343def7a9b136eec465761fb35e123beb4f543ebdec3e8`; starter **325227 bytes**, SHA-256 `c1d67f0e3c7c0db6328eda76632952697f3a573348672cb533548cfd70f54e90`. Worker deployment `9d5a518051a34a0dabf5971de2f04d7f`; route `8e7f4897b36e4c2ab6434b981cde6940`.

Verification: both R2 archives were downloaded through the authenticated connector and matched expected sizes/hashes before the pointer advanced. The public starter download then matched the local ZIP byte-for-byte, passed ZIP CRC checks for 166 entries, and returned HTTP 200 with the expected MIME, attachment and cache headers. HEAD returned the correct length; POST returned 405 and `/downloads/latest.json` returned 404. The existing website release marker is unchanged. Four focused Worker tests cover streaming, metadata-only HEAD, path/method restrictions, malformed pointers and pointer updates. Private receipts are under `.local/download/`. Shopify link acceptance, attachment, product activation and real paid-order delivery have not been performed or verified by this download-URL change.

API reference: [Cloudflare R2 Workers bindings](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/).
