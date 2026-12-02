import { clamp } from './scales.js';
const TAU = Math.PI * 2;
export function arcPath(cx, cy, outer, inner, start, end) {
  if (![cx, cy, outer, inner, start, end].every(Number.isFinite) || outer <= 0 || inner < 0 || inner >= outer || end < start) throw new TypeError('Invalid arc');
  // Two arcs for a full circle avoid the coincident-endpoint SVG special case.
  if (end - start >= TAU - 1e-7) { const half = start + Math.PI; return `${arcPath(cx, cy, outer, inner, start, half)} ${arcPath(cx, cy, outer, inner, half, start + TAU - 1e-8)}`; }
  const point = (r, angle) => [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r].join(',');
  const large = end - start > Math.PI ? 1 : 0;
  return `M${point(outer, start)} A${outer},${outer} 0 ${large} 1 ${point(outer, end)} ${inner ? `L${point(inner, end)} A${inner},${inner} 0 ${large} 0 ${point(inner, start)}` : `L${cx},${cy}`} Z`;
}
export function pieSlices(values) {
  if (values.some(value => !Number.isFinite(value) || value < 0)) throw new TypeError('Pie values must be finite and nonnegative');
  const total = values.reduce((sum, value) => sum + value, 0); let angle = -Math.PI / 2;
  return values.map(value => { const start = angle; angle += total ? value / total * TAU : 0; return { value, start, end: angle }; });
}
/** Original slice-and-dice layout. Stable input order, area proportional to weight. */
export function treemap(items, { x = 0, y = 0, width = 400, height = 200 } = {}) {
  if (items.some(item => !Number.isFinite(item.value) || item.value < 0)) throw new TypeError('Treemap needs nonnegative weights');
  const total = items.reduce((sum, item) => sum + item.value, 0); let offset = 0;
  return items.map(item => { const fraction = total ? item.value / total : 0, size = (width >= height ? width : height) * fraction; const rectangle = { ...item, x: x + (width >= height ? offset : 0), y: y + (width < height ? offset : 0), width: width >= height ? size : width, height: width < height ? size : height }; offset += size; return rectangle; });
}
/** Acyclic weighted flow graph. Rejects cycles instead of silently dropping links. */
export function flowLayout(links, { width = 400, height = 220, nodeWidth = 12, gap = 10 } = {}) {
  const nodes = new Map();
  for (const link of links) {
    if (typeof link.source !== 'string' || typeof link.target !== 'string' || !Number.isFinite(link.value) || link.value < 0) throw new TypeError('Invalid flow link');
    for (const id of [link.source, link.target]) if (!nodes.has(id)) nodes.set(id, { id, in: [], out: [], depth: 0 });
    nodes.get(link.source).out.push(link); nodes.get(link.target).in.push(link);
  }
  const indegree = new Map([...nodes].map(([id, node]) => [id, node.in.length])), queue = [...nodes.values()].filter(node => !node.in.length); let visited = 0;
  while (queue.length) { const node = queue.shift(); visited++; for (const link of node.out) { const target = nodes.get(link.target); target.depth = Math.max(target.depth, node.depth + 1); indegree.set(target.id, indegree.get(target.id) - 1); if (!indegree.get(target.id)) queue.push(target); } }
  if (visited !== nodes.size) throw new TypeError('Flow graph contains a cycle');
  const columns = Map.groupBy([...nodes.values()], node => node.depth), maxDepth = Math.max(1, ...columns.keys());
  for (const column of columns.values()) { for (const node of column) node.value = Math.max(node.in.reduce((n, link) => n + link.value, 0), node.out.reduce((n, link) => n + link.value, 0)); }
  const factor = Math.min(...[...columns.values()].map(column => Math.max(0, height - (column.length - 1) * gap) / Math.max(1, column.reduce((n, node) => n + node.value, 0))), height);
  for (const [depth, column] of columns) { let y = 0; for (const node of column) { Object.assign(node, { x: depth / maxDepth * (width - nodeWidth), y, width: nodeWidth, height: node.value * factor, inOffset: 0, outOffset: 0 }); y += node.height + gap; } }
  const paths = links.map(link => { const source = nodes.get(link.source), target = nodes.get(link.target), thickness = link.value * factor, x1 = source.x + nodeWidth, x2 = target.x, y1 = source.y + source.outOffset + thickness / 2, y2 = target.y + target.inOffset + thickness / 2; source.outOffset += thickness; target.inOffset += thickness; return { ...link, thickness, path: `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}` }; });
  return { nodes: [...nodes.values()], links: paths };
}
export function projectGeo(longitude, latitude, width = 400, height = 200) {
  if (![longitude, latitude].every(Number.isFinite)) throw new TypeError('Invalid coordinates');
  return [(clamp(longitude, -180, 180) + 180) / 360 * width, (90 - clamp(latitude, -90, 90)) / 180 * height];
}
export function geoPath(geometry, width, height) {
  const ring = points => points.map(([lon, lat], i) => `${i ? 'L' : 'M'}${projectGeo(lon, lat, width, height).join(',')}`).join(' ') + ' Z';
  if (geometry.type === 'Polygon') return geometry.coordinates.map(ring).join(' ');
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.flatMap(polygon => polygon.map(ring)).join(' ');
  throw new TypeError('Geo regions must be Polygon or MultiPolygon');
}

/** Bounded row-major grid geometry, independent of camera/panel coordinates.
 * Integer endpoints inside the grid; both endpoints included; output unique.
 * Grid safety bound is 4096 cells, shared by existing local world frames.
 */
export function gridCells(width, height, {tool, start, end = start, cells, maxCells = 4096} = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || !Number.isInteger(maxCells) || maxCells < 1 || maxCells > 65536 || width * height > maxCells) throw new TypeError('Invalid grid bounds');
  const point = p => p && Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < width && p.y < height;
  if (!point(start) || !point(end)) throw new TypeError('Grid endpoint outside bounds');
  const indices = new Set(), add = (x,y) => { if (x >= 0 && y >= 0 && x < width && y < height) indices.add(y * width + x); };
  if (tool === 'line') {
    // Canonical direction makes tie choices identical for reversed endpoints.
    let a = start, b = end;
    if (a.y * width + a.x > b.y * width + b.x) [a,b] = [b,a];
    let x = a.x, y = a.y, dx = Math.abs(b.x-x), dy = Math.abs(b.y-y), error = dx-dy;
    const sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1;
    for (;;) { add(x,y); if (x === b.x && y === b.y) break; const twice = error*2; if (twice > -dy) {error -= dy; x += sx;} if (twice < dx) {error += dx; y += sy;} }
  } else if (tool === 'rectangle') {
    for (let y = Math.min(start.y,end.y); y <= Math.max(start.y,end.y); y++) for (let x = Math.min(start.x,end.x); x <= Math.max(start.x,end.x); x++) add(x,y);
  } else if (tool === 'fill') {
    if (!Array.isArray(cells) || cells.length !== width * height || Object.keys(cells).length !== cells.length) throw new TypeError('Complete grid cells required');
    const original = cells[start.y * width + start.x], pending = [start.y * width + start.x];
    while (pending.length) {
      const i = pending.pop(); if (indices.has(i) || cells[i] !== original) continue;
      indices.add(i); const x = i % width, y = Math.floor(i / width);
      if (x > 0) pending.push(i-1); if (x+1 < width) pending.push(i+1); if (y > 0) pending.push(i-width); if (y+1 < height) pending.push(i+width);
    }
  } else throw new TypeError('Unknown grid tool');
  return [...indices];
}
