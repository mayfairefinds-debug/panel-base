# How to create an atom properly

Start with AGENTS.md, SYSTEMS.md and the owning contract. An atom is a small general UI responsibility, not an application, hardware driver, account service or storage layer. Original implementation code; prefer standard platform semantics.

## Decide the owner before writing code

| Responsibility | Owner | Current example |
|---|---|---|
| Normalize points, validate a model | Pure core | `core/ink.js` |
| Ask for devices; stop streams; convert through a provider | Platform adapter | `platform/peripherals.js`, `recognition.js` |
| Display device choices or capture status | Atom | `atoms/peripherals.js` |
| Collect pointer strokes | Behavioral atom | `atoms/ink.js` |
| Combine capture, history, revision editing and output | Program/widget composition | `components/note-widget.js` |
| Mount a tool, bind persistence, choose notebook ownership | Application composition | `notes.js` |
| Window shape, docking, movement | Existing panel/workspace | `components/panels.js`, `workspace.js` |

Reuse a native input, button, select, audio or video element when it already provides the behavior. Do not make a custom class simply to rename native HTML. Use a custom element when independent behavior/state and reconnect cleanup justify one, as with the ink pad. A note editor belongs in a program that consumes atoms, not in a giant new "note atom."

## Required implementation process

1. **Inspect first.** Search the kit, callers, registry and tests. Identify an actual missing responsibility instead of duplicating a similar atom.
2. **Write the contract.** State the trigger, expected result, states, units, ownership, events, invalid inputs, cancellation and disposal. List invariants. Ask about materially missing data/permission/lifecycle behavior; do not guess it.
3. **Choose semantics.** Keep native forms/labels/validity. Supply names for icon-only controls. Decide focus and keyboard behavior before styling. Do not claim ARIA roles unless implementing the complete interaction pattern.
4. **Define the API.** Prefer properties for structured data and callbacks/events for intent. Attributes suit short declarative values. Copy incoming mutable data; do not mutate the caller's object. Describe event payloads and whether they bubble/cross a shadow boundary.
5. **Respect the layer direction.** Atom imports may consume core/platform and other earlier/same-layer atoms without cycles. Atoms must not import widgets, pages, business presets, repositories or application IDs. Hardware permission requests belong to an explicitly called platform adapter.
6. **Theme the visual contract.** Inherit semantic color/type/space/radius/motion tokens. Add a component token only for a real independent setting. No page geometry in atom CSS. Scope styles; do not restyle unrelated native elements. Respect reduced motion.
7. **Own resources.** Subscribe on connection/start, unsubscribe on disconnect/stop. Dispose observers, pointer captures, animation frames, timers and listeners. Stop late asynchronous resources after cancellation. A native media preview does not own its stream; its adapter does.
8. **Register a working example.** Preserve the original 194 sheet IDs/counts. New additive work goes in `dist/extensions.js`, rendered through `extension-demos.js` in `/library.html` and the relevant focused bench. Use real implementation exports. Never activate a camera/mic merely because a gallery card mounts.
9. **Verify observable behavior.** Test input boundaries, data isolation, keyboard/focus, runtime themes, reconnect/disconnect, cancellation and failures. Test actual pointer/form/media behavior in the browser. Synthetic fixtures are useful; label them and do not call them real hardware verification.
10. **Document and report.** Update the owning system contract, API, registry and STATUS.md. Separate implementation coverage, tested behavior and unavailable device/service checks. Run `npm run check`, `npm test` and relevant browser checks.

## Example: a small stateful control, not a recorder

```js
import { button } from './inputs.js';

export function captureToggle({ active = false, onToggle }) {
  const control = button('Start capture', {
    'aria-pressed': 'false',
    onClick: () => onToggle(), // owner requests permission and owns the stream
  });
  control.update = nextActive => {
    control.textContent = nextActive ? 'Stop capture' : 'Start capture';
    control.setAttribute('aria-pressed', String(nextActive));
  };
  control.update(active);
  return control;
}
```

The owner supplies actual state. The atom never assumes a successful permission request from a click. If behavior needs listeners outside the returned node, add and document a disposer. For a custom element, keep construction valid, implement idempotent connection, and clean up on disconnection.

## A concise contract template

```text
Name / owning layer / source:
Purpose and existing pieces reused:
Trigger → expected result:
Inputs, units, defaults, validation:
States and update API:
Events / callbacks and payloads:
Native semantics, keyboard and focus:
Theme tokens and reduced motion:
Resource ownership, cancellation, disposal:
Invariants and failure behavior:
Registry demo / tests / observed evidence:
Known limits and material choices:
```

The three input atoms are worked examples. The ink pad owns pointer capture and a logical drawing draft; the device picker only renders supplied device records; capture status only renders an explicit state. Their adapters and the note widget remain separately reusable.


## Optional AI/UI capability exposure

An atom is never automatically remotely controllable. Application owners may explicitly register an instance with the [Atom Capability Bridge](ATOM-CAPABILITIES.md), describing only meaningful read/write operations. Preserve native behavior, application state ownership, permissions and disposal; do not add a second component implementation for AI callers.
