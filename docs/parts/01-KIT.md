# Part 01 — Reusable kit

**Purpose:** portable, original, dependency-free building blocks used by multiple programs.

**Code:** `dist/core/` pure state/geometry/data; `dist/platform/` platform adapters; `dist/atoms/` small controls; `dist/display/`, `dist/charts/` render data; `dist/components/` compose reusable widgets; `dist/effects/` optional enhancements; `dist/presets/` data configurations.

**Rules:** earlier layers never import later layers. Pure core never accesses DOM/network/storage. Atoms don't own application geometry or business logic. Components must not import app composition or secrets. Native accessibility and cleanup of event listeners/observers matter.

**Use/change:** [KIT-API](../KIT-API.md), [LAYERED-KIT](../LAYERED-KIT.md), [ATOMS](../ATOMS.md), [CREATING-ATOMS](../CREATING-ATOMS.md), [INPUT-INFORMATION](../INPUT-INFORMATION.md).

**Verify:** `npm run check`, `npm test` (including `tests/layers.test.mjs`); appropriate library/atom/interactive browser checks per [VERIFICATION](../VERIFICATION.md). The original 194-entry registry is `dist/checklist.js`; extensions belong in the separate extension registry, with demos and tests.

**Updates:** record a contract change under [updates](../updates/README.md), linking changed file and test; do not copy the full API into a daily log.
