import { clamp } from '../core/scales.js';
import { formatValue } from '../core/format.js';
import { element } from '../atoms/ui.js';
import { svg, svgElement, chartColor } from '../atoms/svg.js';
export function measure(value, { kind = 'progress', min = 0, max = 100, target, label = 'Progress', segments, width = 220 } = {}) {
  if (![value, min, max].every(Number.isFinite) || max <= min) throw new TypeError('Measure needs a finite, increasing domain');
  const ratio = clamp((value - min) / (max - min), 0, 1), description = `${label}: ${formatValue(value)} of ${formatValue(max)}${target === undefined ? '' : `; target ${target}`}`;
  const root = element('div', { 'data-ui': 'measure', 'data-kind': kind });
  if (kind === 'progress') root.append(element('progress', { max: max - min, value: clamp(value - min, 0, max - min), 'aria-label': label }));
  else if (kind === 'segmented') {
    const values = segments || [value, Math.max(0, max - value)], total = values.reduce((sum, n) => sum + Math.max(0, n), 0);
    root.append(element('div', { 'data-ui': 'segments', role: 'img', 'aria-label': `${label}: ${values.join(', ')}` }, values.map((n, i) => element('span', { title: String(n), style: { flex: String(Math.max(0, n)), background: chartColor(i), opacity: total ? '1' : '.3' } }))));
  } else if (['ring', 'score', 'gauge'].includes(kind)) {
    const gauge = kind === 'gauge', radius = 37, circumference = 2 * Math.PI * radius, length = gauge ? circumference / 2 : circumference;
    const circles = [svgElement('circle', { cx: 50, cy: 50, r: radius, fill: 'none', stroke: 'var(--line,#555)', 'stroke-width': 7, 'stroke-dasharray': `${length} ${circumference}`, transform: gauge ? 'rotate(180 50 50)' : 'rotate(-90 50 50)' }), svgElement('circle', { cx: 50, cy: 50, r: radius, fill: 'none', stroke: 'var(--accent,#8bd9b2)', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-dasharray': `${ratio * length} ${circumference}`, transform: gauge ? 'rotate(180 50 50)' : 'rotate(-90 50 50)' }), svgElement('text', { x: 50, y: gauge ? 48 : 55, 'text-anchor': 'middle', style: 'font-size:17px;fill:var(--text)' }, formatValue(value))];
    root.append(svg(circles, { width: 100, height: gauge ? 62 : 100, label: description, style: 'max-width:115px' }));
  } else if (['meter', 'bullet'].includes(kind)) {
    const marks = [svgElement('rect', { x: 0, y: 9, width, height: 12, rx: 3, fill: 'var(--hover,#344)' })];
    if (kind === 'bullet') for (const [i, end] of [1, .8, .6].entries()) marks.push(svgElement('rect', { x: 0, y: 9, width: width * end, height: 12, fill: 'var(--muted,#999)', opacity: .08 + i * .05 }));
    marks.push(svgElement('rect', { x: 0, y: 12, width: width * ratio, height: 6, rx: 2, fill: 'var(--accent,#8bd9b2)' }));
    if (Number.isFinite(target)) { const x = width * clamp((target - min) / (max - min), 0, 1); marks.push(svgElement('line', { x1: x, x2: x, y1: 5, y2: 25, stroke: 'var(--text,#fff)', 'stroke-width': 2 })); }
    root.append(svg(marks, { width, height: 30, label: description }));
  } else throw new TypeError(`Unknown measure: ${kind}`);
  root.append(element('small', {}, description)); return root;
}
