import { element, avatar, text } from '../atoms/ui.js';
import { grid, stack } from '../atoms/layout.js';
import { banner } from '../atoms/overlays.js';
import { stat, keyValue, status, chip } from '../display/values.js';
import { measure } from '../display/measures.js';
import { rankList, timelineBar } from '../display/series.js';
import { kanban, gallery } from '../display/collections.js';
import { renderChart } from '../charts/render.js';
import { chartShell } from '../charts/shell.js';
/** General declarative composition. Presets supply only data and these atom names. */
export function compose(spec) {
  let node;
  switch (spec.atom) {
    case 'group': { const children = spec.children.map(compose); node = spec.direction === 'row' ? grid(children) : stack(children); node.dispose = () => children.forEach(child => child.dispose?.()); break; }
    case 'chart': node = spec.shell ? chartShell(spec.descriptor, { type: spec.type }) : renderChart(spec.descriptor, { type: spec.type }); break;
    case 'stat': node = stat(spec.value, { label: spec.label, type: spec.type, currency: spec.currency }); break;
    case 'keyValue': node = keyValue(spec.label, spec.value, { type: spec.type }); break;
    case 'status': node = status(spec.label, { tone: spec.tone, live: spec.live }); break;
    case 'chip': node = chip(spec.label); break;
    case 'measure': node = measure(spec.value, spec.options); break;
    case 'rank': node = rankList(spec.items); break;
    case 'timelineBar': node = timelineBar(spec.items); break;
    case 'kanban': node = kanban(spec.items, { lanes: spec.lanes }); break;
    case 'gallery': node = gallery(spec.items); break;
    case 'banner': node = banner(spec.value, { tone: spec.tone }); break;
    case 'avatar': node = avatar(spec); break;
    case 'text': node = text(spec.value); break;
    default: throw new TypeError(`Unknown general atom: ${spec.atom}`);
  }
  return node;
}
