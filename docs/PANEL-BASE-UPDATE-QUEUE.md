# Reusable feature queue from MayFaire Fire

Reviewed 2026-11-17 against `/home/finds/Projects/mff-site/PANEL-BASE-UPDATE-NOTES.md`.

Confirmed website assemblies should feed deliberate Panel Base updates with a practical setup guide and working example. Preserve the existing atoms/connectors. Customer content and branding choices must remain separate from engine updates. Working locally is separate from publication and live commerce acceptance.

- Collection/inventory: configure source, visible fields and placement using the existing collection/search/sort/preview composition.
- Context viewer: general selected-context panel, including Merchant's existing inventory item viewer and MayFaire's selected piece. Reuse explicit selection/context bindings; do not create a second item-specific viewer engine.
- Story/materials: existing section tabs and content atoms in an ordinary panel.
- Collection image carousel: already-loaded collection images, dimensions/placement and explicit context opening; no duplicate catalog source.
- Cart: existing unique-piece cart and Shopify handoff, with its quantity-one and stock-check limits documented.
- Arrangement: reusable panel placement recipes rather than application-specific geometry inside atoms.
- Branding: general configuration/tool for names, logos/banner assets, colors, fonts and related-brand links. Reuse the existing Merchant branding model where appropriate without importing Merchant application code into the kit. Still queued.

Current increment adds the requested shared tabbed group presentation and compact section-header helper. Other queued assemblies are not promoted by this increment. The MayFaire site copy, its custom header/branding, its release ZIP and live sites remain unchanged. Each promotion needs its own working example, configuration instructions, observed checks and explicit publication.

Shared tabs verification: panel tools 17/17 at desktop and phone, both registered examples mounted, and native tab clicks/keyboard selection passed. Setup is in PANEL-GROUPS.md. This makes the shared feature available for a later explicit MayFaire site promotion; it does not update that separate copy automatically.

## Universal capability queue — 2026-11-27

[CAPABILITY-QUEUE.md](CAPABILITY-QUEUE.md) adds owner-requested **UC-15 collection builder**, **UC-16 mapped record comparison**, **UC-17 supplied related records**, and **UC-18 generalized panel-owned flyouts**. It records the source audit of docking/grouping/geometry/ownership before UC-18 implementation. UC-18 extends existing housing, supports nested owners and all four edges, preserves mounted content and bounds children to available workspace space. Queue entries are not implementation claims or registry placeholders.

UC-18 has now completed the source audit, owner decisions and existing-housing implementation. Approved contract: PANEL-OWNERSHIP.md; observed verification: SPINE.md. UC-15 is now implemented under COLLECTION-BUILDER.md; UC-16 is implemented under RECORD-COMPARISON.md; UC-17 is implemented under RELATED-RECORDS.md after CAPABILITY-AUDIT-COLLECTION-TOOLS.md. Builder and housing are distinct shared capabilities with their own observed receipts.

Updated PR #4 UC-19 public item sharing is implemented/verified locally under PUBLIC-SHARING.md. UC-20 remains a separate read-only-first access/reuse audit, preserving newer MARKETING-DISCOVERY.md findings and current connectors. See SPINE.md for current receipts; no publication or ad-spend authorization.
