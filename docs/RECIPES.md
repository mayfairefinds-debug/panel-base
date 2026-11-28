# Extension recipes

Use the smallest component and its imports. No workspace app is required. See COMPONENTS.md for complete contracts.

## A panel on another page

```html
<link rel="stylesheet" href="./dist/tokens.css">
<script type="module" src="./dist/components/panels.js"></script>
<main style="position:relative;height:600px">
  <base-panel title="My work" style="--x:40px;--y:40px;--w:400px;--h:280px">
    <form style="padding:12px"><label>Project <input name="project"></label></form>
  </base-panel>
</main>
```

Set `edge="right" tab="My work"` to use it as a flyout. Set `open` for initial visibility. For multiple panels on an edge, use `PanelWorkspace` to measure and pack their tabs, or assign distinct `--tab-offset` values when supplying your own owner.

## One data source, several readouts

```js
import './dist/components/metric.js';
import { DataChannel } from './dist/core/data.js';

const sales = new DataChannel({ total: 0 });
const controller = new AbortController();
sales.subscribe(value => {
  document.querySelectorAll('[data-sales]').forEach(metric => { metric.value = value.total; });
}, { signal: controller.signal });

// An application-owned authorized service can call this after a real response.
sales.update({ total: 2840 });
// When this view is removed:
controller.abort();
```

Use `<base-metric data-sales label="Sales" format="currency"></base-metric>` anywhere. The source/service, not the metric, owns authentication, time ranges, currency, stale/error states and refresh policy.

## Mount an independent tool and dispose its resources

```js
import './dist/components/content.js';
const tool = document.createElement('div');
const button = document.createElement('button');
button.textContent = 'My action';
const controller = new AbortController();
button.addEventListener('click', () => { button.textContent = 'Done'; }, { signal: controller.signal });
tool.append(button);
document.querySelector('base-content').mount(tool, { dispose: () => controller.abort() });
```

Mount styles inside the tool, or use a custom element that owns its shadow styles. Slotted placeholder content and panel children use light-DOM host styles; mounted content lives inside base-content's shadow root.

## Fetch public data into a host

```js
try {
  await host.loadJSON('/public-summary.json', data => {
    const output = document.createElement('p');
    output.textContent = String(data.total);
    return output;
  });
} catch (error) {
  // Host shows an error; caller may also offer a retry control.
  console.error(error.message);
}
```

For authenticated data, call an application-owned service and mount a trusted Node. Do not put credentials in a URL or static source. For an isolated browser tool use `host.runHTML(html)`; for a website use `host.embed(url)`. Framing restrictions, CORS and sandbox rules still apply.

## Theme a subtree

```html
<section style="--accent:#64d5cc;--surface:#162326;--text:#e0eeee;--line:#33474b;--panel-cut:10px">
  <!-- Components inherit these tokens across their shadow boundaries. -->
</section>
```

The theme token file includes light, graphite and midnight root presets. Change `data-theme`; application composition decides whether/how to persist that preference.

## Typed record, reference values, dated history and events

Use `createRecordDetails(suppliedRecord)` from `components/record-details.js` and mount the returned native section in an existing panel or content host. Call its `.dispose()` on replacement/removal. The recipe composes existing keyValue/stat/delta/list/chart/table controls and requires no account or source adapter. `presets/record-examples.js` supplies card, jewelry and equipment examples through the same contract; see the existing library extension **Compatible reference comparison**. The addon installer’s existing sample selector, preview and JSON export exercise that same recipe with a public optional `record` payload. [Complete contract](RECORD-DETAILS.md). No additional registry, industry application, preview/export or package system is needed.

## Exact membership or quantity completion

