# Part 04 — Integrations, connectors and MCP

**Purpose:** one trusted provider operation can serve a manual UI caller and, later, a permitted AI tool caller without duplicating authorization/business logic.

**Code:** `dist/core/connectors.js` defines bounded, copied operation metadata; `server/connectors.mjs` supplies trusted dispatch/authorization/validation; `server/merchant/` owns live Merchant adapters; `supabase/functions/` contains backend provider functions.

**Current vs planned:** the connector foundation and selected Merchant Shopify/Whatnot operations are implemented. The reviewed docs explicitly say **AI/MCP transport is not implemented**; operation descriptors are not an MCP server. A universal integration of arbitrary existing websites is a product direction, not a verified capability.

**Critical rules:** verified server principal; per-call connection authorization; deny by default; writes require explicit host permission; validation before and after provider calls; no secret exposure; bounded timeouts; no silent retries of uncertain writes; report unsupported provider operations honestly.

**Detailed contracts:** [CONNECTORS](../CONNECTORS.md), [MARKETPLACE-ARCHITECTURE](../MARKETPLACE-ARCHITECTURE.md), [WORKSPACE-CONNECTIONS](../WORKSPACE-CONNECTIONS.md), [ETSY-SETUP](../ETSY-SETUP.md). External library/API documentation (for example Context7) can support implementing an adapter, but **this repository is the source of truth for PanelBase's APIs**.

**Verify:** `tests/connectors.test.mjs`, Merchant connector/publishing tests and server authorization scenarios. Record exact provider calls/fixtures separately.

## Future PanelBase MCP / resolver direction (not implemented)

The owner proposes an **existing-project extension workflow**, not a second PanelBase implementation: an authorized AI client discovers an existing component, reads its verified contract, proposes configuration, previews a bounded change, and applies it only after approval. A human visual editor should issue the **same validated operations** (for example position, dock, visibility or style) through one deterministic resolver; do not generate replacement CSS/JS for operations the kit already supports.

Proposed operations are discovery, schema/configuration lookup, dry-run/preview, apply, versioned change record, and rollback. These are a **design direction**, not current exported APIs. The plain HTML adapter is the initial external-host pilot; React, WordPress and Shopify adapters require separate contracts and real-project acceptance. Some capabilities will require new code, not configuration alone. Untrusted site/project content must not grant operations or override policy. Remote MCP authentication and customer permissions remain explicit decisions.

The separately proposed **Agent Guild** is development tooling, not part of the customer MCP runtime: the owner publishes narrow tickets, workers voluntarily claim/pass, request specialist help, obey versioned contracts, and submit changes to independent verification. Do not conflate worker XP or orchestration policies with PanelBase customer permissions or component APIs. Keep detailed Guild planning in its own project rather than copying its task history here.
