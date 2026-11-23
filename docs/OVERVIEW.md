# PanelBase — system overview

_Last documentation snapshot: 2026-11-23. Source: GitHub `main`, tree `7371d2b`._

## What this is

PanelBase is a portable, dependency-free JavaScript/Web Components workspace kit. The **same reusable components** support separately composed programs: **Panel Base** (general-purpose workspace), **Merchant's Square** (inventory, research, selling), and **Mayfaire Fire** (public handmade storefront). The repository also contains a **separate Shopify Liquid theme**.

The central idea is simple: an atom or panel is a reusable building block, and an application supplies its actual data and behavior. A panel can float, dock at an edge as a flyout, and retain the same mounted content. The kit must not depend on the private Merchant account/business layer.

## Find a system

| Area | Ownership | Reference |
| --- | --- | --- |
| Core, atoms, displays, charts | `dist/core/`, `dist/atoms/`, `dist/display/`, `dist/charts/` | [01 — Kit](parts/01-KIT.md) |
| Panels, flyouts, workspace, layouts | `dist/components/`, core docking/layout | [02 — Workspace](parts/02-WORKSPACE.md) |
| Inventory, AI research, review, merchant flows | `dist/merchant/`, `server/merchant/`, `supabase/` | [03 — Merchant](parts/03-MERCHANT.md) |
| Connector APIs, future AI/MCP entry points | `dist/core/connectors.js`, `server/connectors.mjs` | [04 — Integrations](parts/04-INTEGRATIONS.md) |
| Mayfaire Fire and Shopify theme | `apps/mayfaire-fire/`, `themes/panel-base-shopify/` | [05 — Sites](parts/05-SITES.md) |
| Packaging, deployment, security and verification | `scripts/`, `deployment/`, `tests/` | [06 — Delivery](parts/06-DELIVERY.md) |

Each part has **what it owns → where code lives → hard rules → how to verify → what is still planned**. Individual change notes go in [updates](updates/README.md). Read the part relevant to your task; no need to read the entire documentation library.

## Commands

```sh
npm start                 # Panel Base, http://127.0.0.1:4174
npm run start:merchant    # Merchant's Square, http://127.0.0.1:4173/merchant.html
npm run start:mayfaire    # Mayfaire Fire, http://127.0.0.1:4176
npm run check             # Syntax
npm test                  # Node tests
```

A Node.js installation is required. The root package declares no third-party dependencies. Browser/hosted/provider checks require separate evidence; a syntax pass alone does not prove interaction or production readiness.

## A change in four steps

1. **Identify one owner** from the table and read its part plus its linked detailed contract. Inspect affected callers and tests.
2. **Change the smallest owning layer.** Preserve boundary/API/data rules. Do not silently turn a planned feature into an implemented one.
3. **Verify.** Run targeted tests, then `npm run check`, `npm test`, and appropriate browser scenarios. Record what you actually ran.
4. **Update one part if its behavior changed**, and add one short dated record under `docs/updates/`. Do not repeat the same information in five documents.

## Current boundaries

- Shared kit imports must not pull in Merchant auth, state, secrets or provider data.
- Merchant owns server-verified permissions, provider credentials and authoritative inventory writes.
- Connector definitions/execution exist; a general public **PanelBase MCP server/transport is not yet implemented** in this reviewed snapshot.
- Saving source is **not** publishing. The live site and hosted delivery require deliberate separate release steps.
- Dated test and deployment entries in `docs/STATUS.md` are **historical evidence**, not automatic proof of current live behavior.

## Detailed legacy reference

The existing `docs/` collection is retained as reference, not deleted. Start with [ARCHITECTURE.md](ARCHITECTURE.md), [SYSTEMS.md](SYSTEMS.md), [KIT-API.md](KIT-API.md), [VERIFICATION.md](VERIFICATION.md), and [STATUS.md](STATUS.md). For agent rules see [AGENTS.md](../AGENTS.md).
