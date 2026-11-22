# Mayfaire Fire project search and next steps

Search performed 2026-11-17 after the owner asked whether a Mayfaire Fire website had already been made. This records the inspected scope so later work does not repeat the same search or claim a missing project is definitely nonexistent.

## Findings

- No separate Mayfaire Fire public website project was found under `~/Projects` (directory-name search through five levels), or in the inspected Desktop/Documents/Downloads folders and their likely project entry files.
- `~/Projects/base/panel-base` is the earlier Base copy. The current implementation is `~/Projects/merchants-square/panel-base`; `merchants-square-OLD` and the old Right2Inv/Mayfaire Lite folders are business/inventory application history, not evidence of a handcrafted-goods storefront.
- Found brand resources: `~/Downloads/MayFaire Fire Brand Asset Library.png` and `~/Downloads/old/MayFaire Brand Setup Guide.md`. The guide refers to website/stream banners; it did not identify a website project folder. The user's layout direction remains theirs; no replacement layout was designed.
- Checked archive directory listings for `~/Projects/base.zip`, `base2.zip` and `~/Downloads/old/Codex.zip`; no Mayfaire Fire/storefront-named project path appeared. This was metadata inspection, not an exhaustive content audit of every archive or nested ZIP.
- Connected Sites returned one owner project, **Base — Panel workspace**, slug `panel-base-studio`, created 2026-11-11. It has version 0 and no live/preview URL. No Mayfaire Fire site was returned; pagination was exhausted. It is distinct from the direct Cloudflare deployment at panel-base.site.
- The existing Shopify storefront is known and remains separate. No Shopify theme, Cloudflare domain, source tree, account or public deployment was changed during discovery.

These results do not establish what might exist on another computer, in an unconnected account, or in uninspected conversation attachments.

## Purchase-path readback

The existing Panel Base product `8424922153029` was read live: **DRAFT, $5.00 USD, no digital attachment**. Digital Products is installed, but the prior automatic file-upload handoff has not produced a saved attachment. A functioning delivery setup must precede enabling sales; no publication was performed in this discovery task. Reuse the existing product, do not create another. Current candidate package follows `releases/latest.json`; earlier packages remain available.

## MCP direction, proposal only

The owner suggested an MCP server included with Panel Base. A useful optional first version would let an AI client read the actual atom catalog, APIs, examples and a selected project, rather than invent parallel components. Source edits/release preparation can be added later through explicit scoped operations. Public publishing remains an explicit owner action, consistent with PUBLISHING.md.

There is an existing pure connector definition/authorized dispatcher foundation (CONNECTORS.md), but no working MCP transport is included. An MCP adapter is separate from the browser kit; a static website does not become an MCP server merely by shipping tool metadata. Customers must never receive the operator's store/Cloudflare credentials. Read-only catalog/document resources are the smallest proposed scope; file writes, project ownership, authentication and deployment authorization need explicit contracts before implementation. No MCP service, endpoint, new permission or dependency was added here.

Recommended sequence: finish and verify the current Shopify file/delivery setup; explicitly publish the product and add the verified purchase link to the Base site; then establish a clearly named Mayfaire Fire project using the owner's own design direction. Treat an AI/MCP companion as an optional product improvement, not a prerequisite to using the starter.
