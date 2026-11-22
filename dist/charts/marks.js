import { svgElement } from '../atoms/svg.js';
import { arcPath } from '../core/geometry.js';
export const bar = ({ x, y, width, height, color = 'var(--accent)', ...attributes }) => svgElement('rect', { x, y, width, height, rx: 2, fill: color, 'data-mark': 'bar', ...attributes });
export function line(points, attributes = {}) { return svgElement('path', { d: points.map((point, i) => `${i ? 'L' : 'M'}${point.join(',')}`).join(' '), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2, 'data-mark': 'line', ...attributes }); }
export function area(points, baseline, attributes = {}) { if (!points.length) return svgElement('g'); return svgElement('path', { d: `${points.map((point, i) => `${i ? 'L' : 'M'}${point.join(',')}`).join(' ')} L${points.at(-1)[0]},${baseline} L${points[0][0]},${baseline} Z`, fill: 'var(--accent)', opacity: .2, 'data-mark': 'area', ...attributes }); }
export const point = ({ x, y, radius = 3, color = 'var(--accent)', ...attributes }) => svgElement('circle', { cx: x, cy: y, r: radius, fill: color, 'data-mark': 'point', ...attributes });
export const arc = ({ cx, cy, outer, inner = 0, start, end, color, ...attributes }) => svgElement('path', { d: arcPath(cx, cy, outer, inner, start, end), fill: color || 'var(--accent)', 'data-mark': 'arc', ...attributes });
export const heatCell = attributes => bar({ ...attributes, rx: 1, 'data-mark': 'heat' });
export const flowLink = ({ path, thickness, color = 'var(--accent)' }) => svgElement('path', { d: path, fill: 'none', stroke: color, 'stroke-width': Math.max(0, thickness), opacity: .35, 'data-mark': 'flow' });
export function candle({ x, open, close, high, low, width = 8 }) {
  return svgElement('g', { 'data-mark': 'candle' }, [svgElement('line', { x1: x, x2: x, y1: high, y2: low, stroke: 'currentColor' }), bar({ x: x - width / 2, y: Math.min(open, close), width, height: Math.max(1, Math.abs(open - close)), color: close <= open ? 'var(--success)' : 'var(--danger)' })]);
}
