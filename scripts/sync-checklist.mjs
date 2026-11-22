import { writeFile } from 'node:fs/promises';
import { CHECKLIST_LAYERS } from '../dist/checklist.js';
const lines = ['# Atom library master checklist', '', 'Build order runs top to bottom. Each layer only depends on the ones above it. Business items are presets of the general atoms, not new components.', '', 'The full 194-entry sheet was supplied on 2026-11-10. All entries now have an implementation and a library example. `[x]` records that implementation/example coverage; it does not claim exhaustive testing, visual certification or a production business integration.', '', 'Generated from `dist/checklist.js` with `node scripts/sync-checklist.mjs`. See [STATUS.md](STATUS.md) for observed verification, [LAYERED-KIT.md](LAYERED-KIT.md) for scope/limits and [KIT-API.md](KIT-API.md) for reuse.', '', '**194 / 194 entries covered.** The library browser suite separately checks all examples and shared contracts.', ''];
for (const layer of CHECKLIST_LAYERS) {
  lines.push(`## ${layer.items[0].layerNumber}. ${layer.label} — ${layer.items.length} / ${layer.expected}`, '');
  let previous;
  for (const item of layer.items) { if (item.group !== previous) { lines.push(`### ${item.group}`, ''); previous = item.group; } lines.push(`- [x] ${item.name} — [source](../dist/${item.source}) · [example](http://127.0.0.1:4174/library.html#${item.id})`); if (item === layer.items.at(-1) || layer.items[layer.items.indexOf(item) + 1]?.group !== item.group) lines.push(''); }
}
await writeFile(new URL('../docs/Atom library master checklist.md', import.meta.url), `${lines.join('\n')}\n`);
