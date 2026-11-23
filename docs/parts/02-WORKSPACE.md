# Part 02 — Panels and workspace

**Purpose:** floating, edge-docked, bar-positioned, grouped and resizable panels/flyouts that preserve their content and support keyboard/touch behavior.

**Code:** `dist/components/panels.js`, `dist/components/workspace.js`, `dist/components/panel-styles.js`; shared `dist/core/layout.js` and `dist/core/docking.js`; owning application composes and persists layouts.

**Rules:** flyout and floating states use **one** mounted content tree. Closing hides content; it must not silently delete data. Closed content is inert; keyboard focus returns appropriately. Position/order persistence is host-owned and must not overwrite a draft. Responsive/reduced-motion behavior needs real interaction checks.

**Detailed contracts:** [PANELS-FLYOUTS](../PANELS-FLYOUTS.md), [PANEL-SETTINGS](../PANEL-SETTINGS.md), [PANEL-GROUPS](../PANEL-GROUPS.md), [INFORMATION](../INFORMATION.md).

**Verify:** layout/panel/group Node tests plus real browser checks at narrow and desktop widths, drag, keyboard focus, Escape, docking, rapid toggle and reduced motion. [VERIFICATION](../VERIFICATION.md).
