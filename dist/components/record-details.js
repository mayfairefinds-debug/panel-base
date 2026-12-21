import { createPublicShare } from './public-share.js';
import { createRelatedRecords } from './related-records.js';
import { createRecordComparison } from './record-comparison.js';
import { createCollectionBuilder } from './collection-builder.js';
import { createListMatcher } from './list-matcher.js';
import { createImageInspector } from './image-inspector.js';
import { collectionCompletion } from '../core/collection-completion.js';
import { measure } from '../display/measures.js';
import { recordDetails } from '../core/record-details.js';
import { compareReference } from '../core/reference-comparison.js';
import { dataDescriptor } from '../core/descriptor.js';
import { relativeTime } from '../core/format.js';
import { element, link } from '../atoms/ui.js';
import { keyValue, stat, delta, status } from '../display/values.js';
import { list, table } from '../display/collections.js';
import { renderChart } from '../charts/render.js';

/** A recipe of existing display primitives; supplied records remain source-owned. */
export function createRecordDetails(source) {
  const record = recordDetails(source), disposers = [];
  const root = element('section', { 'data-record-details': '', 'aria-label': 'Supplied record details', style: {padding:'var(--space,10px)',minWidth:'0',maxWidth:'100%',overflowWrap:'anywhere'} });
  const heading = label => element('h3', {}, label);
  const field = (schema, values) => keyValue(schema.unit ? `${schema.label} (${schema.unit})` : schema.label, values[schema.key], schema);
  const timestamp = value => value || 'Unknown';
  root.append(keyValue('Snapshot as of', timestamp(record.asOf)), heading('Attributes'), list(record.fields, schema => field(schema, record.values)));
  if (record.inspection) {const inspector=createImageInspector(record.inspection);root.append(heading('Image inspection'),inspector);disposers.push(()=>inspector.dispose());}
  if (record.matching) { const matcher = createListMatcher(record.matching); root.append(heading('List matching'), matcher); disposers.push(() => matcher.dispose()); }
  if (record.comparison) {
    const c = record.comparison, result = compareReference(c.observed, c.reference);
    const quantity = sample => stat(sample.value, { label: sample.label, type: sample.currency ? 'currency' : 'number', currency: sample.currency || undefined });
    root.append(heading('Reference comparison'), quantity(c.observed), quantity(c.reference));
    for (const sample of [c.observed, c.reference]) if (sample.unit) root.append(keyValue(`${sample.label} unit`, sample.unit));
    root.append(keyValue('Reference source', c.source || 'Unknown'), keyValue('Reference as of', timestamp(c.asOf)), status(c.stale ? 'Reference marked stale by source' : 'Reference freshness is source-supplied', { tone: 'neutral' }));
    if (result.available) {
      root.append(keyValue('Signed difference', result.difference, { type: c.observed.currency ? 'currency' : 'number', currency: c.observed.currency || undefined, signDisplay: 'always' }));
      if (result.ratio === null) root.append(keyValue('Relative difference', null), element('p', {}, result.reason));
      else root.append(c.favorable ? delta(result.ratio, { label: 'Relative difference', favorable: c.favorable }) : keyValue('Relative difference', result.ratio, { type: 'percent', signDisplay: 'always' }));
    } else root.append(status('Comparison unavailable', { tone: 'neutral' }), element('p', {}, result.reason));
  }
  if (record.history) {
    const h = record.history;
    const descriptor = dataDescriptor({ id: 'record-history', title: h.label, rows: h.rows, fields: [{ key: 'date', label: 'Timestamp (original offset)', type: 'date' }, { key: 'value', label: h.label, type: h.type, currency: h.currency || undefined }], x: 'date', y: ['value'] });
    root.append(heading(h.label), keyValue('History unit', h.currency || h.unit || 'Unspecified'));
    if (h.rows.some(row => row.value !== null)) { const chart = renderChart(descriptor, { type: 'line' }); root.append(chart); disposers.push(() => chart.dispose?.()); }
    else root.append(element('p', {}, 'No numeric samples'));
    // Keep exact timestamps visible; date-only table formatting would hide intervals.
    const tableDescriptor = { ...descriptor, fields: descriptor.fields.map(f => f.key === 'date' ? { ...f, type: 'text' } : f) };
    root.append(element('details', {}, [element('summary', {}, 'Dated samples (including missing values)'), table(tableDescriptor)]));
  }
  if (record.completion) {
    const c = record.completion, result = collectionCompletion(c);
    const section = element('section', { 'data-record-completion': '', 'aria-label': c.label }, [heading(c.label), element('p', {}, 'Coverage uses only the supplied target and present lists.'), keyValue('Completion mode', result.mode === 'unique' ? 'Unique IDs' : 'Quantities')]);
    if (result.ratio === null) section.append(status('No target defined', { tone: 'neutral' }));
    else section.append(measure(result.completed, { max: result.total, label: c.label }), keyValue('Completion', result.ratio, { type: 'percent' }));
    const items = (label, entries) => element('details', {}, [element('summary', {}, `${label} (${entries.length})`), entries.length ? list(entries, entry => typeof entry === 'string' ? entry : keyValue(entry.id, entry.quantity, { type: 'number' })) : element('p', {}, 'None')]);
    section.append(items('Missing items', result.missing), items('Unrelated items', result.unrelated), items('Surplus items', result.surplus), items('Repeated target IDs', result.duplicates.targets), items('Repeated present IDs', result.duplicates.present));
    root.append(section);
  }
  if (record.variants) {
    root.append(heading('Source options'), element('p', {}, 'Read-only comparison. Select or purchase through the host website.'), list(record.variants.rows, row => element('section', {}, [keyValue('Source option ID', row.id), ...record.variants.fields.map(schema => field(schema, row.values)), keyValue('Availability', row.available === null ? 'Unknown' : row.available ? 'Available' : 'Unavailable')])));
  }
  if (record.assessment) {
    const a = record.assessment;
    root.append(heading('Assessment / evidence'), ...[['Issuer', a.issuer], ['Method', a.method], ['Result', a.result], ['Reference', a.reference], ['Date', a.date]].map(([label, value]) => keyValue(label, value || 'Unknown')), keyValue('Verification', a.verified === null ? 'Unknown' : a.verified ? 'Verified according to supplied source' : 'Unverified'));
    if (a.url) root.append(link('Source evidence', a.url, { target: '_blank' }));
  }
  if (record.events) {
    root.append(heading('Events'), list(record.events, event => {
      const formatted = value => value ? `${new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: event.timeZone }).format(new Date(value))} (${event.timeZone})` : 'Unknown';
      const relative = event.status === 'cancelled' ? 'Cancelled' : event.start && record.asOf ? `${Date.parse(event.start) <= Date.parse(record.asOf) ? 'Started' : 'Upcoming'} · ${relativeTime(event.start, { now: Date.parse(record.asOf) })} at snapshot` : 'Timing unknown';
      return element('section', {}, [element('strong', {}, event.label), keyValue('Status', event.status), keyValue('Start', formatted(event.start)), keyValue('End', formatted(event.end)), keyValue('Timing', relative)]);
    }));
  }
  if (record.builder) { const builder=createCollectionBuilder(record.builder); root.append(heading('Collection builder'),builder);disposers.push(()=>builder.dispose()); }
  if (record.recordComparison) { const comparison=createRecordComparison(record.recordComparison); root.append(heading('Mapped record comparison'),comparison);disposers.push(()=>comparison.dispose()); }
  if (record.related) { const related=createRelatedRecords(record.related); root.append(heading('Supplied related records'),related);disposers.push(()=>related.dispose()); }
  if (record.sharing) { const sharing=createPublicShare(record.sharing);root.append(sharing);disposers.push(()=>sharing.dispose()); }
  root.dispose = () => { disposers.splice(0).forEach(dispose => dispose()); };
  return root;
}
