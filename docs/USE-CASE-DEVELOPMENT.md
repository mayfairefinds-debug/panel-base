# Use-case-driven capability development

Inherits [PANELBASE.md](../PANELBASE.md) and [AGENTS.md](../AGENTS.md). This document owns use-case extraction, reuse evidence and development workflow, not a separate architecture.

Status: locally adopted for the owner-authorized Phase 1 implementation, 2026-11-27. Imported from documentation PR #4 and reconciled with the completed addon baseline. Delivery acceptance and capability development proceed in parallel; Square pilot acceptance is not a capability-development gate. See [SPINE.md](SPINE.md) for current receipts.

## Principle

Research actual workflows to discover missing universal capabilities. A trading-card store, jewelry shop or other industry is a use case, not a dependency or a new application boundary. The user chooses how capabilities are arranged and combined. Do not prescribe industry-specific panels, groups or layouts in the universal kit.

For each use case:
1. Record the user's action, input, intended outcome and authoritative source.
2. Extract the domain-neutral behavior and data contract.
3. Audit the existing canonical 194-entry registry (dist/checklist.js), extensions (dist/extensions.js), working examples, public APIs, callers and tests.
4. Classify as existing composition, extension, or genuinely new capability. Prefer composition; do not create a second implementation merely to rename or specialize it.
5. Assign ownership to the existing seven layers per ARCHITECTURE.md and SYSTEMS.md. Pure calculations belong in core; presentation in atoms/display/charts/components; I/O in platform or trusted connectors; terminology, mappings and examples in presets or application composition.
6. Specify trigger, result, invariants, failure states, accessibility, lifecycle and evidence of verification.
7. Demonstrate at least two unrelated domains using the same implementation, then expose independent selection/configuration via existing library mechanisms.
8. Preserve public contracts, baseline registry IDs/counts, and layer direction. Register genuinely new capabilities in the additive extension registry and update corresponding demos/tests/contracts/status.

## Boundaries

- Displays accept supplied data; no mandatory marketplace, account, network or backend.
- No private credentials or data in public configuration. Source authorization and writes belong to the trusted application/service boundary.
- Display-only calculations and previews must not become actual quotes, purchases, subscriptions, or mutations without explicit host-owned operations and authorization.
- The Shopify theme uses native Liquid, product data and commerce actions; the universal embed uses the portable kit. Keep contracts aligned, not forced code reuse across incompatible runtimes.
- Avoid a parallel feature taxonomy or registry unless an audit demonstrates an unmet contract. A use-case recipe is not automatically a new atom.
- No live deployment or vendor integration. The owner-authorized Phase 1 reuses the existing addon packager for local fixture verification; it does not replace packaging or change paid delivery.

See [initial hobby/TCG capability plan](USE-CASE-TCG-PLAN.md), [KIT-API.md](KIT-API.md), [LAYERED-KIT.md](LAYERED-KIT.md), [CONNECTORS.md](CONNECTORS.md), and [../AGENTS.md](../AGENTS.md).

## Development queue additions

Owner-requested UC-15–18 and the UC-18 housing audit are tracked in [CAPABILITY-QUEUE.md](CAPABILITY-QUEUE.md). Collection builder, generic comparison and supplied relationships remain universal capabilities; a deck/recommendations flyout is a demonstration configuration. UC-09 is implemented under [LIST-MATCHING.md](LIST-MATCHING.md), with confirmed exact identities separated from ambiguity and suggestions.

UC-15 and UC-18 are implemented locally under COLLECTION-BUILDER.md and PANEL-OWNERSHIP.md. UC-16/17 have local implementations following their reuse audit; current observed verification and next narrow task are maintained in SPINE.md. No industry-specific runtime or publisher was introduced.

UC-16 is implemented under RECORD-COMPARISON.md after explicit owner approval of strict typed equality and view behavior. UC-17 is implemented under RELATED-RECORDS.md; source mappings and examples remain configuration, without provider assumptions or image-similarity inference. See SPINE.md for observed verification.

Updated PR #4 follow-on requirements are reconciled in USE-CASE-TCG-PLAN.md: UC-19 public item sharing follows current capability verification; UC-20 marketing operations/reporting is independent and begins read-only. Preserve newer local receipts rather than importing stale remote status. No posting, publication or paid-spend authorization is implied.

UC-17 and prioritized UC-19 are now locally implemented/verified; current receipts and UC-20 read-only-first routing are in SPINE.md. New provider requirements supplement rather than overwrite the newer MARKETING-DISCOVERY.md account-grounded evidence.

## Reuse evidence at architecture review (candidate)

Use the existing discovery API and source audit before introducing reusable layer source files or editing the canonical inventory. The independently run `scripts/review-architecture.mjs TRUSTED_SHA CANDIDATE_SHA [REUSE_EVIDENCE_JSON]` identifies those changes and requires revision-bound evidence for each. A receipt is a review artifact outside the runtime, not a registry or permission. Its JSON contains `trusted`, `candidate`, and `decisions`; each decision has `paths`, `classification` (compose/extend/new), `requirement`, `query`, `rationale`, `consideredIds`, `inspectedPaths`, `testPaths`, and for new capabilities `gap`. IDs and inspected paths must exist in the trusted inventory/tree; test paths must exist in the candidate tree. Every triggered path must be covered once. Ordinary edits of existing layer modules do not automatically trigger this evidence requirement; semantic additions inside existing files still require manual review. A syntactically valid receipt proves only that references and coverage exist, not that an audit was performed or the gap is real. The independent reviewer must inspect the claims. A triggered review remains nonzero even with valid evidence. No CI or branch protection is activated. The reviewer integration test passed 10/10 in the owner-run fixture; independent approval and protection remain pending. See SYSTEM-CONSOLIDATION.md.
