# Atom system: contract and implementation process

Inherits [PANELBASE.md](../PANELBASE.md) and [LAYERED-KIT.md](LAYERED-KIT.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

Follow [AGENTS.md](../AGENTS.md) and [CREATING-ATOMS.md](CREATING-ATOMS.md). Do not add wrappers just to rename native HTML.

## Audit decisions

Repeated native buttons, icon controls, inputs, select/checkbox controls, status tags, surface shapes and tab chrome were embedded in workspace/panel styles. These need shared styling and contracts. Metrics, tooltip and decorative display already exist; panels/content hosts are compositions, not atoms.

Native controls stay native. `atoms.css` scopes rules with `data-atom`; importing it never globally restyles an unrelated page. Native inputs remain in light DOM for normal form submission, labels, validity and keyboard semantics. Custom elements are reserved for behavior/encapsulation: icon, field association and edge-tab presentation. Every visual reads inherited tokens, including inside shadow roots.

## Current atom inventory

`collectionSearch` is an additive native-form atom with explicit host fields/rows, suggestions, validated Enter tags, removal buttons and Backspace/Escape behavior. Pure matching stays in core; compact table/cards, view toggling, continuous scrolling, optional paging and host-supplied hover/focus previews belong to `itemCollection`, a component. Both have working extension-registry examples and browser scenarios. Read [COLLECTIONS.md](COLLECTIONS.md).

The editable `informationRow` atom is another additive extension. It emits edit intent; the `attachInputInformation` composition owns actual value editing, native validation, history, optional capture and separate field notes. See INPUT-INFORMATION.md and `/forms.html`. The read-only tooltip APIs keep their existing contract.

New additive input atoms are registered in `dist/extensions.js`: `base-ink-pad`, `devicePicker`, `captureStatus`. The original 194-entry sheet stays stable. See CREATING-ATOMS.md for the required atom workflow, PERIPHERALS.md for their contracts, and `/peripherals.html` for working examples. The note widget is a program composition, not a new atom.

The complete supplied sheet is now implemented through the seven-layer kit. The canonical 194-entry registry is `dist/checklist.js`, with executable examples in `library-demos.js` at `/library.html`. Read [LAYERED-KIT.md](LAYERED-KIT.md) and [KIT-API.md](KIT-API.md) for the new modules and contracts. The inventory below documents the earlier custom-element/native-style API, which remains supported.

| Atom | Public form | Contract |
|---|---|---|
| Text | `[data-atom=text][data-variant=label|title|muted]` | Shared typography; keep native heading/label semantics appropriate to context. |
| Button | `button[data-atom=button]` | Native button; `data-variant=primary|quiet|danger`; native disabled; set type explicitly in forms. |
| Icon button | `button[data-atom=icon-button]` | Native button with required accessible name; original `base-icon` artwork. |
| Input / textarea / select | native control `[data-atom=input|textarea|select]` | Native value, disabled, required and validity; no mirrored state. |
| Toggle | `input[type=checkbox][data-atom=toggle]` | Native checkbox semantics/checked; visual switch only. |
| Field | `base-field[label][hint][error]` | Associates its single slotted native control with visible label/help/error; sets aria-invalid when error exists. Does not invent business validation. |
| Icon | `base-icon[name]` | Original SVG paths from a finite map; unknown name produces no artwork; decorative unless parent supplies meaning. |
| Edge tab | `base-tab[label][edge][expanded]` | Inner native button, expanded/disabled state, directional icon, clipped corner; parent owns open state and positioning. `.focus(options)` delegates to button. |
| Adaptive summary | `base-summary` | Explicit information model; size-dependent signal/primary/compact/preview. No business inference. Read INFORMATION.md. |
| Information preview | `base-preview` (composition) | Small slotted native-popover surface; anchor/clamp/dismissal. Separate from text tooltip; hosts the same summary snapshot. |
| Badge | `span[data-atom=badge][data-tone]` | Static short label; no automatic announcements. |
| Status | `span[data-atom=status][data-tone]` | Dot + readable text; caller sets role/live announcements only when useful. |
| Surface | `[data-atom=surface]` | Theme-aware clipped border/background; no layout, data or account behavior. |
| Divider | `hr[data-atom=divider]` | Native separator. |
| Progress | `progress[data-atom=progress]` | Native value/max; omit value for indeterminate; caller supplies accessible name. |
| Spinner | `span[data-atom=spinner]` | Decorative loader; caller supplies status text/role; reduced-motion supported. |
| Scroll region | `[data-atom=scroll]` | Internal overflow without visible bars; caller supplies a name and tabindex when keyboard scrolling is needed. |
| Key hint | `kbd[data-atom=key]` | Static shortcut hint, not a keyboard handler. |
| Metric / tooltip | existing components | Their documented attributes/events remain the contract. |

The existing `stepper()` factory applies the native input/button skin markers when constructing its controls; `divider()` applies its divider marker. Values, native events, validation and step behavior are unchanged. Draw consumes those atoms and passes the existing skin markers to its other atom helpers at construction.

## Theme and update policy

Theme presets live in tokens.css. Atomic sizing uses `--control-height`, `--control-gap`, `--control-pad`, `--icon-size`, `--atom-cut`, `--focus-width`; colors use shared semantic tokens including danger/warning. Per-subtree overrides work. Runtime attributes and native properties are the update API; no copied second state store.

`dist/atoms/catalog.js` supplies the focused earlier `/atoms.html` bench. New full-sheet entries belong in `dist/checklist.js`, with a working `library-demos.js` branch and browser contract. Search text is never evaluated as HTML. Page fixtures stay outside reusable modules.

## Flyout audit

Four edge directions are a finite geometry rule, not four separate tools. Core docking metadata supplies axis/sign/arrow. Panel geometry reads size/span/inset/gutter/motion tokens. `PanelWorkspace` owns measured tab packing, resize/update observation and Escape ordering. Individual panels contain no demo IDs. Owners must dispose the controller when removing a workspace.

## Candidate atoms to add when their behavior is defined

The former candidates (messages, overlays, toast, skeleton, avatar, dialogs, steppers, date controls, tree and sortable/filterable table) now have native implementations and examples in the full library. Future additions follow the same contract/example/check process. Account permissions and authorization remain service-layer behavior.

## Required checks

Native disabled controls cannot activate; fields keep native form submission/labels/validity; field changes update associations; arbitrary text renders as text; tab expanded state and focus reflect properties; icon names cannot inject markup; runtime theme changes reach shadow content; workspace tab layout responds to additions, label changes and container resize; disposal detaches observers/listeners. Verify keyboard focus and reduced motion as well as screenshots.

Shared responsive layout styles now ship through `atoms/atoms.css` (`responsive.css`), so both Base and library consumers receive them. `stack` declares `data-direction`; row stacks wrap within their container. Fields constrain native controls, grids retain their auto-fit behavior and split panes stack inside compact panel containers. These styles do not fetch data or change field values. See PANELS-FLYOUTS.md for measured host context and COLLECTIONS.md for adaptive collections. The additive `panel-responsive` example demonstrates resize/dock/form/collection continuity; the 194 baseline entries remain unchanged.

Narrow text collections now keep row actions pinned and use a shared interactive action surface plus explicit column-scroll controls when space is insufficient. Existing row/action nodes are retained, with no inferred business behavior. Geometry persistence lives in the platform settings adapter and PanelWorkspace snapshot API, outside atoms; see PANEL-SETTINGS.md. Queue's right-side default is application configuration, not a component selector or sizing exception.

Collection sort selects, footer counts and scroll-page observers are opt-in reusable component behavior, implemented with existing native controls. Hosts own confidence projection, section classification and explicit AI feedback. The collection extension example now demonstrates its native sort selector/default order and footer; queue fixtures additionally verify bounded scroll loading and scope-safe failures. No new atom or baseline registry ID was added.

General panel grouping and the program-function slot compose existing native buttons/selects/inputs and panels. They are reusable workspace components, not camera/inventory atoms. Their two additive registry examples use arbitrary editor/display panels and an empty function placeholder. Core owns group metadata/geometry; platform/hosts own scoped layout persistence and actual program actions. See PANEL-GROUPS.md and PROGRAMS.md.
