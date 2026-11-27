# Use-case-driven capability development

Status: proposed development policy, 2026-11-27. Documentation only; implementation is deferred until current package testing is complete.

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
- No live deployment, vendor integration, or package changes under this documentation proposal.

See [initial hobby/TCG capability plan](USE-CASE-TCG-PLAN.md), [KIT-API.md](KIT-API.md), [LAYERED-KIT.md](LAYERED-KIT.md), [CONNECTORS.md](CONNECTORS.md), and [../AGENTS.md](../AGENTS.md).
