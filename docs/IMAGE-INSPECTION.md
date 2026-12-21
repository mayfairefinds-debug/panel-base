# Read-only image inspection — UC-06

Inherits [PANELBASE.md](../PANELBASE.md) and [RECORD-DETAILS.md](RECORD-DETAILS.md). The specialized behavior below applies to this capability, not to every host or composition.

Local implementation, 2026-11-27. The owner approved both single-image and side-by-side inspection, explicit source selection, Fit/Zoom/Reset, native scrolling for pan, unchanged originals, memory-only view state and explicitly supplied public HTTPS images. No provider discovery or production publication is included.

## Audit: reuse before extension

| Existing implementation | What is reusable | Why it does not already meet the whole inspector contract |
|---|---|---|
| `atoms/ui.js:image` | Original image/alt/fallback DOM factory | Rendering only; no independent source selection, fit/zoom or comparison state |
| `display/collections.js:gallery` | Original figures/captions and layout | Thumbnail gallery, no inspection controls or per-image view state |
| `components/preview.js:BasePreview` | Scoped native top-layer surface | Surface/focus/positioning, not image inspection; an inline inspector avoids introducing another popup/focus lifecycle |
| `components/note-view.js` / `.css` | Preserved originals, region display and cleanup patterns | Bound to Notebook entries/assets, saved boxes/cuts/text drafts. Its region view changes SVG viewBox, not a general read-only two-image selection/scroll contract. Do not import note editing into the inspector |
| `components/canvas.js:CanvasWorkspace` | Existing workspace pan/zoom | Owns panel geometry/groups/history/minimap/guides and optional layout repository. Reusing the entire workspace for an image would add unrelated panel/storage machinery; native scroll areas already provide the needed movement |
| `merchant/photo-view.js` | Explicit source ID/version selection and object-URL release | Application-owned authenticated photo source and transient blobs; no independent fit/zoom/comparison API. Keep that authorization/service boundary intact |
| `mayfaire-fire/shop.js` | Application-owned product thumbnail selection | Binds product, price/variant/cart composition, not an independent kit inspector. Do not extract commerce state into image controls |
| Native theme `snippets/product-media.liquid` | Shopify image/video/model rendering | Native media/provider ownership; no shared portable selection/zoom component. No theme source is changed here |

Static source inspection found a genuine gap in the reusable kit; it does not claim all zoom/pan is absent. Camera zoom, chart brushing, note regions and workspace navigation remain separate existing capabilities.

## Owners and API

- `core/image-inspection.js:imageInspection(config)` validates and defensively freezes bounded public references and initial selection/view.
- `components/image-inspector.js:createImageInspector(config)` composes existing image, select, field, slider, button and stack primitives, plus native scroll regions. This is the only newly registered capability (`image-inspector` in `extensions.js`). No new atom, gesture/canvas engine, registry or standalone application.
- Existing `record-details` validation/composition accepts optional `inspection`. Existing addon editor, runtime, preview/export and dependency-closure packager are reused. The runtime/loader/host and packager need no implementation change for UC-06.

```js
import { createImageInspector } from './components/image-inspector.js';
const inspector = createImageInspector({
  view: 'compare',
  images: [
    {id:'source-front',label:'Front',alt:'Item front',url:'https://your-assets.example/front.png'},
    {id:'source-back',label:'Back',alt:'Item back',url:'https://your-assets.example/back.png'}
  ],
  selectedIds: ['source-front','source-back']
});
host.append(inspector);
const transient = inspector.snapshot();
// Before removing the host scope:
inspector.dispose();
```

`view` is `single` (default) or `compare`. `images` defaults to empty and contains at most 24 plain records with unique nonblank source IDs (200 characters), labels (200), optional alt text (1,000; defaults to supplied label), and a public HTTPS URL (2,048) or null for an unavailable original. Exact IDs are never guessed from file names, labels, card orientation or provider data. URL credentials, HTTP (including localhost), relative/data/blob/javascript URLs and unknown fields reject. Only explicitly listed images can be selected. `selectedIds` has at most two listed IDs; by default choose the first and second listed references, using the first for both if only one exists. An empty list normalizes to null selections. Normalized configurations roundtrip without mutating caller data.

The caller supplies identity scope, publishable URLs, metadata and permission/rights to use the assets. HTTPS validation does not establish that a URL is public or licensed. Do not place private URLs, signed customer links, credentials or private records in public manifests. Private image adapters require a separate authorized host contract; no new account/proxy/upload service is added.

## Interaction and lifecycle

