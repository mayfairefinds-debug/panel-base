# Panel-Base native host — independent workstream

Status: proposed, 2026-11-28. Owner wants a universal contextual overlay on phone and desktop while continuing to ship saleable Panel-Base products. No implementation, release, or third-party game approval is implied. Remote audit baseline main 7371d2b; reconcile newer local work before implementation.

## Product invariant

One reusable seven-layer kit, multiple hosts: standalone workspace, portable website addon, Shopify theme/native commerce, and native OS overlay. Native hosts are application composition outside the kit. Do not fork atoms, panels, flyouts, chart engines, connector dispatch or persistence merely for an OS. Each host declares actual capabilities and limitations. User chooses which context feeds which programs.

## Reuse audit

- components/panels.js, workspace.js, core/docking.js, core/layout.js: panel/flyout geometry, mounted content, focus and owner lifecycle. Native host owns physical window bounds, focus and input regions.
- Existing addon package/runtime (owner-reported PB-EM-001–006): inspect actual local implementation; reuse its portable assets and explicit mounting where appropriate. Do not assume its browser sandbox is a native security boundary.
- merchant/item-context.js: scope, selection, held changes and stale result protection; extract only generic responsibilities, retain Merchant-specific selection policy in Merchant.
- platform/peripherals.js and recognition.js, server/recognition.mjs: consent, cancellation, late resource cleanup, recognition provider boundaries. Existing Windows bridge supports ink/audio, not confirmed screen OCR. Add screen acquisition and OCR as distinct adapters; no camera behavior changes.
- Existing DataChannel, descriptors, collection matching, display, layout settings and connector contracts: reuse before introducing a context bus or new storage.
- Operator Compact experimental appearance branch: optional visual treatment; no dependency on its promotion.

## Proposed task queue

| ID | Deliverable / acceptance |
|---|---|
| PB-OS-001 | Host capability and lifecycle contract; fake host tests; narrow typed message bridge, versioned capabilities, explicit permissions, bounds, suspend/dispose; no arbitrary native command execution. |
| PB-OS-002 | Android-first floating edge tab and expandable WebView using packaged local kit assets; standard overlay permission, visible stop/close, rotation/insets, underlying app input outside overlay, keyboard/focus behavior; test on owned fixture app. |
| PB-OS-003 | Generic context channel: manual text/record input first; source/provenance, timestamp, revision, explicit scope, unknown/ambiguous values; stale result cancellation; no implicit persistence. Audit existing channels and selection first. |
| PB-OS-004 | Explicitly authorized screen capture adapter using OS APIs; Android MediaProjection lifecycle and foreground-service requirements; start/stop consent, protected content respected, bounded frames/regions, cancellation and revocation; no background capture by default. |
| PB-OS-005 | Local OCR/provider adapter and deterministic matching; confidence only when supplied, ambiguity visible; no automatic cloud uploads; fixture tests before real capture. |
| PB-OS-006 | User-configured context-to-program bindings using existing displays and connectors; manual lookup, notes, comparison; no automatic actions in underlying application. |
| PB-OS-007 | Windows native floating host + suitable web runtime; same host contract, independently verified. |
| PB-OS-008 | Linux host; X11 and Wayland capability differences explicitly handled; no unsupported global overlay promises. |
| PB-OS-009 | macOS and restricted-platform companion options; iOS is not equivalent to Android overlay; verify each target independently. |

IDs are proposed; reconcile with local task registry. Start PB-OS-001–003 as a minimal manual-context vertical slice; capture and recognition are optional later capabilities, not release requirements. Kotlin/WebView is the initial Android candidate, not a mandatory cross-platform stack; verify local SDK/device availability and packaging before commitment.

## Permission and application boundaries

PokeMMO is an illustrative use case, not a product dependency. Obtain explicit staff clarification before testing automatic screen recognition or contextual overlay against the live game. No game client modifications, process-memory reading, traffic interception, input automation, protected-screen bypass or accessibility-service workaround. Test first against an owned fixture. For other apps respect their rules and OS policies. Capture only explicitly authorized content, local processing by default, no retention or network transfer without separate consent. Native bridge allowlists messages and trusted local origins; remote content gets no privileged bridge. Never include secrets in public packages.

## Independent release tracks

A — Commercial delivery: verify existing standalone/static packages, website addon and Shopify theme independently; select smallest stable product suitable for sale, with documentation, installation, known limitations, pricing/support terms and owner-approved publishing. Preserve current sellable baseline; do not wait for native hosts, all UC tasks, provider APIs or appearance upgrades. No automatic release or spending.

B — Universal capability expansion: continue current UC work, UC-19 sharing, UC-20 staged marketing, atom improvements, and reusable contracts. Each task is independently tested, additive where practical; release only proven features.

C — Native host R&D: begin manual-context prototype on a separate branch/worktree, then optional capture/recognition, then additional OS adapters. Feed proven general improvements back into kit via normal review; do not destabilize Track A or interrupt Codex's current task.

Track status separately in SPINE.md; do not equate feature completion with product release. If a dependency truly blocks one track, record it and advance another. Maintain one canonical kit and avoid concurrent edits to shared contracts without reconciliation.

## Verification

Follow AGENTS.md; read ARCHITECTURE.md, SYSTEMS.md, KIT-API.md, PERIPHERALS.md, PANELS-FLYOUTS.md, DISTRIBUTION.md and actual addon contract. Resolve unspecified public API/permissions/lifecycle choices with owner before implementation. Run existing checks/package verification plus native bridge, permission denial/revocation, window geometry, app suspend/resume, input passthrough and real-device tests where available. Record exact evidence and unsupported environments. No native runtime has been built or tested by this document.
