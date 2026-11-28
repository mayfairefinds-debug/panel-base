# Panel Base — development spine

Purpose: compact current-work routing and handoff, not an alternate architecture, registry, or history. Read root AGENTS.md first; follow its required reads. Use this file to select the next narrow task and its contracts rather than rediscovering the whole project.

## Checkpoint

### Newer handoff — reconcile, do not overwrite local spine

- Owner reports PB-EM-001–006 completed: isolated addon, memory-only runtime, preview/export, self-hostable packaging; 332 tests passed, one skip, 51 addon browser checks passed, plus existing package checks. These are reported results, not independently rerun here. Square pilot pending; not a blocker for capability work.
- Owner reports Codex progressed through UC-08/06/09 and received interaction decisions for UC-15/16/17/18; last visible prompt concerned UC-17 relationship and activation defaults. Codex was interrupted mid-work; actual completion, local HEAD, pending diff and verification remain unknown. Resume the existing session/worktree and inspect its own task receipt before changing anything. Do not assume UC-17 or earlier tickets complete.
- New queued items: UC-19 public item sharing (next small storefront capability) and UC-20 marketing operations (read-only first). See USE-CASE-TCG-PLAN.md follow-on section for reuse audit and acceptance criteria. Reconcile IDs with local registry/queue; no parallel implementations.
- Remote main still 7371d2b as inspected; this documentation branch is not authoritative over the newer local spine. Integrate only missing documentation sections after checkpointing local work; do not replace newer status or reset worktree. No publication or ad spending.


- Recorded 2026-11-27; inspected main commit 7371d2bfe297afd49c142ad0d78f53afe34d3fcf.
- Owner reports Codex is testing the package. Its local branch, changes and results are not visible here. Do not assume completion or overwrite them.
- This branch adds documentation only; no runtime changes, tests executed, deployment, or package release.
- Next integration: reconcile this branch with the completed package work, establish actual HEAD and test baseline, then start UC audit/Phase 1.
- Prior recorded full-suite failures remain unresolved until verified against the new baseline.

## Parallel development and release policy (owner decision 2026-11-28)

One kit, multiple delivery hosts. Continue the full vision while shipping independently verified, saleable products. Do not make completion of the entire vision a commercial release gate.

| Track | Priority / next action | Current evidence |
|---|---|---|
| A — Commercial delivery | Reconcile local package/addon/theme verification; choose smallest stable sellable artifact, document install, known limits and support, obtain owner release approval | Addon completion/test counts owner-reported; actual local HEAD and release readiness unverified |
| B — Universal capabilities | Finish interrupted/current Codex task first; continue UC queue, sharing, staged marketing, atom expansion and Operator Compact experiments | Newer local implementation unknown; appearance prototype isolated on feature/atom-appearance-lab, browser verification pending |
| C — Native host R&D | Read NATIVE-HOST-PLAN.md; start PB-OS-001–003 manual-context Android slice on separate branch/worktree, then consent-based capture/OCR, then desktop adapters | Remote reuse audit documented; no native implementation or verification |

Tracks can progress independently. A does not wait for B or C; B and C do not stop merely because A reaches a release. Merge shared improvements only after compatibility and verification; coordinate shared-file changes, retain previous APIs/appearances and avoid forked runtimes. Track actual HEAD, changed paths, tests, next task and blockers per track in the local spine. No automatic publication, paid spending or third-party live integration. Ask owner for material missing API, permissions and lifecycle decisions per AGENTS.md.

Native host plan: [NATIVE-HOST-PLAN.md](NATIVE-HOST-PLAN.md). PokeMMO is only an example; live overlay/screen recognition approval unconfirmed. Use owned test fixtures first. Commercial packaging must not include privileged native services or private data by default.

## Route by task

| Task | Read only the relevant additional contracts | Implementation / checks |
|---|---|---|
| Package testing (active elsewhere) | DISTRIBUTION.md, VERIFICATION.md, STATUS.md | scripts/package-panel-base.mjs, tests/distribution.test.mjs, npm run verify:package |
| Universal capability work (queued) | USE-CASE-DEVELOPMENT.md, USE-CASE-TCG-PLAN.md, CAPABILITY-AUDIT-HOBBY.md | existing core/atoms/display/charts/components; targeted tests and library examples |
| Universal embed (separate workstream, status unverified) | PLATFORM-SITES.md, KIT-API.md, DISTRIBUTION.md; locate current embed plan/branch | do not create parallel runtime; inspect current branch |
| Shopify displays (after reusable contract) | SHOPIFY-THEME.md, relevant capability contract | themes/panel-base-shopify; npm run check:shopify, npm run verify:shopify |
| Native host (proposed, independent) | NATIVE-HOST-PLAN.md, PERIPHERALS.md, PANELS-FLYOUTS.md, KIT-API.md | existing kit/addon, native host adapters outside kit; fixture and device checks |
| Appearance and atom experiments | ATOMS.md, CREATING-ATOMS.md; ATOM-EXPANSION-PLAN.md on feature/atom-appearance-lab | reconcile prototype, preserve originals; browser checks before promotion |
| Merchant providers (deferred) | CONNECTORS.md, MARKETPLACE-ARCHITECTURE.md | core/connectors.js, server/connectors.mjs; no provider work for display-only tasks |

## Canonical sources (do not duplicate)

- Architecture and layers: ARCHITECTURE.md, LAYERED-KIT.md.
- Project navigation: START-HERE.md.
- System ownership and contracts: SYSTEMS.md.
- Public API: KIT-API.md.
- Capability inventory: dist/checklist.js (194 baseline), dist/extensions.js (additions), corresponding demos.
- Detailed observed history: STATUS.md; verification procedures: VERIFICATION.md.
- Existing feature backlog: PANEL-BASE-UPDATE-QUEUE.md.
- Use-case method: USE-CASE-DEVELOPMENT.md; TCG is a demonstration, not a dependency.

## Resumption protocol

Before work: inspect git status/HEAD and active branch; reconcile this checkpoint with actual state. Read only the selected task's relevant contracts after required AGENTS.md reads. Search canonical exports/registry before creating anything. Do not infer local work from remote history.

After each coherent change, replace the checkpoint below with current facts, not an append-only transcript. Update canonical contracts/registry/history as required by AGENTS.md. Use relative paths and exact test commands. No secrets. Do not claim tests passed without execution.

### Current task receipt

- Task: documentation and pre-audit handoff.
- State: queued for integration; package testing owned by Codex.
- Decisions: use existing atoms first; no industry-specific core; native Shopify commerce remains authoritative; no live installation.
- Changed: docs/USE-CASE-DEVELOPMENT.md, docs/USE-CASE-TCG-PLAN.md, docs/SPINE.md, planned targeted audit.
- Verified: remote repository inspection only.
- Next: reconcile current package baseline, verify UC-01/03/04 compositions, then pick smallest proven gap.
- Blockers: local package results unavailable; merchant requirements and external data rights unverified.