Each pane has its own native image selector, Fit button and labelled zoom range (100–400%, 25-point steps). Fit uses the intrinsic decoded aspect ratio and both viewport dimensions; enlarging changes rendered dimensions, never file bytes. Native scrollbars/wheel/touch provide pan. Stable scrollbar space prevents the Fit calculation from oscillating when a scrollbar changes the available dimensions. Focused Arrow keys scroll only an overflowing image viewport using native `scrollBy`, covering shadow-tree browser differences; no document keyboard interception, custom drag/pinch engine or body lock is introduced. Browser page pinch remains available.

Changing a source resets only that pane to Fit/top-left; no automatic substitution occurs on failure. Single/compare switching retains pane selections/zoom in memory and defers the second pane's initial request until comparison is shown. Reset inspection restores the configured initial view/selections and Fit. Snapshot returns a copied `{view,selectedIds,zoom}`; editing it does not mutate the component. The same image may be selected in both panes without implying it is a different original.

Loading and unavailable states use readable status/fallback text. Fit/zoom stay disabled until a usable image is decoded, and disable on load/CORS/decode failure. Source ID/label and supplied alt text remain explicit. Null references and empty lists make no image requests. Native image loading is used, so browser decode/load behavior determines success; this component does not verify HTTP response bodies/status through a second fetch service or impose a byte/pixel decoding limit.

Requests use `referrerPolicy:'no-referrer'` and anonymous CORS. Cross-origin image hosts must permit anonymous image reads with CORS headers; hosts must allow the image origin in CSP `img-src`. No token/header handling, provider discovery, cache/database write or telemetry is added. Browser/asset-host policies still govern ordinary same-origin cookies, resource caching and access logs. The component creates no object URLs and never revokes URLs owned by another source.

Dispose is idempotent: abort owned control/load listeners, disconnect ResizeObserver, remove current image src attributes and clear owned DOM. Late events on retired images cannot update the active view. Caller removes the returned section; the record/addon lifecycle already invokes disposal on replacement/removal. Calling snapshot after disposal throws. Ordinary panel movement/minimize/dock retains the same mounted inspector.

## Existing addon configuration and demonstrations

Use optional `feature.record.inspection` with the same schema. Existing `/embed/index.html` offers two optional public HTTPS URL/label fields and the initial view selector. Leaving them empty preserves the previous text/record behavior and triggers no image requests. Apply, validation, JSON download, installation code, runtime update and removal use the existing mechanisms. With no selected record preset, supplied images compose a record with empty attributes; no business fields are inferred.

Export contains configured references and initial view/selection, not transient zoom or inspection choices. It recreates the same initial inspector on another host. The original 32 KiB public manifest limit still applies to all image metadata. Invalid updates leave the existing mounted instance intact.

Card/jewelry/equipment terminology and explicit fictional image references are in `presets/record-examples.js`, outside reusable code. Fixture URLs use `image-fixture.example.invalid` and are intercepted/fulfilled locally by the browser test; they are not published assets. The library example starts empty, with an explicit Load fixture references action and installer link. Supply your own public HTTPS/CORS-enabled images for actual use. No copied product photography, image-generation dependency or external image service is used.

## Verification and next boundary

`tests/image-inspection.test.mjs`: both schemas/views, explicit source identity, copied/frozen snapshots, no-source states, bounds/protocol/credential rejection and existing record/addon roundtrip. The existing library harness covers native controls and missing-reference cleanup. The existing extracted-addon runner fulfills original SVG diagrams locally at HTTPS fixture URLs, tests decode, independent keyboard zoom, native pan/Fit/reset/source switching, exported references, same-node panel lifecycle, missing/CORS/unsafe sources and pending-request disposal at desktop/phone sizes. It retains all prior addon/completion checks and rejects unexpected network destinations. This is browser fixture evidence, not production asset hosting or physical-device/screen-reader certification.

Exact results and affected paths are in SPINE.md/STATUS.md. Original addon, Phase 1 and UC-08 artifacts remain separate; new local preparation uses `releases/embed-uc06-preview/`. Nothing is published. Next narrow task: audit UC-09 quantity-aware multi-line matching against existing search/collection APIs, including explicit ID/name ambiguity and user resolution, before creating new matching logic.

UC-16 reuses this inspector for explicitly mapped selected-record images; it adds no viewer or image equality/similarity engine. Field filtering preserves the mounted inspector/zoom, pair changes dispose the prior view, and missing-side references are identified explicitly rather than substituted. Source URLs, CORS/CSP, decoding and lifecycle contracts remain unchanged. See RECORD-COMPARISON.md.
