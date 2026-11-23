# Part 06 — Delivery, security and verification

**Purpose:** package, test and deliberately release PanelBase without exposing private Merchant code or data.

**Code:** `scripts/` verification, packaging and release; `deployment/` Cloudflare/delivery handlers; `server/static-host.mjs`; `tests/`; `supabase/tests/`.

**Rules:** keep local edits, prepared bundles and published releases distinct. Packages exclude credentials/business-only assets; verify path traversal and cross-program serving boundaries. Authorization stays on trusted backend services. Browser fixtures, sandbox checks, remote production reads and real transactions must be labeled as different evidence.

**Common commands:** `npm run check`, `npm test`, `npm run package:base`, `npm run verify:package`, `npm run publish:status`, `npm run prepare:deploy`. **Do not run `npm run deploy:base` unless explicitly authorized**; it publishes.

**Detailed contracts:** [DISTRIBUTION](../DISTRIBUTION.md), [PUBLISHING](../PUBLISHING.md), [VERIFICATION](../VERIFICATION.md), [CACHE-AND-SESSION-SECURITY](../CACHE-AND-SESSION-SECURITY.md), [PAID-DOWNLOADS](../PAID-DOWNLOADS.md), [STATUS](../STATUS.md).

**Verify:** recorded command, actual result, environment, fixtures versus live, date, and any skipped checks. Old passing evidence is not proof of current readiness.
