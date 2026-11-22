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
