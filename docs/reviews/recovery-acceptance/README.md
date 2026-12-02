# Consolidated recovery acceptance candidate

Current corrected runtime and owner decision: [owner-admission packet](owner-admission/README.md), runtime `11f7338047c2918eb4d48cb289c2c3ac8b8724bb`. The remainder below preserves the earlier checkpoint receipt; it does not supersede the corrected packet.

Single entry: `integration/recovery-acceptance` → [development spine](../../SPINE.md). Based on checkpoint **da8a5392cb6fbc43d1903dd638c676bc62871241**. Tested integration candidate **3775b20bd6b9b2927023e6cb77db84026140077b**. Subsequent receipt commit changes documentation/evidence only. Runtime **53f63065c5463838a56328ff43f8dc0e47e80445** is retained without feature changes. This packet requests independent review; it does not grant architecture admission or promote the accepted branch.

Trigger: assess the connected recovered authoring candidate for integration. Expected result: one revision-bound candidate with current routing, combined workflow verification and explicit review decisions still required. Invariants: immutable originals/stable pins, scoped sources, existing persistence/panels/Library, unchanged enforcement, preserved branches/private work, no game mechanic adoption or deployment. Affected layers in this consolidation: documentation and browser regression fixtures only.

## Revision reconciliation

[Ancestry inventory](ancestry.json) binds inspected heads. Accepted consolidated, CTX, local WD (including its extra local commit), DE/FC, combined world-tools checkpoint, recovery548 and artwork da8 are ancestors. No implementation from those tracks is missing. The recovery merge already reconciled 91a41df documentation content, despite that commit not being an ancestor. Central **488500a72b838ebf1c56702f57e8f209d54b7132** adds AIC routing: carried additively here using the newer independent AIC contract. Older central documents do not replace newer recovery contracts/runtime.

Intentionally excluded independent work: three `feature/development-efficiency` commits through **7ac7d99aea7b2cc8f5f45073d5f52804c92456c6**, and four `ai-chat-builder` commits through **f013a486eadff7385a463878f37b588aec957ff3**. AIC source **b666f728c65e0281d05ba6df3f88d5766687174a** has separate Android/phone gates. Their routes remain in SPINE; neither runtime belongs in this bounded recovery acceptance. Commercial/release uncommitted work remains in the original workspace, listed in the inventory; it was not silently incorporated.

## Review packet and required disposition

- [Ownership/duplication/context/persistence audit](audit.md): author assessment, not independent approval.
- [Exact candidate reuse evidence](reuse-evidence.json) carries all inherited decisions and the new asset gaps. [Original artwork evidence](../assets-sprites-animation/README.md) and [recovery evidence](../recovered-capability-reuse/verification.json) remain intact.
- [Exact module/path request](module-admission.json): same runtime bytes here. Seventeen current game entry hashes plus twenty changed public sources, imports, catalog additions and panel mounts. Existing [path-only proposal](../world-tools-reconciliation/proposed-admission.patch) remains **unapplied**. Do not copy it onto a changed revision without independent inspection.
- [Trusted structural result](trusted-review.json): produced by the unchanged trusted checkout **4b249b6cb38f3d08bfaa90ef8e3810ab6c70dadb** against the exact candidate. Agent-run structural evidence is not independent semantic approval. Seven protected lineage paths require review; seventeen entry violations remain.
- [Fresh provenance](provenance.json) rechecks the manifest, all selected references and all five original archives. No license grant inferred; no recovered application/art bytes included.
- [Verification](verification.json) binds final regression logs/hashes and exact implementation equality.

[Structured pending decisions](independent-review-request.json). Independent reviewer must decide: (1) existing seventeen game entry ownership/admission with current hashes, including inherited mount/source integration; (2) shared blob primitive extraction, metadata-envelope coexistence and legacy facade contract; (3) new asset, sprite and draft contracts and two composition catalog IDs; (4) geometry/export/platform extensions; (5) host repository ownership, lifecycle/scoped-source fencing and project/asset transfer behavior. Prior independent semantic inspection of **93b79809592a3bcc7f19261643aa0a32b436aec5** is historical evidence, not approval of changed recovery files. No new independent semantic sign-off has been supplied. All independent decisions remain pending; no baseline, root rule or checker is modified.

## Scope and next action

RR-01 provenance/discovery, RR-02 bounded geometry, RR-03 bounded map recovery/editing, RR-04 seed/art references and byte backup, RR-07 sprite/tile editing, RR-08 frame/part animation and RR-09 session History are connected candidates. Durable command replay is not implemented. Saved versions persist; draft/history is session-only. RR-05/06/10 reference-only; RR-11 deferred. Advanced terrain stacks, structure geometry, notebook integration, crafting/constraints and CFG membership are separate unfinished WD work, not acceptance claims.

Subsequent development starts at this branch's SPINE. First obtain independent exact-candidate review and owner-controlled admission; continue only already scoped independent fixes. Accepted branch promotion requires those gates. No deployment.

Reproduce structural inspection from the unchanged trusted checkout: `node scripts/review-architecture.mjs 4b249b6cb38f3d08bfaa90ef8e3810ab6c70dadb 3775b20bd6b9b2927023e6cb77db84026140077b /tmp/panel-base-recovery-acceptance/docs/reviews/recovery-acceptance/reuse-evidence.json`. Expected exit is 1 while review/admission remains pending. The final receipt commit carries no runtime or browser-fixture changes beyond that candidate.
