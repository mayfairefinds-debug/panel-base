# Item information as a panel

Inherits [PANELBASE.md](../PANELBASE.md) and [PANELS-FLYOUTS.md](PANELS-FLYOUTS.md). The specialized behavior below applies to this capability, not to every host or composition.

Hover an item picture to open its information panel. Moving into it keeps it open; leaving both hides it after a 140ms pointer bridge. Content remains mounted, including unfinished edits. Hiding never writes data. The inventory example uses explicit Apply and Reset.

`components/hover-panel.js` composes the existing `BasePreview` top-layer presentation with the existing `panelShell` atom. It accepts any content node. Interactive previews use a labelled modeless dialog; ordinary previews retain tooltip semantics. Floating/docked workspace panels remain another presentation; this helper does not add dragging or docking.

```js
import { attachHoverPanel } from './components/hover-panel.js';
const binding = attachHoverPanel(pictureButton, {
  title: 'Item information', content: existingForm, width: '340px',
});
// When removing the item:
binding.dispose();
```

Use a native button around the image. Tap/click opens; ArrowDown enters the first field; Escape dismisses. Native labels, validation and submission still work. Surface/shell read inherited theme tokens. Mount the trigger in its intended theme scope. The helper owns listeners and popup disposal. The host owns form data, input/capture widgets, persistence and authorization. Hiding retains content; hosts must explicitly stop active device capture when hiding its scope.

`inventory.html` is a session-only example with original SVG sample images, five native fields per item and InformationRecord originals/history. Apply updates the card; native validation blocks invalid input. Production adapters must enforce validation and concurrency on their source. Per-field input bindings remain available; they are not required to render an item's multi-field panel. This example activates no hardware.

Verified in headless Edge: picture-to-form pointer transfer, leaving without mutation, draft retention, Apply, invalid stock rejection, Reset, Escape, keyboard entry and 390px positioning (`scripts/inventory-scenarios.mjs`, included in the browser runner). Existing browser contracts: 259 passed; Node tests: 43 passed; syntax: 105 files checked. The new scenario also passed independently after fixing its viewport-resize test timing. Desktop screenshot inspected.
