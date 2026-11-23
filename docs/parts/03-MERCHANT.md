# Part 03 — Merchant's Square

**Purpose:** business-side inventory intake, photos, AI research, queue/review, listing and shows.

**Code:** `dist/merchant/` browser composition; `server/merchant/` authenticated host routes and provider adapters; `supabase/functions/` server functions; `supabase/migrations/` database changes. Business meaning does not belong in the reusable kit.

**Rules:** authentication and tenant/workspace authorization are server-enforced, not browser flags. Preserve seller facts and provenance; suggested prices/listings are not approval. Approval/publication must use versioned, authorized inputs. Never put provider secrets in client code. Treat integrations and out-of-order async responses as failure-prone.

**Detailed contracts:** [MERCHANTS-SQUARE](../MERCHANTS-SQUARE.md), [INVENTORY](../INVENTORY.md), [QUEUE](../QUEUE.md), [WORKFLOW-MIGRATION](../WORKFLOW-MIGRATION.md), [WORKSPACE-CONNECTIONS](../WORKSPACE-CONNECTIONS.md), [SHOWS](../SHOWS.md).

**Verify:** relevant `tests/merchant-*.test.mjs` plus `supabase/tests/` and browser fixtures. A mock Shopify/Whatnot fixture proves local behavior, **not** actual provider publication. [VERIFICATION](../VERIFICATION.md).

**Still planned:** see [MARKETPLACE-ARCHITECTURE](../MARKETPLACE-ARCHITECTURE.md) for central durable fan-out/marketplace ambitions; don't state proposals as shipping features.
