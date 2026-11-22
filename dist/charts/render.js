import { dataDescriptor, validCharts } from '../core/descriptor.js';
import { linearScale, extent, logScale, timeScale } from '../core/scales.js';
import { pieSlices, treemap, flowLayout, projectGeo, geoPath } from '../core/geometry.js';
import { formatValue } from '../core/format.js';
import { svg, svgElement, chartColor } from '../atoms/svg.js';
import { dataState } from '../display/renderer.js';
import { axis, gridline, axisLabel, threshold, annotation, crosshair, dataLabel } from './parts.js';
import { bar, line, area, point, arc, heatCell, flowLink, candle } from './marks.js';
export function resolveChart(descriptor, requested) { const available = validCharts(descriptor); if (requested && !available.includes(requested)) throw new TypeError(`${requested} is incompatible with these fields`); return requested || available[0] || null; }
const named = (node, label) => { node.setAttribute('tabindex', '0'); node.setAttribute('role', 'img'); node.setAttribute('aria-label', label); node.append(svgElement('title', {}, label)); return node; };
/** Original SVG renderer. A descriptor is the only data input; it owns no source. */
export function renderChart(source, { type, width = 520, height = 260, hiddenSeries = [], domain, labels = false } = {}) {
  if (![width, height].every(Number.isFinite) || width < 150 || height < 100) throw new TypeError('Chart dimensions must be finite and at least 150 × 100');
  const descriptor = dataDescriptor(source), state = dataState(descriptor);
  if (state && (descriptor.state !== 'ready' || !descriptor.links?.length && !descriptor.geo)) return state;
  type = resolveChart(descriptor, type); if (!type) throw new TypeError('No compatible chart for these fields');
  const left = 46, top = 20, w = width - 66, h = height - 58, marks = svgElement('g', { transform: `translate(${left},${top})` });
  const chart = svg([marks], { width, height, label: `${descriptor.title}, ${type} chart`, 'data-ui': 'chart' });
  const rows = descriptor.rows, ys = descriptor.y.filter(key => !hiddenSeries.includes(key)), fields = new Map(descriptor.fields.map(field => [field.key, field]));
  const xField = fields.get(descriptor.x), numeric = ys[0];
  const titleFor = (row, key = numeric) => `${row[descriptor.x] ?? ''}: ${fields.get(key)?.label || key} ${formatValue(row[key], fields.get(key))}`;
  function append(node, label) { marks.append(label ? named(node, label) : node); }
  const categoricalTypes = ['bar', 'grouped-bar', 'stacked-bar', 'heatmap', 'candlestick'];
  const category = categoricalTypes.includes(type) || !['number', 'date'].includes(xField?.type);
  const indexes = rows.map((_, i) => i), xDomain = domain?.x || (category ? indexes : extent(rows.map(row => xField?.type === 'date' ? +new Date(row[descriptor.x]) : row[descriptor.x])));
  const stacked = type === 'stacked-bar';
  const values = type === 'candlestick' ? rows.flatMap(row => [row.low, row.high]) : stacked ? rows.flatMap(row => [ys.reduce((sum, key) => sum + Math.max(0, Number(row[key]) || 0), 0), ys.reduce((sum, key) => sum + Math.min(0, Number(row[key]) || 0), 0)]) : rows.flatMap(row => ys.map(key => row[key])).filter(Number.isFinite);
  const log = descriptor.options.yScale === 'log';
  if (log && stacked) throw new TypeError('Stacked charts require a linear scale');
  if (log && values.some(value => value <= 0)) throw new TypeError('Logarithmic values must be positive');
  let yDomain = domain?.y || extent(log ? values : [0, ...values]); if (yDomain[0] === yDomain[1]) yDomain = log ? [yDomain[0] / 2, yDomain[1] * 2] : [Math.min(0, yDomain[0]), yDomain[1] + 1];
  const y = log ? logScale(yDomain, [h, 0]) : linearScale(yDomain, [h, 0]);
  const x = category ? i => (i + .5) / Math.max(1, rows.length) * w : xField?.type === 'date' ? timeScale(xDomain, [0, w]) : linearScale(xDomain, [0, w]);
  const cartesian = ['line', 'area', 'bar', 'grouped-bar', 'stacked-bar', 'scatter', 'bubble', 'candlestick'].includes(type);
  if (cartesian) {
    for (const number of y.ticks(5)) marks.append(gridline(0, y(number), w, y(number)));
    const vertical = axis({ type: log ? 'log' : 'linear', domain: yDomain, range: [h, 0], vertical: true }); marks.append(vertical.node);
    const horizontal = axis({ type: category ? 'category' : xField?.type === 'date' ? 'time' : 'linear', domain: category ? indexes : xDomain, range: [0, w], length: h });
    if (category) [...horizontal.node.querySelectorAll('text')].forEach((node, i) => { const index = indexes.filter((_, j) => j % Math.max(1, Math.ceil(indexes.length / 8)) === 0)[i]; node.textContent = String(rows[index]?.[descriptor.x] ?? index + 1).slice(0, 13); });
    marks.append(horizontal.node, axisLabel(xField?.label || '', w / 2, h + 34));
  }
  if (['line', 'area'].includes(type)) {
    ys.forEach((key, seriesIndex) => {
      let segment = [];
      const flush = () => { if (!segment.length) return; if (type === 'area') append(area(segment, y(log ? yDomain[0] : 0), { fill: chartColor(seriesIndex) })); append(line(segment, { stroke: chartColor(seriesIndex) })); segment = []; };
      rows.forEach((row, i) => { const value = row[key], px = x(category ? i : row[descriptor.x]); if (!Number.isFinite(value) || !Number.isFinite(px)) { flush(); return; } segment.push([px, y(value)]); append(point({ x: px, y: y(value), color: chartColor(seriesIndex) }), titleFor(row, key)); if (labels) append(dataLabel(formatValue(value), px, y(value) - 7)); }); flush();
    });
  } else if (['bar', 'grouped-bar', 'stacked-bar'].includes(type)) {
    const active = type === 'bar' ? ys.slice(0, 1) : ys, step = w / Math.max(1, rows.length), totalWidth = step * .76;
    rows.forEach((row, i) => { let positive = 0, negative = 0; active.forEach((key, j) => { const n = row[key]; if (!Number.isFinite(n)) return; const start = stacked ? n >= 0 ? positive : negative : log ? yDomain[0] : 0, end = stacked ? start + n : n; const bw = stacked ? totalWidth : totalWidth / Math.max(1, active.length), px = i * step + step * .12 + (stacked ? 0 : j * bw); append(bar({ x: px, y: Math.min(y(start), y(end)), width: Math.max(1, bw - 1), height: Math.abs(y(start) - y(end)), color: chartColor(j) }), titleFor(row, key)); if (stacked) { if (n >= 0) positive += n; else negative += n; } }); });
  } else if (['scatter', 'bubble'].includes(type)) {
    const numericKeys = descriptor.fields.filter(field => ['number', 'currency', 'percent'].includes(field.type) && !hiddenSeries.includes(field.key)).map(field => field.key);
    const keyX = numericKeys.includes(descriptor.x) ? descriptor.x : numericKeys[0], keyY = numericKeys.find(key => key !== keyX), sizeKey = numericKeys.find(key => key !== keyX && key !== keyY), sx = linearScale(extent(rows.map(row => row[keyX])), [0, w]), sy = linearScale(extent(rows.map(row => row[keyY])), [h, 0]), maxSize = Math.max(1, ...rows.map(row => Math.abs(row[sizeKey]) || 0));
    // Scatter has numeric axes independent of a categorical descriptor x role.
    marks.replaceChildren(axis({ domain: extent(rows.map(row => row[keyX])), range: [0, w], length: h }).node, axis({ domain: extent(rows.map(row => row[keyY])), range: [h, 0], vertical: true }).node, axisLabel(fields.get(keyX)?.label, w / 2, h + 34));
    rows.forEach((row, i) => { if (![row[keyX], row[keyY]].every(Number.isFinite)) return; append(point({ x: sx(row[keyX]), y: sy(row[keyY]), radius: type === 'bubble' ? 4 + Math.sqrt(Math.abs(row[sizeKey]) / maxSize || 0) * 16 : 4, color: chartColor(i), opacity: .8 }), `${row[descriptor.x]}: ${row[keyX]}, ${row[keyY]}`); });
  } else if (['pie', 'donut'].includes(type)) {
    const slices = pieSlices(rows.map(row => row[numeric] ?? 0)); slices.forEach((slice, i) => { if (!slice.value) return; append(arc({ cx: w / 2, cy: h / 2, outer: Math.min(w, h) / 2, inner: type === 'donut' ? Math.min(w, h) / 3 : 0, ...slice, color: chartColor(i) }), titleFor(rows[i])); });
  } else if (type === 'heatmap') {
    const max = Math.max(1, ...values.map(Math.abs)), cellW = w / Math.max(1, rows.length), cellH = h / Math.max(1, ys.length);
    rows.forEach((row, i) => ys.forEach((key, j) => { if (!Number.isFinite(row[key])) return; append(heatCell({ x: i * cellW, y: j * cellH, width: Math.max(1, cellW - 2), height: Math.max(1, cellH - 2), color: chartColor(j), opacity: .12 + Math.abs(row[key]) / max * .88 }), titleFor(row, key)); }));
  } else if (type === 'funnel') {
    const data = rows.map(row => row[numeric]); if (data.some(n => !Number.isFinite(n) || n < 0)) throw new TypeError('Funnel values must be nonnegative');
    const max = Math.max(1, ...data), dh = h / Math.max(1, data.length);
    data.forEach((n, i) => { const a = n / max * w, b = (data[i + 1] ?? n * .85) / max * w, y0 = i * dh; append(svgElement('path', { d: `M${(w - a) / 2},${y0} h${a} L${(w + b) / 2},${y0 + dh - 3} h${-b} Z`, fill: chartColor(i), 'data-mark': 'funnel' }), titleFor(rows[i])); append(dataLabel(`${rows[i][descriptor.x]} · ${formatValue(n)}`, w / 2, y0 + dh / 2)); });
  } else if (type === 'radar') {
    const cx = w / 2, cy = h / 2, radius = Math.min(w, h) * .43, max = Math.max(1, ...values);
    for (const r of [.25, .5, .75, 1]) append(svgElement('circle', { cx, cy, r: radius * r, fill: 'none', stroke: 'var(--line)' }));
    rows.forEach((row, i) => { const angle = i / rows.length * Math.PI * 2 - Math.PI / 2; append(gridline(cx, cy, cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)); append(axisLabel(String(row[descriptor.x]), cx + Math.cos(angle) * (radius + 12), cy + Math.sin(angle) * (radius + 12))); });
    ys.forEach((key, j) => { const points = rows.map((row, i) => { const angle = i / rows.length * Math.PI * 2 - Math.PI / 2, r = Math.max(0, row[key] || 0) / max * radius; return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]; }); append(svgElement('polygon', { points: points.map(p => p.join(',')).join(' '), fill: chartColor(j), 'fill-opacity': .12, stroke: chartColor(j), 'data-mark': 'radar' }), `${key}: ${rows.map(row => row[key]).join(', ')}`); });
  } else if (type === 'treemap') {
    treemap(rows.map((row, i) => ({ value: row[numeric], row, index: i })), { width: w, height: h }).forEach(rect => { append(bar({ x: rect.x, y: rect.y, width: Math.max(0, rect.width - 2), height: Math.max(0, rect.height - 2), color: chartColor(rect.index) }), titleFor(rect.row)); if (rect.width > 35) append(dataLabel(String(rect.row[descriptor.x]).slice(0, 14), rect.x + rect.width / 2, rect.y + rect.height / 2)); });
  } else if (type === 'sankey') {
    const layout = flowLayout(descriptor.links || [], { width: w, height: h }); layout.links.forEach(link => append(flowLink({ ...link, color: chartColor(layout.nodes.findIndex(node => node.id === link.source)) }), `${link.source} → ${link.target}: ${link.value}`)); layout.nodes.forEach((node, i) => { append(bar({ ...node, color: chartColor(i) }), `${node.id}: ${node.value}`); append(axisLabel(node.id, node.x < w / 2 ? node.x + 17 : node.x - 5, node.y + Math.max(10, node.height / 2), { 'text-anchor': node.x < w / 2 ? 'start' : 'end' })); });
  } else if (type === 'geo') {
    append(bar({ x: 0, y: 0, width: w, height: h, color: 'var(--subtle)' }));
    for (let longitude = -180; longitude <= 180; longitude += 60) { const [px] = projectGeo(longitude, 0, w, h); append(gridline(px, 0, px, h)); }
    for (let latitude = -60; latitude <= 60; latitude += 30) { const [, py] = projectGeo(0, latitude, w, h); append(gridline(0, py, w, py)); }
    for (const feature of descriptor.geo?.features || []) append(svgElement('path', { d: geoPath(feature.geometry, w, h), fill: 'var(--accent)', opacity: .22, stroke: 'var(--text)', 'stroke-width': .5, 'fill-rule': 'evenodd' }), feature.properties?.name || 'Region');
    const max = Math.max(1, ...values); rows.forEach((row, i) => { if (![row.longitude, row.latitude].every(Number.isFinite)) return; const [px, py] = projectGeo(row.longitude, row.latitude, w, h); append(point({ x: px, y: py, radius: 3 + Math.sqrt(Math.max(0, row[numeric] || 0) / max) * 10, color: chartColor(i) }), titleFor(row)); });
  } else if (type === 'candlestick') {
    rows.forEach((row, i) => { if (![row.open, row.high, row.low, row.close].every(Number.isFinite) || row.high < Math.max(row.open, row.close) || row.low > Math.min(row.open, row.close)) throw new TypeError('Invalid OHLC interval'); append(candle({ x: x(i), open: y(row.open), close: y(row.close), high: y(row.high), low: y(row.low), width: Math.max(2, w / rows.length * .5) }), `${row[descriptor.x]}: open ${row.open}, high ${row.high}, low ${row.low}, close ${row.close}`); });
  }
  if (cartesian && type !== 'scatter' && type !== 'bubble') {
    if (Number.isFinite(descriptor.options.threshold)) marks.append(threshold(y(descriptor.options.threshold), w, `Target ${descriptor.options.threshold}`));
    for (const item of descriptor.options.annotations || []) marks.append(annotation(x(category ? item.index : item.x), y(item.y), String(item.label)));
    chart.dispose = crosshair(chart, { left, top, width: w, height: h, describe: fraction => titleFor(rows[Math.min(rows.length - 1, Math.floor(fraction * rows.length))] || {}) });
  } else chart.dispose = () => {};
  return chart;
}
