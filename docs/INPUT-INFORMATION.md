# Information and universal field input

Inherits [PANELBASE.md](../PANELBASE.md) and [ATOMS.md](ATOMS.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

For a picture/item that opens one panel containing multiple editable fields, use [Hover panels](HOVER-PANELS.md) and `/inventory.html`. This page documents the optional per-field input enhancement; it is not required for that item-level composition.

Trigger: hover/focus an opted-in atom to inspect its information; double-click an editable value, choose Edit, or press F2 on the field. Expected result: a separate proposed value that changes the underlying source only after Apply. Cancel does not change it. Native forms keep their controls, labels, validation and submission behavior.

Open `/forms.html` for product entry, code notes, a non-form value atom and live input settings. `/notes.html` uses the same binding for its title and typed draft. No application or field selector is hard-coded inside the binding.

## Owners and layers

| Owner | Source | Responsibility |
|---|---|---|
| Pure core | `core/input-information.js` | `InformationRecord`: copied original/current values, immutable applied history, revision checks; `InputInfoSettings` and preference validation |
| Native adapter | `platform/field-input.js` | Explicit field read/write, cloned proposal control, native constraints, input/change dispatch and captured-text assignment |
| Preference I/O | `platform/input-preferences.js` | Optional validated preference storage; never field values or media |
| Atom | `atoms/information-row.js` | General label/value and edit intent through double-click, keyboard or Edit button; no source mutation |
| Composition | `components/input-information.js` | `attachInputInformation`: hover surface, editing lifecycle, conflict checks and existing note-widget capture tools |
| Settings composition | `components/input-settings.js` | Shared settings UI; owner chooses scope/persistence |
| Application | `forms.js`, `notes.js` | Explicit targets/keys, business labels, custom adapters, persistence ownership |

The existing text-only tooltip and read-only summary preview remain available. This feature contains controls, so it uses a native top-layer popover with a non-modal `dialog` role, rather than putting interactive controls inside `role=tooltip`. See the [WAI-ARIA tooltip pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/) and [native Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API).

## Basic use

```js
import { InputInfoSettings } from './dist/core/input-information.js';
import { attachInputInformation } from './dist/components/input-information.js';
import { inputInformationSettings } from './dist/components/input-settings.js';

const settings = new InputInfoSettings();
const binding = attachInputInformation(document.querySelector('#product-name'), {
  key: 'product/name',
  label: 'Product name',
  help: 'Required product name.',
  settings,
});
const settingsUI = inputInformationSettings(settings);
settingsHost.append(settingsUI);
// Before removing the field: await binding.dispose(); settingsUI.dispose();
```

The field must have a stable owner-supplied key. Bind explicitly; this system never scans every input or scrapes arbitrary HTML to invent business meaning. Supported native controls include text/search/email/url/tel, textarea, numeric/date/time/color/range inputs, checkboxes, and single/multiple selects. Password, hidden, file and radio inputs are not automatically bound; private data and group/non-settable semantics require an explicit application design.

An information button is added next to the control, outside enclosing labels/buttons/links. Existing labels and descriptions are preserved. The proposal is a clone of the native control's constraints, with IDs, names, form association, app geometry and inline event handlers removed. Editing a proposal cannot run the original field's inline handler. Only Apply writes to the original and dispatches native input/change events.

## Other atoms and program values

```js
const binding = attachInputInformation(valueAtom, {
  key: 'tool/result', label: 'Result', settings,
  adapter: {
    read: () => source.value,
    write: value => { source.value = value; renderValue(value); },
    validate: value => value.length <= 200 || 'Keep the result under 200 characters',
  },
});
// When the external source changes: binding.refresh();
```

Default custom editing is a text area. Supply `createEditor(value)`, `readEditor(node)`, `useText(editor,text,insertion)`, `editable()` and `validate(value)` when values have different types or semantics. `read()` must return a scalar or string selection array; complex domains need an explicit conversion/renderer. A custom writer owns atomicity and server authorization. Async writers receive `{expected,revision}` and must enforce their own compare-and-set if an external service can change concurrently. Client-side history is not server access control.

## Interaction contract

- Empty values with no help/history/notes do not open on hover. The explicit information button still allows adding a value.
- Hover does not change values or steal focus. The small surface remains usable while moving the pointer into it. It is clamped to the viewport and prefers above the field when space allows.
- Double-click changes from inspection to editing. Enter/Space on the value, Edit, the information button and F2 provide keyboard/touch alternatives. Escape dismisses without immediately reopening from restored focus.
- Apply validates the proposal, finishes pending input capture, checks that the source/revision is unchanged, writes through its adapter and records actual applied value. The proposal/capture controls lock while this runs. Validation errors keep the proposal available. A newer source value is never silently overwritten.
- Read-only/disabled fields may be inspected but not edited. Separate notes may be allowed by the owner. Constraints are checked again immediately before a native write.
- Scrolling/resizing repositions the surface. The caller must dispose it before removing its target. Disposal finishes captures and removes owned UI/listeners/observers; the field remains mounted.

## Voice, handwriting, camera and files

The editor consumes the existing note widget. Expand Other input methods, capture/transcribe, then choose Use captured text in draft (or Append). That changes only the proposal. Review and Apply changes the field. Unconverted ink/images are retained as originals and are never inserted as invented placeholder text. Numeric/date/selection/boolean constraints remain authoritative; recognition does not guess prices, dates or option mappings.

`binding.inputSession` contains `{notebook,assets}`. It retains captured originals, text revisions and drafts for the binding lifetime. Applied history records only the exact capture revision IDs actually used in the proposal. Subsequent manual corrections can retain that provenance. A manual edit with no used capture does not pretend to have a capture source.

Device capture stays explicit and recognition stays local by default. Online conversion still requires one-conversion opt-in. Availability and limits are documented in PERIPHERALS.md; local Windows speech was inaccessible in the test environment. No feature here changes that fact or silently sends data online.

Notes does not nest another copy of itself inside its own draft editor: its title/draft bindings use simple value editing and the surrounding program supplies capture tools. Those bindings suppress automatic focus previews to avoid covering typing controls; hover, the information button and F2 remain available. Shared input-method preferences are read when Notes opens a notebook.

## Separate field notes

`annotations` defaults to false. When enabled, Field notes opens a separate note widget backed by `binding.annotationSession`. Capturing/editing those notes does not change the field or its value history. The stable binding key is the attachment point; the application decides how to persist or associate it with a real product/document/account.

## Settings

`InputInfoSettings` can be shared across fields or supplied separately per scope. Settings include enabled, hover/focus, show delay, double-click activation, history display, multimodal input, separate annotations, input methods and replace/append placement. At least one capture method must remain selected; a native proposal control always provides the field's own input semantics.

Per-field `overrides` may restrict global features/methods. They cannot bypass a disabled shared feature or enable an input method the shared settings disallow. Disabling the feature dismisses editors and stops capture; changing offered methods affects newly opened editors. Showing history is a display option, not deletion of originals/history.

`inputPreferences()` is optional I/O. `/forms.html` persists only input preferences in this browser. Field values, history, captures and annotations in that workbench are **session data**, clearly labeled as examples. Production applications own durable storage; they can use NotebookRepository/backups for capture sessions, alongside their field data and history. Nothing is submitted to a product service by the demo.

## API and events

Binding API: `show({explicit,focus})`, `edit('value'|'annotation')`, `apply()`, `close(restoreFocus)`, `refresh()`, `dispose()`; asynchronous editing/close/disposal may finish pending capture. Read `state`, `record`, `inputSession`, `annotationSession`, `target`, `trigger`, `popup` and `settings`.

`information-apply` bubbles/composes from the source with `{key,value,previous,revision}`. `information-session-change` provides `{key,kind,notebook,assets}` for input/annotation sessions, including their initial snapshot. Assets are a new Map of immutable Blob references. The owner can debounce persistence without importing application state into this component.

The original 194 sheet is unchanged. The model, information row, binding and settings UI are additive registry entries. Pure tests cover history/conflicts/settings and preference failures; `/input-checks.html` tests native semantics, validation, conflict, captures, annotations, accessibility actions and cleanup. Real browser scenarios exercise hover/double-click, F2, Apply, code-as-text, separate notes, settings and mobile.
