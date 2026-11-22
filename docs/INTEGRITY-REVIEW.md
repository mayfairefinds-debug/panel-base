# Integrity review — 2026-11-12

## Scope and conclusion

Reviewed dependency direction, startup imports/recovery, panel/workspace lifecycle, browser persistence and notebook concurrency, content/network boundaries, and the requirements for reusable external service connectors. Ran the existing core and complete browser suites. This is a targeted engineering review, not an exhaustive security, accessibility or cross-browser certification.

The existing layer separation remains useful. No framework rewrite or application dependency is justified by this review. Keep source ownership outside visual components and add external integrations through a separate trusted service boundary.

## Confirmed findings and changes

| Finding | Impact | Change / evidence |
|---|---|---|
| Notebook save checked `book.id` after awaiting storage instead of its validated snapshot ID | Mutating a caller-owned object while save waited could select a different revision record and bypass stale-save protection for the snapshot being written | Read by `snapshot.id`. A browser regression mutates the caller ID during save and verifies ConflictError and unchanged stored notebook |
| Main workspace imported the entire `components.js` barrel | Unused notebook/capture/input code loaded on startup and increased the number of modules that could prevent initialization | Import the six used component modules directly. Fresh isolated Chromium runs: 42 → 20 script responses; 201,443 → 83,187 uncompressed script-body bytes (~59% fewer). Same 14 panels, no page errors; observed layout passes remained 5 over a five-second sample. These are local measurements, not universal load-time guarantees |
| Native browser speech availability was probed automatically during Notes mounting | Reproducible Chromium 158/Linux renderer crash on Notes startup, which also prevented the full scenario runner from completing | Isolated the crash in a fresh browser; hiding Speech APIs or stubbing only static `available()` made startup succeed. Mounting now leaves browser speech unchecked and defers its native probe to explicit conversion. Notes loads without stubs, and the full suite completes. This does not establish native speech conversion quality on that engine |

## Connector foundation

`core/connectors.js` supplies data-only operation definitions and tool descriptors. `server/connectors.mjs` supplies one trusted dispatcher with required host authorization, explicit provider/write enablement, validation, defensive copies, revocation checks, cancellation, deadlines and safe provider failures. UI and AI test callers use the same fixture operation executor.

There is no real login flow, provider adapter, credential store, account layer, public endpoint or MCP transport. The library example is a clearly labeled metadata fixture. The dispatcher is not imported into the browser kit or mounted by the preview server. See CONNECTORS.md for contracts, current limits and the prerequisites for the first real service.

## Long-term priorities

1. Implement one real provider end to end after choosing identity, personal versus hosted mode, credential storage and connection ownership. Verify authorization, disconnect/revocation and data retention with that real provider before generalizing the account layer.
2. For write-capable integrations, add provider-specific idempotency and outcome reconciliation before automatic retries or scheduled jobs. A timeout cannot prove that a remote write did not happen. Add bounded concurrency/rate-limit handling when a concrete provider supplies those constraints; the current dispatcher limits call duration, not the lifetime of an uncooperative external process.
3. Keep public connector enrollment disabled until the host explicitly implements it with server-side owner/tenant isolation. Sharing a panel is not sharing a credential. No public visitor data collection was added in advance.
4. Continue measuring large real workspaces before optimizing rendering or storage. Current snapshots use synchronous browser-local storage; the richer notebook already uses atomic IndexedDB. Use an application-owned async repository when real connector data or substantial workspace histories warrant it, rather than embedding storage in atoms.
5. Preserve the full browser regression run and native-engine startup regression. Exercise a second browser and real hardware separately before claiming platform/device coverage. Source/module counts, behavior tests and visual inspection are separate evidence.

## Verification

- JavaScript syntax: 111 files passed. Core contracts, import graph, no-speech-on-mount and connector fixture tests: 56 passed, 0 failed, 1 Windows-only check skipped.
- Five browser contract harnesses: library 205, atoms 16, components 14, Notes 12, information input 13; **260 passed**.
- Complete browser runner passed: keyboard controls/modal/theme, panel resize/minimize/dock, exports/share links/canvas history, 17 presets, Notes original/revision/draft persistence and synthetic captures, explicit online-provider fixture, backup/import, information editing/history/annotations, inventory hover/edit, startup recovery and movable bar/mobile scenarios.
- Windows-only native recognition is skipped on Linux. Synthetic media and provider fixtures do not establish real microphone/camera quality or real online-provider availability.
- Artifacts use ignored `.local/browser/`; tooling was installed outside the project. Runtime dependencies remain unchanged. No real account or credential was used.