Add optional `completion:{label,mode,targets,present}` to the existing supplied-record recipe. `mode:'unique'` (default) uses exact ID strings; `mode:'quantity'` uses explicit `{id,quantity}` records. The single `collectionCompletion` function provides capped coverage and separate diagnostics; existing measure/list controls render them without a new progress component. Empty targets display No target defined with no percentage. Existing library sample selection, addon preview/export/update/dispose and packaging apply unchanged. [Contract and examples](COLLECTION-COMPLETION.md).

## Independent image inspection

`createImageInspector({images,view,selectedIds})` from `components/image-inspector.js` composes existing image/select/range/button controls with native scroll areas. Choose single or compare view, supply stable IDs/labels and public HTTPS image URLs, and call `.dispose()` before removing its scope. `.snapshot()` returns transient copied view state. The existing supplied-record/addon supports optional `inspection` and the same URL fields, preview, JSON/code export and packaging; no alternative runtime or editor. [Reuse audit and complete contract](IMAGE-INSPECTION.md).

Supplied list review: add `record.matching` per [LIST-MATCHING.md](LIST-MATCHING.md), or mount `createListMatcher(config)` in an existing panel. Exact IDs/configured fields and quantities produce local reviewed totals; ambiguity and partial suggestions never select a record. Resolve by supplying an exact ID and matching again. Three-domain configurations live in `presets/list-matching-examples.js`; the same library selector and addon preview/export/package apply.

Attach an existing tool's flyout through `workspace.attachFlyout(child,owner,{edge:'bottom',direction:'outward',depth:140,span:'full'})`, then use the child's native tab. Any child can own another. Existing mounted forms/drafts survive owner hide/minimize/resize/removal and restoration. The library's Panel-owned flyout housing example is a generic housing demonstration; actual collection builder/comparison/relationship functionality remains queued. [Setup and addon JSON](PANEL-OWNERSHIP.md).

Ordered collection: add `record.builder` or mount `createCollectionBuilder(config,{onApply})` in an existing panel. Supply exact IDs/labels, optional per-item measures and declarative limits. Existing catalog/actions, History, native order/quantity controls and UC-18 housing are reused. Subscribe to copied Apply snapshots or acknowledge via the host adapter; the host owns saving and authoritative revision/constraint checks. [Three-domain examples/API](COLLECTION-BUILDER.md).

Mapped comparisons: supply `record.recordComparison` or mount `createRecordComparison(config)` in an existing panel. Map canonical field IDs to literal source keys with typed public values; select exact record IDs and optionally associate supplied image IDs. Existing table/reference math/image inspector/housing and addon preview/export/package are reused. [Configuration and three unrelated-domain examples](RECORD-COMPARISON.md).

UC-17 supplied related records: [contract and lifecycle](RELATED-RECORDS.md). `core/related-records.js:relatedRecords/projectRelated` supplies exact-ID directed one-hop projections with first-appearance order, retained reasons/ranks and separate unknown/self/duplicate diagnostics. `components/related-records.js:createRelatedRecords` reuses itemCollection/native controls, copied event or guarded host activation, source selection/reset and disposal. Optional `record.related` uses the same record/addon preview/export/runtime/package path. Examples share fictional card/jewelry/equipment configuration; no provider, persistence or commerce write. Checks: `tests/related-records.test.mjs`, existing library and extracted-addon/package browser runners; observed results in SPINE.md.

UC-19 optional [public item sharing](PUBLIC-SHARING.md) uses explicit host-supplied public canonical URL/title/text/image, fixed configured visitor destinations, native device share and copy/manual fallback. `createPublicShare` composes existing controls; `record.sharing` flows through the existing addon preview/export/runtime/package. Existing collection actions can mount the same disposable component. Native Shopify blocks/cards use aligned Liquid markup with canonical generated validation/device/action modules; this repository’s Mayfaire shop requires provider `onlineStoreUrl`. No provider post, private record serialization, third-party script, commerce write or publication. Checks: `public-share.test.mjs`, library/addon/package runners, local Theme Check/Shopify fixture and extracted Mayfaire runner. Observed receipts: SPINE.md.
