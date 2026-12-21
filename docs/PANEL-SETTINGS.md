# Panel layout settings

Inherits [PANELBASE.md](../PANELBASE.md) and [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

A signed-in host supplies a user/workspace scope to the shared settings adapter. It restores application defaults, then that scope's saved geometry. Explicit panel changes save placement, floating/flyout dimensions, bar order/alignment, visibility/open/minimized flags and explicit free-layout preference. Reopening the app must retain a moved panel without hardcoding its width or changing its content.

`core/panel-settings.js` validates the versioned, bounded geometry-only snapshot. Stable unique panel IDs are required; duplicate/invalid IDs reject the snapshot, unsafe dimensions/placements are excluded, and unknown panels never create content. Titles, notes, item data, credentials and account sessions are not part of this format.

`PanelWorkspace.snapshot()` and `applyLayout()` own DOM projection/application. Components do not read storage or know accounts. `platform/panel-settings.js` owns storage and binding: injected repositories, explicit scope, apply-before-save suppression, synchronous acknowledged writes on panel-change, disconnect/disposal, and visible failure reporting. A failed read uses defaults; a failed save does not claim persistence or start retries. Scoped keys separate users and workspaces. Other tabs do not silently rearrange the current workspace; later explicit saves replace that scope's previous device layout.

The provided repository uses browser storage on this device. It is a layout preference adapter, not database authentication or business-data storage. It does not synchronize across devices, inherit organization layout policies or store tokens. Existing database inventory/settings authorization remains unchanged. A host can supply a different repository without changing panel/collection components.

Merchant composition binds this adapter after an authorized workspace is selected and disconnects before clearing that scope. Its defaults live in `merchant/workspace-settings.js`; First-run scopes use the compact screen-height arrangement described in ITEM-VIEWER.md; Queue/Shows open in the collection lane. A user's saved placement overrides that default. Tests inject isolated stores, so fixture layouts do not become the user's settings. The Base demo's broader existing settings format and canvas's named layouts remain compatible separate hosts.

Narrow layout is not floating mode: a docked flyout may carry the stack layout attribute for viewport sizing. Resizing it must retain its docked edge. Only a genuinely stacked floating/bar panel floats first when resized; title movement detaches as documented in PANELS-FLYOUTS.md.

Checks: panel-settings.test.mjs, panel-layout-checks.html (including native gestures and settings reconstruction), and Merchant inventory browser checks (new app → compact floating defaults → move/resize left → dispose/rebuild/sign in → restored side/size). These use synthetic accounts and injected stores, not live provider or inventory writes.

Snapshots now include `workspace: {minimizeTo}` in the compatible version-1 envelope. Only the finite public minimization preference is retained; missing/invalid values use `icons-bottom`. The scoped adapter saves both panel-change and workspace-settings-change events, suppressing writes during restoration. Root-level preferences are isolated by the same user/workspace device key as geometry. Base's separate settings format and Canvas named layouts also retain the preference. See PANELS-FLYOUTS.md for icon/flyout/legacy tile behavior.

Group metadata is now included as `groups: [{id,label,members,locked,attachment}]` in the compatible version-1 snapshot. Earlier snapshots default to no groups. Group names/IDs and spatial policy are preferences; panel titles/content, item facts and credentials remain excluded. The scoped adapter suppresses intermediate group-operation saves and records the final workspace-settings change. The Base program's settings and Canvas layouts also retain groups. See PANEL-GROUPS.md.

Merchant also exposes explicit Compact workspace in Tools and Panel settings. It applies application geometry through the existing snapshot contract, preserves mounted content/unrelated panels and refuses to move pinned or spatially locked work panels. Saved arrangements are never reset automatically. See ITEM-VIEWER.md and merchant-layout-checks.html.

Tabbed groups add optional presentation/active fields to existing group metadata. Earlier snapshots retain separate panels. Active member and shared member geometry save through the existing layout adapters; no panel content is stored. See PANEL-GROUPS.md.

UC-18 ownership bindings are host-owned in-memory composition, excluded from the existing persisted layout schema. Apply geometry first, then reapply explicit host ownership configuration; it stores no source records. Competing spatial/tabbed groups reject before `applyLayout` mutates the workspace. [Lifecycle/API](PANEL-OWNERSHIP.md).

Passive responsive fitting and stack transitions do not replace requested saved geometry; transient fit tokens are not persisted. See PANELS-FLYOUTS.md.

Base program configuration layouts (2026-12-20) do not autosave. Each configuration runs a default derived from shipped panel attributes and its tool membership; the top bar reports Default, Changed or Saved, and only **Save layout** writes geometry (`savedLayouts` in the Base settings record). Unsaved changes last for the session. See [CONFIGURATION-DEVELOPMENT.md](CONFIGURATION-DEVELOPMENT.md#default-changed-and-saved-layouts--2026-12-20). The scoped Merchant adapter above is unchanged.
