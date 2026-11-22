import { linearScale, extent } from '../core/scales.js';
import { formatValue } from '../core/format.js';
import { element } from '../atoms/ui.js';
import { svg, svgElement, chartColor } from '../atoms/svg.js';
export function sparkline(values, { width = 180, height = 36, label = 'Trend', fill = false } = {}) {
  const finite = values.filter(Number.isFinite); if (!finite.length) return element('span', {}, 'No samples');
  const x = linearScale([0, Math.max(1, values.length - 1)], [2, width - 2]), y = linearScale(extent(finite), [height - 2, 2]);
  let drawing = false; const path = values.map((n, i) => { if (!Number.isFinite(n)) { drawing = false; return ''; } const command = drawing ? 'L' : 'M'; drawing = true; return `${command}${x(i)},${y(n)}`; }).join(' ');
  const nodes = [svgElement('path', { d: path, fill: 'none', stroke: 'var(--accent,#8bd9b2)', 'stroke-width': 1.8 })];
  if (fill && finite.length === values.length) nodes.unshift(svgElement('path', { d: `${path} L${x(values.length - 1)},${height} L${x(0)},${height} Z`, fill: 'var(--accent,#8bd9b2)', opacity: .12 }));
  return svg(nodes, { width, height, label: `${label}: ${finite.map(n => formatValue(n)).join(', ')}` });
}
export function miniBars(values, { width = 180, height = 40, label = 'Samples' } = {}) {
  const domain = extent([0, ...values.filter(Number.isFinite)]), y = linearScale(domain, [height - 1, 1]), w = width / Math.max(1, values.length);
  return svg(values.flatMap((n, i) => Number.isFinite(n) ? [svgElement('rect', { x: i * w + 1, y: Math.min(y(0), y(n)), width: Math.max(1, w - 2), height: Math.max(1, Math.abs(y(n) - y(0))), rx: 1, fill: chartColor(i) }, svgElement('title', {}, String(n)))] : []), { width, height, label });
}
export function heatStrip(values, { calendar = false, start = '2026-01-01', label = 'Activity' } = {}) {
  const max = Math.max(1, ...values.filter(Number.isFinite)), cell = 12, gap = 3, offset = calendar ? new Date(`${start}T12:00:00Z`).getUTCDay() : 0, columns = calendar ? Math.ceil((values.length + offset) / 7) : values.length;
  return svg(values.map((n, i) => { const index = i + offset, date = new Date(`${start}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + i); return svgElement('rect', { x: (calendar ? Math.floor(index / 7) : i) * (cell + gap), y: calendar ? index % 7 * (cell + gap) : 0, width: cell, height: cell, rx: 2, fill: 'var(--accent,#8bd9b2)', opacity: Number.isFinite(n) ? .12 + Math.max(0, n) / max * .88 : .05 }, svgElement('title', {}, `${calendar ? date.toISOString().slice(0, 10) : i + 1}: ${n ?? 'Missing'}`)); }), { width: Math.max(15, columns * 15), height: calendar ? 105 : 15, label });
}
export function shareBar(items, { label = 'Share' } = {}) {
  if (items.some(item => !Number.isFinite(item.value) || item.value < 0)) throw new TypeError('Shares must be nonnegative');
  const total = items.reduce((sum, item) => sum + item.value, 0);
  return element('div', {}, [element('div', { 'data-ui': 'segments', role: 'img', 'aria-label': items.map(item => `${item.label} ${formatValue(total ? item.value / total : 0, { type: 'percent' })}`).join(', ') }, items.map((item, i) => element('span', { title: `${item.label}: ${item.value}`, style: { flex: String(item.value), background: chartColor(i) } }))), element('small', {}, label)]);
}
export const rankList = items => element('ol', { 'data-ui': 'rank' }, items.map((item, i) => element('li', {}, [element('span', {}, `${i + 1}. ${item.label}`), element('span', {}, `${formatValue(item.value)} ${item.change > 0 ? '↑' : item.change < 0 ? '↓' : '→'} ${Math.abs(item.change || 0)}`)])));
export function timelineBar(items, { min, max, label = 'Schedule' } = {}) {
  const all = items.flatMap(item => [+new Date(item.start), +new Date(item.end)]), domain = [min === undefined ? Math.min(...all) : +new Date(min), max === undefined ? Math.max(...all) : +new Date(max)], x = linearScale(domain, [0, 300]);
  if (all.some(n => !Number.isFinite(n)) || items.some(item => +new Date(item.end) < +new Date(item.start))) throw new TypeError('Invalid timeline interval');
  return svg(items.map((item, i) => svgElement('rect', { x: x(+new Date(item.start)), y: i * 20 + 2, width: Math.max(1, x(+new Date(item.end)) - x(+new Date(item.start))), height: 12, rx: 3, fill: chartColor(i) }, svgElement('title', {}, `${item.label}: ${item.start} to ${item.end}`))), { width: 300, height: Math.max(20, items.length * 20), label });
}
