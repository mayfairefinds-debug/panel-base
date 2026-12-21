import { publicShare } from './public-share.js';
import { relatedRecords } from './related-records.js';
import { recordComparison } from './record-comparison.js';
import { recordDate } from './record-date.js';
export { recordDate } from './record-date.js';
import { collectionBuilder } from './collection-builder.js';
import { listMatching } from './list-matching.js';
import { imageInspection } from './image-inspection.js';
import { collectionCompletion } from './collection-completion.js';
// Data contract for the existing-value/chart/list recipe. No domain terminology or I/O.
const numeric = new Set(['number', 'currency', 'percent']);
const types = new Set([...numeric, 'text', 'category', 'boolean', 'date']);
export function recordObject(value, keys, name) {
  if (!value || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Object.keys(value).some(key => !keys.includes(key))) throw new TypeError(`Invalid ${name}`);
}
function text(value, name, max = 200, optional = false) {
  if (optional && (value === null || value === undefined)) return null;
  if (typeof value !== 'string' || value.length > max || !value.trim()) throw new TypeError(`Invalid ${name}`);
  return value;
}

function date(value) { if (value === null || value === undefined) return null; if (!recordDate(value)) throw new TypeError('Dates require a valid timestamp with explicit offset'); return value; }
function quantity(value) {
  recordObject(value, ['value', 'label', 'currency', 'unit'], 'quantity');
  const currency = value.currency == null ? null : text(value.currency, 'currency', 3);
  if (currency && !/^[A-Z]{3}$/.test(currency)) throw new TypeError('Invalid currency');
  return { value: Number.isFinite(value.value) ? value.value : null, label: text(value.label, 'quantity label'), currency, unit: text(value.unit, 'unit', 80, true) };
}
function fields(input) {
  if (!Array.isArray(input) || input.length > 24) throw new TypeError('Use at most 24 fields');
  const keys = new Set();
  return input.map(field => {
    recordObject(field, ['key', 'label', 'type', 'currency', 'unit'], 'field');
    const key = text(field.key, 'field key', 64);
    if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(key) || keys.has(key)) throw new TypeError('Invalid or duplicate field key'); keys.add(key);
    if (!types.has(field.type)) throw new TypeError('Unsupported field type');
    const currency = field.currency ?? null;
    if (currency !== null && (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency))) throw new TypeError('Invalid currency');
    if (field.type === 'currency' && !currency) throw new TypeError('Currency fields require explicit currency');
    return { key, label: text(field.label, 'field label'), type: field.type, currency, unit: text(field.unit, 'field unit', 80, true) };
  });
}
function values(input, schema) {
  recordObject(input, schema.map(field => field.key), 'values');
  return Object.fromEntries(schema.map(field => {
    const value = input[field.key];
    const valid = numeric.has(field.type) ? Number.isFinite(value) : field.type === 'boolean' ? typeof value === 'boolean' : field.type === 'date' ? Boolean(recordDate(value)) : typeof value === 'string' && value.length <= 2000;
    return [field.key, valid ? value : null];
  }));
}
export function recordDetails(input) {
  recordObject(input, ['asOf', 'fields', 'values', 'comparison', 'history', 'assessment', 'events', 'variants', 'completion', 'inspection', 'matching', 'builder', 'recordComparison', 'related', 'sharing'], 'record details');
  const schema = fields(input.fields);
  const result = { asOf: date(input.asOf), fields: schema, values: values(input.values, schema) };
  if (input.comparison != null) {
    const value = input.comparison;
    recordObject(value, ['observed', 'reference', 'source', 'asOf', 'stale', 'favorable'], 'comparison');
    if (typeof value.stale !== 'boolean' || ![null, 'up', 'down'].includes(value.favorable ?? null)) throw new TypeError('Supply reference freshness and optional favorable direction');
    result.comparison = { observed: quantity(value.observed), reference: quantity(value.reference), source: text(value.source, 'source', 200, true), asOf: date(value.asOf), stale: value.stale, favorable: value.favorable ?? null };
  }
  if (input.history != null) {
    const history = input.history;
    recordObject(history, ['label', 'rows', 'type', 'currency', 'unit'], 'history');
    if (!['number', 'currency', 'percent'].includes(history.type)) throw new TypeError('Invalid history type');
    const currency = history.currency ?? null;
    if (currency !== null && (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) || history.type === 'currency' && !currency) throw new TypeError('Invalid history currency');
    if (!Array.isArray(history.rows) || history.rows.length > 120) throw new TypeError('Use at most 120 history rows');
    let previous = -Infinity;
    const rows = history.rows.map(row => {
      recordObject(row, ['date', 'value'], 'history row'); const timestamp = date(row.date);
      if (!timestamp || Date.parse(timestamp) < previous) throw new TypeError('History dates must be chronological'); previous = Date.parse(timestamp);
      return { date: timestamp, value: Number.isFinite(row.value) ? row.value : null };
    });
    result.history = { label: text(history.label, 'history label'), type: history.type, currency, unit: text(history.unit, 'history unit', 80, true), rows };
  }
  if (input.assessment != null) {
    const value = input.assessment;
    recordObject(value, ['issuer', 'method', 'result', 'reference', 'date', 'verified', 'url'], 'assessment');
    if (![true, false, null, undefined].includes(value.verified)) throw new TypeError('Invalid assessment verification');
    const url = value.url == null ? null : new URL(text(value.url, 'assessment URL', 2048));
    if (url && (url.protocol !== 'https:' || url.username || url.password)) throw new TypeError('Assessment URL must be HTTPS without credentials');
    result.assessment = { issuer: text(value.issuer, 'issuer', 200, true), method: text(value.method, 'method', 200, true), result: text(value.result, 'assessment result', 200, true), reference: text(value.reference, 'assessment reference', 200, true), date: date(value.date), verified: value.verified ?? null, url: url?.href ?? null };
  }
  if (input.events != null) {
    if (!Array.isArray(input.events) || input.events.length > 24) throw new TypeError('Use at most 24 events');
    result.events = input.events.map(event => {
      recordObject(event, ['label', 'start', 'end', 'timeZone', 'status'], 'event');
      const timeZone = text(event.timeZone, 'time zone', 80); new Intl.DateTimeFormat('en-US', { timeZone });
      const start = date(event.start), end = date(event.end);
      if (end && (!start || Date.parse(end) < Date.parse(start))) throw new TypeError('Event end precedes start');
      if (!['scheduled', 'cancelled', 'unknown'].includes(event.status)) throw new TypeError('Invalid event status');
      return { label: text(event.label, 'event label'), start, end, timeZone, status: event.status };
    });
  }
  if (input.related != null) result.related = relatedRecords(input.related);
  if (input.sharing != null) result.sharing = publicShare(input.sharing);
  if (input.recordComparison != null) result.recordComparison = recordComparison(input.recordComparison);
  if (input.builder != null) result.builder = collectionBuilder(input.builder);
  if (input.matching != null) result.matching = listMatching(input.matching);
  if (input.inspection != null) result.inspection = imageInspection(input.inspection);
  if (input.completion != null) {
    const completion = input.completion;
    recordObject(completion, ['label', 'mode', 'targets', 'present'], 'completion');
    // The shared pure function owns identity, quantity and bound validation.
    collectionCompletion(completion);
    const copy = entries => entries.map(entry => typeof entry === 'string' ? entry : { id: entry.id, quantity: entry.quantity });
    result.completion = { label: text(completion.label, 'completion label'), mode: completion.mode ?? 'unique', targets: copy(completion.targets ?? []), present: copy(completion.present ?? []) };
  }
  if (input.variants != null) {
    const variants = input.variants; recordObject(variants, ['fields', 'rows'], 'variants');
    const schema = fields(variants.fields), ids = new Set();
    if (!Array.isArray(variants.rows) || variants.rows.length > 24) throw new TypeError('Use at most 24 options');
    const rows = variants.rows.map(row => {
      recordObject(row, ['id', 'values', 'available'], 'variant'); const id = text(row.id, 'source option id');
      if (ids.has(id) || ![true, false, null].includes(row.available)) throw new TypeError('Duplicate option or invalid availability'); ids.add(id);
      return { id, available: row.available, values: values(row.values, schema) };
    });
    result.variants = { fields: schema, rows };
  }
  return result;
}
