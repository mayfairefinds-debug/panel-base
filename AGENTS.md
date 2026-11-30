# Working rules

For every development session begin at [the canonical current spine](https://github.com/mayfairefinds-debug/panel-base/blob/integration/spine-single-entry/docs/SPINE.md). Use the branch it identifies, not this accepted checkpoint's historical work state. Then read the target branch's rules and universal contract. Preserve the accepted runtime until independent acceptance; do not overwrite active branches.

## Required system process

1. Identify affected systems using docs/SYSTEMS.md. Read their contracts before editing.
   For atoms, read docs/ATOMS.md. Prefer native semantic controls; add/update the catalog registry and example states with every atom change.
2. State the trigger, expected result, invariants, and affected layers. Inspect existing callers and tests. Distinguish a bug from a new requirement.
3. If a behavior is unspecified and affects user data, permissions, lifecycle, public APIs, or interaction semantics, ask the user. Do not turn assumptions into requirements. Routine styling choices may use judgment within the requested direction; record material choices.
4. Discover and reuse existing capability contracts first. For new reusable source or registry changes, supply the revision-bound reuse evidence described in docs/USE-CASE-DEVELOPMENT.md for independent architecture review. Do not self-approve a gap or alter enforcement to pass.
   Implement the smallest coherent change in the owning layer. Original code; standard platform APIs; preserve public contracts unless the change explicitly requires otherwise.
5. Verify the contract: run relevant tests, syntax checks, and browser scenarios for changed UI. Collect independent scenario failures together; fix shared causes in the owning implementation and rerun the affected/full regression as appropriate. A syntax check is not interaction verification. Record unavailable checks and blockers honestly.
6. Update contracts, examples, and docs/STATUS.md in the same change. Report what changed, why, verification, and limitations.

## Read only the relevant contracts

- Implementation structure: [ARCHITECTURE](docs/ARCHITECTURE.md) and [LAYERED-KIT](docs/LAYERED-KIT.md).
- New atom or changed atom API: [CREATING-ATOMS](docs/CREATING-ATOMS.md), [ATOMS](docs/ATOMS.md), applicable registry/demo and tests. Preserve the 194 baseline IDs; additions use dist/extensions.js and extension-demos.js. Regenerate the master sheet with `node scripts/sync-checklist.mjs` when applicable.
- Device or note tools: [PERIPHERALS](docs/PERIPHERALS.md) and [NOTE-WIDGET](docs/NOTE-WIDGET.md).
- Hover/form editing: [INPUT-INFORMATION](docs/INPUT-INFORMATION.md).
- Account/service changes: [ARCHITECTURE](docs/ARCHITECTURE.md), [CONNECTORS](docs/CONNECTORS.md) and owning service contract. No placeholder auth, fake access controls or browser secrets; define anonymous/user/workspace ownership before implementation.

Use SYSTEMS and discovery references for further routing. Do not load all historical receipts, plans, generated tables or unrelated contracts by default. Consult STATUS for the affected system's evidence, not the entire history.

## Check commands

Discover with `node scripts/capabilities.mjs search "requirement" --limit 5`; inspect canonical IDs and references using `inspect` / `refs`. See [discovery contract](docs/ATOM-CAPABILITIES.md#local-developer-interface-phase-5-candidate) and [independent architecture review](docs/ARCHITECTURE.md#development-architecture-enforcement-candidate). These checks do not grant approval.

`npm run check` and `npm test`. Without npm, use `node scripts/check.mjs` and `node --test`. See docs/VERIFICATION.md for browser scenarios.
