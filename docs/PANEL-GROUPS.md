# General panel groups and program functions

Inherits [PANELBASE.md](../PANELBASE.md) and [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

Trigger: a user selects arbitrary panels in Panel settings → Panel groups and saves a named group. A logical group retains independent panel positions, contents and identities. The user can also attach members horizontally/vertically, lock relative positions, detach positions while keeping membership, or minimize/restore/close the group. This behavior is tool-neutral.

## Ownership and API

`core/panel-groups.js` validates copied group metadata and computes bounded movement/attachment. A group has `{id,label,members,locked,attachment}`; attachment is `none|row|column`. Metadata contains panel IDs and a group name, never panel content, business values, credentials or actions. `PanelWorkspace.groups` returns a copy; `setGroups()` verifies that members belong to its owner. Geometry snapshots include groups and accept earlier snapshots with no groups.

`attachGroup(id, 'row'|'column')` floats/restores members and packs touching panels, wrapping within available owner bounds. Their contents and dimensions are retained. An attachment that cannot fit rolls geometry back and reports an error; pinned members cannot be attached. `lockGroup(id,true)` preserves relative positions without packing and requires unpinned floating members; explicit locking opts out of narrow automatic stacking. `lockGroup(id,false)` removes the spatial constraint while retaining membership. Locked native title drag/keyboard movement moves linked members together and clamps the whole arrangement. Pinned members block indirect movement. Resizing an attached member repacks the arrangement. Docking a member to an edge releases that group’s spatial constraint and keeps its logical membership.

`groupAction(id,'minimize'|'restore'|'close')` delegates to the same panels, keeping their mounted nodes and ordinary focus/inert behavior. `moveGroup(id,dx,dy)` supports explicit bounded program movement. Group operations expose `groupOperationActive` so host snapshot/history adapters can batch changes. Canvas snapshots retain group metadata; scoped layout settings save it with existing geometry and user/workspace isolation. No group implies common business data or guesses an action from member titles.

`components/panel-groups.js` supplies native controls for group selection, naming, membership and the spatial/group actions. The same controls ship in `workspaceSettings()` for both programs. Reusable components own no storage or application IDs. Observers/listeners dispose with the controls.

## User functions area

The user requested a placeholder, with the actual builder deferred. `components/user-functions.js` exports `userFunctionArea()`: an initially empty program-function slot. `setActions([{id,label,disabled,run}])` mounts explicit host-supplied native buttons; merely mounting/updating the slot never runs them. It suppresses duplicate activation while a callback is pending. `clear()` invalidates late feedback and releases the prior scope; `dispose()` releases the area. There is no function authoring UI, stored source, expression evaluator or automatic capability inference.

Panel Base’s User functions panel is empty. Merchant’s Square supplies Send current input to AI through its own intake controller, capturing the input draft/workspace before running and using the existing server validation and same-item send sequence. Opening or grouping the panel does not send anything. Scope changes/sign-out clear the action area and the original intake controller handles cancellation. Source fields, capture destinations, permission checks and paid-provider actions remain in the consuming program.

Examples: `panel-groups` and `user-functions` additive registry entries use unrelated editor/display panels and the real empty function area. All 194 baseline IDs remain unchanged. Pure tests cover membership, movement bounds and attachment; `/panel-tools-checks.html` covers native pointer/keyboard movement, pinning, detach/resize, group snapshot/restore, native group controls, the empty placeholder, explicit host callbacks and late-scope feedback. Merchant workflow fixtures verify the program-supplied AI action with synthetic upload failure/retry.

Merchant's previously deferred shared item context and tool split are now implemented separately in ITEM-VIEWER.md: Cameras, Input inventory, Queue and Item viewer remain ordinary independently configurable panels. Group membership still does not infer selected business data or execute functions.

## Tabbed groups and compact section tabs (2026-11-17)

Panel settings → Panel groups retains the existing grouping controls. Select panels, enter a group name, choose **Group presentation → Tabbed together**, then **Save group**. **Separate panels** returns them to ordinary panels at the shared frame's last geometry. Logical groups remain the default for older layouts. Horizontal/vertical attachment and position locking apply to separate panels; overlapping tabbed/spatially locked ownership is rejected before changing the workspace. Unpin members before first enabling tabs.

Tabbed panels remain the same direct children of their workspace; editors, drafts, listeners and content are never cloned or moved. One selected panel displays the group frame. Native tabs support click, Left/Right, Home/End and roving keyboard focus. Moving, resizing, docking, closing or minimizing the selected frame applies to the group; one restore icon/edge tab is displayed. A host opening a member selects that member. Ungrouping/disposal removes controller-owned tab bars and suppression. Each panel retains its own title/accessibility identity. Tab selection is presentation, never a data commit, context selection, authorization change or provider action.

The compatible group snapshot adds optional `presentation:'tabs'` and `active:panelId`. `tabGroup(id,true|false)` changes presentation; `selectGroupTab(id,panelId,focus=false)` selects an explicit member. Shared geometry is stored in the existing member geometry fields; switching to separate panels keeps that last shared geometry. Existing host persistence adapters save metadata through workspace-settings-change.

For sections inside a single panel, keep the existing `tabs()` atom and mount its bar in the title row:

```js
import {tabs} from './atoms/layout.js';
import {panelHeaderTabs} from './components/panel-header-tabs.js';
const views = tabs([
  {id:'overview', label:'Overview', content:overview},
  {id:'details', label:'Details', content:details},
]);
panel.append(views);
const header = panelHeaderTabs(panel, views);
// On teardown: header.dispose(); restores the original tab bar.
```

The panel provides named `header-tabs` and `group-tabs` slots. A single bar shares the title/control row with a named move grip. With both kinds of tabs, section tabs occupy a second compact row. Tab bars wrap into additional rows so every label is visible without horizontal scrolling; long labels wrap within their button, and panel actions remain reachable. Standard tab content remains in the body. The helper moves only the explicit tab bar and restores it on disposal; it does not guess which content should be editable. The generic context viewer pattern includes Merchant's existing inventory item viewer; grouping never supplies business context automatically.

Example: `/library.html` → General panel groups. Browser contracts: `/panel-tools-checks.html` includes shared geometry, keyboard focus, retained drafts, close/minimize/restore/dock, snapshot reconstruction, native settings and compact section tabs. Existing 194 baseline entries are unchanged.

Pinning any member of a tabbed frame disables user dragging/resizing for the whole frame. The browser runner also sends actual native pointer clicks and arrow keys to group tabs before the existing native group drag scenario.

Panel ownership is separate from peer grouping: an owner can use logical/spatial/tabbed groups, and an inactive owner tab suspends descendants. An owned child may remain in logical groups but cannot share a competing spatial lock/attachment or tabbed frame. Conflicts reject before changing bindings/geometry. [Owned flyout contract](PANEL-OWNERSHIP.md).
