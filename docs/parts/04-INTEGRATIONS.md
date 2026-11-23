# Part 04 — Integrations, connectors and MCP

**Purpose:** one trusted provider operation can serve a manual UI caller and, later, a permitted AI tool caller without duplicating authorization/business logic.

**Code:** `dist/core/connectors.js` defines bounded, copied operation metadata; `server/connectors.mjs` supplies trusted dispatch/authorization/validation; `server/merchant/` owns live Merchant adapters; `supabase/functions/` contains backend provider functions.

**Current vs planned:** the connector foundation and selected Merchant Shopify/Whatnot operations are implemented. The reviewed docs explicitly say **AI/MCP transport is not implemented**; operation descriptors are not an MCP server. A universal integration of arbitrary existing websites is a product direction, not a verified capability.

**Critical rules:** verified server principal; per-call connection authorization; deny by default; writes require explicit host permission; validation before and after provider calls; no secret exposure; bounded timeouts; no silent retries of uncertain writes; report unsupported provider operations honestly.

**Detailed contracts:** [CONNECTORS](../CONNECTORS.md), [MARKETPLACE-ARCHITECTURE](../MARKETPLACE-ARCHITECTURE.md), [WORKSPACE-CONNECTIONS](../WORKSPACE-CONNECTIONS.md), [ETSY-SETUP](../ETSY-SETUP.md). External library/API documentation (for example Context7) can support implementing an adapter, but **this repository is the source of truth for PanelBase's APIs**.

**Verify:** `tests/connectors.test.mjs`, Merchant connector/publishing tests and server authorization scenarios. Record exact provider calls/fixtures separately.
