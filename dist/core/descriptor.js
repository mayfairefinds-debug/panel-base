const TYPES = new Set(['number', 'currency', 'percent', 'date', 'boolean', 'category', 'text', 'image', 'series']);
export function inferType(values) {
  const present = values.filter(value => value !== null && value !== undefined && value !== '');
  if (!present.length) return 'text';
  if (present.every(value => typeof value === 'boolean')) return 'boolean';
  if (present.every(value => typeof value === 'number' && Number.isFinite(value))) return 'number';
  if (present.every(value => value instanceof Date || (typeof value === 'string' && /^\d{4}-\d\d-\d\d(?:T.*)?$/.test(value) && Number.isFinite(Date.parse(value))))) return 'date';
  if (present.every(value => Array.isArray(value) && value.every(Number.isFinite))) return 'series';
  return new Set(present.map(String)).size <= Math.min(12, Math.ceil(present.length / 2)) ? 'category' : 'text';
}
/** Stable IDs and explicit roles preserve state when views change. */
export function dataDescriptor({ id = 'data', title = 'Data', rows = [], fields, x, y, series, state = 'ready', error = '', geo, links, options = {} } = {}) {
  if (!Array.isArray(rows) || !rows.every(row => row && typeof row === 'object' && !Array.isArray(row))) throw new TypeError('Rows must be records');
  if (fields !== undefined && !Array.isArray(fields)) throw new TypeError('Fields must be an array');
  if (links !== undefined && (!Array.isArray(links) || links.some(link => !link || typeof link.source !== 'string' || typeof link.target !== 'string' || !Number.isFinite(link.value) || link.value < 0))) throw new TypeError('Invalid flow links');
  if (geo !== undefined && (geo?.type !== 'FeatureCollection' || !Array.isArray(geo.features))) throw new TypeError('Geo must be a GeoJSON FeatureCollection');
  const keys = [...new Set(rows.flatMap(Object.keys))];
  const schema = (fields || keys.map(key => ({ key, label: key, type: inferType(rows.map(row => row[key])) }))).map(field => {
    if (!field || typeof field.key !== 'string' || !TYPES.has(field.type || 'text')) throw new TypeError('Invalid field descriptor');
    return copyData({ ...field, label: String(field.label ?? field.key), type: field.type || 'text' });
  });
  if (new Set(schema.map(field => field.key)).size !== schema.length) throw new TypeError('Duplicate field key');
  if (!['ready', 'loading', 'error', 'missing'].includes(state)) throw new TypeError('Invalid data state');
  const keySet = new Set(schema.map(field => field.key));
  const chosenX = x ?? schema.find(field => ['date', 'category', 'text'].includes(field.type))?.key ?? schema[0]?.key;
  const chosenY = y ?? schema.filter(field => ['number', 'currency', 'percent'].includes(field.type)).map(field => field.key);
  const ys = Array.isArray(chosenY) ? chosenY : [chosenY].filter(Boolean);
  if ([chosenX, series, ...ys].filter(Boolean).some(key => !keySet.has(key))) throw new TypeError('Role references an unknown field');
  return Object.freeze({ id: String(id), title: String(title), rows: Object.freeze(rows.map(row => copyData(row))), fields: Object.freeze(schema), x: chosenX, y: Object.freeze(ys), series, state, error: String(error), geo: geo && copyData(geo), links: links && copyData(links), options: copyData(options) });
}
function copyData(value, seen = new WeakSet(), depth = 0) {
  if (depth > 32) throw new TypeError('Data nesting exceeds 32 levels');
  if (value instanceof Date) return value.toISOString();
  if (['function', 'symbol', 'bigint'].includes(typeof value)) throw new TypeError('Descriptors contain data only');
  if (!value || typeof value !== 'object') return value;
  if (seen.has(value)) throw new TypeError('Descriptors cannot contain cycles');
  if (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new TypeError('Descriptor objects must be plain records');
  seen.add(value);
  const copied = Array.isArray(value) ? value.map(item => copyData(item, seen, depth + 1)) : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copyData(item, seen, depth + 1)]));
  seen.delete(value); return Object.freeze(copied);
}
export function validCharts(descriptor) {
  const numeric = descriptor.fields.filter(field => ['number', 'currency', 'percent'].includes(field.type));
  const charts = [];
  if (descriptor.y.some(key => numeric.some(field => field.key === key))) {
    charts.push('line', 'area', 'bar', 'grouped-bar', 'stacked-bar', 'heatmap');
    if (descriptor.rows.every(row => descriptor.y.every(key => row[key] == null || Number.isFinite(row[key]) && row[key] >= 0))) charts.push('donut', 'pie', 'funnel', 'radar', 'treemap');
  }
  if (numeric.length >= 2) charts.push('scatter', 'bubble');
  if (descriptor.links?.length) charts.push('sankey');
  if (descriptor.geo || descriptor.fields.some(field => field.key === 'latitude') && descriptor.fields.some(field => field.key === 'longitude')) charts.push('geo');
  if (['open', 'high', 'low', 'close'].every(key => descriptor.fields.some(field => field.key === key))) charts.push('candlestick');
  return charts;
}
export function autoAtom(field) { return ({ number: 'value', currency: 'value', percent: 'meter', date: 'date', boolean: 'status', category: 'chip', image: 'image', series: 'sparkline' })[field.type] || 'text'; }
