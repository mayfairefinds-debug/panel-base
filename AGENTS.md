# Working rules

Read README.md and docs/ARCHITECTURE.md first. Read docs/STATUS.md for current facts. Keep original implementation code; do not copy application code or introduce dependencies without a concrete need.

## Required system process

1. Identify affected systems using docs/SYSTEMS.md. Read their contracts before editing.
   For atoms, read docs/ATOMS.md. Prefer native semantic controls; add/update the catalog registry and example states with every atom change.
2. State the trigger, expected result, invariants, and affected layers. Inspect existing callers and tests. Distinguish a bug from a new requirement.
3. If a behavior is unspecified and affects user data, permissions, lifecycle, public APIs, or interaction semantics, ask the user. Do not turn assumptions into requirements. Routine styling choices may use judgment within the requested direction; record material choices.
4. Discover and reuse existing capability contracts first. For new reusable source or registry changes, supply the revision-bound reuse evidence described in docs/USE-CASE-DEVELOPMENT.md for independent architecture review. Do not self-approve a gap or alter enforcement to pass.
   Implement the smallest coherent change in the owning layer. Original code; standard platform APIs; preserve public contracts unless the change explicitly requires otherwise.
5. Verify the contract: run relevant tests, syntax checks, and browser scenarios for changed UI. A syntax check is not interaction verification. Record unavailable checks and blockers honestly.
6. Update contracts, examples, and docs/STATUS.md in the same change. Report what changed, why, verification, and limitations.

## Layer boundaries

- core/: browser-independent rules/data. No DOM, storage, account, or application selectors.
- components/: reusable Web Components. No demo IDs, application state, credentials, or backend assumptions. Clean up listeners/resources on disconnect.
- atoms/: scoped native-control styles and small behavioral elements (field, icon, tab). No workspace positions, network or storage. Register examples and meaningful behavior checks.
- platform/: storage/network adapters. Own I/O and failure handling. Future account adapters belong here or in a separate service layer, not inside visual components.
- app.js: composition, demo feed, routing events, settings and persistence. Components must work without importing it.
- tokens.css: public theme tokens. style.css: workspace presentation only.

## Full-sheet extensions

Read docs/START-HERE.md and docs/LAYERED-KIT.md for the complete 194-entry kit. Dependency order is Foundation (core/platform/tokens), atoms, display, charts, components/workspace, effects, business presets. Root page modules are composition outside the reusable kit. Never import a later layer into an earlier one. `tests/layers.test.mjs` checks imports and cycles.

The canonical full registry is dist/checklist.js with working examples in library-demos.js. dist/atoms/catalog.js remains the focused earlier custom-element bench. Update the applicable registry, browser checks and docs together; regenerate the master document with `node scripts/sync-checklist.mjs`. Implementation coverage and observed verification are separate facts. Optional browser automation uses `node scripts/browser-check.mjs`; see docs/VERIFICATION.md for its development-tool environment.

For additions beyond the original 194 entries, use dist/extensions.js and extension-demos.js; preserve the baseline IDs/counts. Read docs/CREATING-ATOMS.md before making a new atom. For devices or note tools, read docs/PERIPHERALS.md and docs/NOTE-WIDGET.md. UI atoms never request hardware merely on mount. Recognition stays local by default; optional online conversion requires explicit opt-in and never overwrites original captures.

For hover information or form/program input, read docs/INPUT-INFORMATION.md. Interactive information uses a non-modal dialog/popover, not a text-only tooltip role. Editing must change the actual source only through explicit Apply, with validation/history and stale-editor checks. Annotations are separate. Bind explicit targets and adapters; never guess business meaning or automatically expose private/non-settable fields. The host owns durable field/capture persistence and closes surfaces when hiding their scope.

Do not add placeholder authentication, fake access controls, or secrets to browser code. An account layer must enforce authorization on its server and define anonymous/user/workspace data ownership before implementation.

## Check commands

Discover with `node scripts/capabilities.mjs search "requirement" --limit 5`; inspect canonical IDs and references using `inspect` / `refs`. See [discovery contract](docs/ATOM-CAPABILITIES.md#local-developer-interface-phase-5-candidate) and [independent architecture review](docs/ARCHITECTURE.md#development-architecture-enforcement-candidate). These checks do not grant approval.

`npm run check` and `npm test`. Without npm, use `node scripts/check.mjs` and `node --test`. See docs/VERIFICATION.md for browser scenarios.
