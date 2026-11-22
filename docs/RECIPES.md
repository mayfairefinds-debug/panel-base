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
