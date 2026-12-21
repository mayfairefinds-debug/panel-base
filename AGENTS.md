# Working rules

Start at [docs/SPINE.md](docs/SPINE.md) for every Panel-Base session, including read-only questions and new ideas. Resolve the requested term/work ID there, then read [PANELBASE.md](PANELBASE.md), the inherited universal contract, and only the mapped owning contracts/source/tests. Use STATUS only for relevant evidence. Check the current shared development and candidate refs before work; a stale checkout is not authority for current tracking. Keep original implementation code; do not copy application code or introduce dependencies without a concrete need.

## Required system process

1. Identify affected systems using docs/SYSTEMS.md. Read their contracts before editing.
   For atoms, read docs/ATOMS.md. Prefer native semantic controls; add/update the catalog registry and example states with every atom change.
2. State the trigger, expected result, invariants, and affected layers. Inspect existing callers and tests. Distinguish a bug from a new requirement.
3. If a behavior is unspecified and affects user data, permissions, lifecycle, public APIs, or interaction semantics, ask the user. Do not turn assumptions into requirements. Routine styling choices may use judgment within the requested direction; record material choices.
4. Discover and reuse existing capability contracts first. For new reusable source or registry changes, supply the revision-bound reuse evidence described in docs/USE-CASE-DEVELOPMENT.md for independent architecture review. Do not self-approve a gap or alter enforcement to pass.
   Implement the smallest coherent change in the owning layer. Original code; standard platform APIs; preserve public contracts unless the change explicitly requires otherwise.
5. Verify the contract: run relevant tests, syntax checks, and browser scenarios for changed UI. Collect independent scenario failures together; fix shared causes in the owning implementation and rerun the affected/full regression as appropriate. A syntax check is not interaction verification. Record unavailable checks and blockers honestly.
6. Update the existing spine work row (or register a new stable work ID), owning contracts, examples, and docs/STATUS.md in the same coherent change. Capture ideas even if not approved for implementation; preserve unresolved decisions. Record exact revision, branch, evidence and next gate; never append historical receipts to the spine. Do not create another work index. Report what changed, why, verification, and limitations.

## Read only the relevant contracts

- Implementation structure: [ARCHITECTURE](docs/ARCHITECTURE.md) and [LAYERED-KIT](docs/LAYERED-KIT.md).
- New atom or changed atom API: [CREATING-ATOMS](docs/CREATING-ATOMS.md), [ATOMS](docs/ATOMS.md), applicable registry/demo and tests. Preserve the 194 baseline IDs; additions use dist/extensions.js and extension-demos.js. Regenerate the master sheet with `node scripts/sync-checklist.mjs` when applicable.
- Device or note tools: [PERIPHERALS](docs/PERIPHERALS.md) and [NOTE-WIDGET](docs/NOTE-WIDGET.md).
- Hover/form editing: [INPUT-INFORMATION](docs/INPUT-INFORMATION.md).
- Account/service changes: [ARCHITECTURE](docs/ARCHITECTURE.md), [CONNECTORS](docs/CONNECTORS.md) and owning service contract. No placeholder auth, fake access controls or browser secrets; define anonymous/user/workspace ownership before implementation.

Use SYSTEMS and discovery references for further routing. Do not load all historical receipts, plans, generated tables or unrelated contracts by default. Consult STATUS for the affected system's evidence, not the entire history.

## Check commands

Route owner terminology using `npm run spine:find -- "term"` (or `node scripts/spine-check.mjs --find "term"`); read the returned owning contract/source, not a broad repository scan. Remote agents may read the same SPINE term table and SYSTEMS index directly. Run `npm run spine:check` or `node scripts/spine-check.mjs` to validate the work index.

Discover with `node scripts/capabilities.mjs search "requirement" --limit 5`; inspect canonical IDs and references using `inspect` / `refs`. See [discovery contract](docs/ATOM-CAPABILITIES.md#local-developer-interface-phase-5-candidate) and [independent architecture review](docs/ARCHITECTURE.md#development-architecture-enforcement-candidate). These checks do not grant approval.

`npm run check` and `npm test`. Without npm, use `node scripts/check.mjs`, `node scripts/spine-check.mjs` and `node --test`. See docs/VERIFICATION.md for browser scenarios.
