import { svgElement } from '../atoms/svg.js';
import { formatValue } from '../core/format.js';
import { linearScale, timeScale, logScale, bandScale } from '../core/scales.js';
export const tick = (x, y, label, { vertical = false } = {}) => svgElement('g', {}, [svgElement('line', { x1: x, x2: vertical ? x - 4 : x, y1: y, y2: vertical ? y : y + 4, stroke: 'var(--line)' }), svgElement('text', { x: vertical ? x - 7 : x, y: vertical ? y + 3 : y + 16, 'text-anchor': vertical ? 'end' : 'middle' }, label)]);
export const gridline = (x1, y1, x2, y2) => svgElement('line', { x1, y1, x2, y2, stroke: 'var(--line)', 'stroke-dasharray': '2 4' });
export const axisLabel = (label, x, y, attributes = {}) => svgElement('text', { x, y, 'text-anchor': 'middle', ...attributes }, label);
export const dataLabel = (label, x, y) => axisLabel(label, x, y, { style: 'fill:var(--text);font-size:10px' });
export const threshold = (y, width, label) => svgElement('g', {}, [svgElement('line', { x1: 0, x2: width, y1: y, y2: y, stroke: 'var(--warning)', 'stroke-dasharray': '5 3' }), axisLabel(label, width, y - 4, { 'text-anchor': 'end' })]);
export const annotation = (x, y, label) => svgElement('g', {}, [svgElement('circle', { cx: x, cy: y, r: 4, fill: 'var(--surface)', stroke: 'var(--accent)' }), axisLabel(label, x, y - 9)]);
export function axis({ type = 'linear', domain, range, vertical = false, length = 220, count = 5, locale = 'en-US' }) {
  const scale = type === 'category' ? bandScale(domain, range) : type === 'time' ? timeScale(domain, range) : type === 'log' ? logScale(domain, range) : linearScale(domain, range);
  const values = type === 'category' ? domain.filter((_, i) => i % Math.max(1, Math.ceil(domain.length / 8)) === 0) : scale.ticks(count);
  const group = svgElement('g');
  for (const item of values) { const p = scale(item) + (type === 'category' ? scale.bandwidth / 2 : 0); if (p === undefined) continue; group.append(tick(vertical ? 0 : p, vertical ? p : length, type === 'time' ? formatValue(item, { type: 'date', locale }) : typeof item === 'number' ? formatValue(item, { type: 'compact', locale }) : String(item), { vertical })); }
  return { node: group, scale };
}
/** Pointer crosshair + accessible native titles on marks; disposes all handlers. */
export function crosshair(svg, { left = 44, top = 20, width = 400, height = 200, describe = () => '' } = {}) {
  const group = svgElement('g', { 'pointer-events': 'none', visibility: 'hidden', 'aria-hidden': 'true' }), vertical = svgElement('line', { y1: top, y2: top + height, stroke: 'var(--muted)', 'stroke-dasharray': '3 3' }), label = svgElement('text', { y: top + 10, 'text-anchor': 'middle', style: 'fill:var(--text)' }); group.append(vertical, label); svg.append(group);
  const move = event => { const rect = svg.getBoundingClientRect(), x = (event.clientX - rect.left) / rect.width * svg.viewBox.baseVal.width; if (x < left || x > left + width) { group.setAttribute('visibility', 'hidden'); return; } group.setAttribute('visibility', 'visible'); vertical.setAttribute('x1', x); vertical.setAttribute('x2', x); label.setAttribute('x', Math.min(left + width - 65, Math.max(left + 65, x))); label.textContent = describe((x - left) / width); };
  const leave = () => group.setAttribute('visibility', 'hidden'); svg.addEventListener('pointermove', move); svg.addEventListener('pointerleave', leave); return () => { svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerleave', leave); group.remove(); };
}
