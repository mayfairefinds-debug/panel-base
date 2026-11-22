import { compareRates } from '../core/statistics.js';
const fields = [{ key: 'label', label: 'Stage', type: 'category' }, { key: 'value', label: 'Count', type: 'number' }];
const chart = (type, labels, values, title, extra = {}) => ({ atom: 'chart', type, descriptor: { title, fields, x: 'label', y: ['value'], rows: labels.map((label, i) => ({ label, value: values[i] })), ...extra } });
const ab = compareRates({ successes: 180, trials: 2000 }, { successes: 225, trials: 2050 });
/** Pure configuration only. No business-specific elements, DOM or services. */
export const BUSINESS_PRESETS = Object.freeze([
  { id: 'campaign', title: 'Campaign status chip', atom: 'status', label: 'Active', live: true },
  { id: 'budget', title: 'Budget bar with pacing marker', atom: 'measure', value: 6400, options: { kind: 'bullet', max: 10000, target: 7000, label: 'Budget pacing' } },
  { id: 'efficiency', title: 'ROAS, CTR, CPC, CPA tiles', atom: 'group', children: [{ atom: 'stat', value: 3.4, label: 'ROAS' }, { atom: 'stat', value: .031, label: 'CTR', type: 'percent' }, { atom: 'stat', value: .82, label: 'CPC', type: 'currency' }, { atom: 'stat', value: 18.6, label: 'CPA', type: 'currency' }] },
  { id: 'audience', title: 'Audience pyramid', ...chart('funnel', ['Reach', 'Interested', 'Engaged'], [12000, 6500, 2100], 'Audience') },
  { id: 'regions', title: 'Impressions by region map', ...chart('geo', ['West', 'Central', 'East'], [4200, 3100, 5700], 'Regional impressions'), descriptor: { title: 'Regional impressions (sample coordinates)', rows: [{ region: 'West', longitude: -122, latitude: 38, impressions: 4200 }, { region: 'Central', longitude: -97, latitude: 38, impressions: 3100 }, { region: 'East', longitude: -74, latitude: 41, impressions: 5700 }], x: 'region', y: ['impressions'] } },
  { id: 'conversion', title: 'Conversion funnel', ...chart('funnel', ['Visitors', 'Cart', 'Checkout', 'Paid'], [8200, 2400, 1200, 850], 'Conversion') },
  { id: 'ab', title: 'A/B test with confidence', atom: 'group', children: [{ atom: 'keyValue', label: 'A conversion', value: ab.rateA, type: 'percent' }, { atom: 'keyValue', label: 'B conversion', value: ab.rateB, type: 'percent' }, { atom: 'keyValue', label: 'Difference', value: ab.difference, type: 'percent' }, { atom: 'text', value: `95% interval: ${(ab.low * 100).toFixed(2)} to ${(ab.high * 100).toFixed(2)} percentage points. ${ab.method}.` }] },
  { id: 'creative', title: 'Ad creative preview frames', atom: 'gallery', items: [{ label: 'Square creative · add your image' }, { label: 'Portrait creative · add your image' }] },
  { id: 'platforms', title: 'Platform icons', atom: 'group', children: [{ atom: 'chip', label: 'Search ◇' }, { atom: 'chip', label: 'Social ○' }, { atom: 'chip', label: 'Video ▷' }] },
  { id: 'flight', title: 'Flight-date timeline', atom: 'timelineBar', items: [{ label: 'Awareness', start: '2026-11-01', end: '2026-11-20' }, { label: 'Retargeting', start: '2026-11-12', end: '2026-11-30' }] },
  { id: 'goal', title: 'Goal tracker with forecast line', ...chart('line', ['Now', 'Week 1', 'Week 2', 'Forecast'], [42, 58, 73, 94], 'Goal forecast', { options: { threshold: 100, annotations: [{ index: 3, y: 94, label: 'Illustrative forecast' }] } }) },
  { id: 'leaderboard', title: 'Leaderboard', atom: 'rank', items: [{ label: 'River', value: 82, change: 2 }, { label: 'Alex', value: 74, change: -1 }, { label: 'Sam', value: 68, change: 0 }] },
  { id: 'anomaly', title: 'Anomaly alert', atom: 'banner', value: 'Spend up 40% against the previous equal period (sample).', tone: 'warning' },
  { id: 'pipeline', title: 'Pipeline stages', atom: 'kanban', lanes: ['Lead', 'Qualified', 'Won'], items: [{ id: 'a', label: 'North studio', lane: 'Lead' }, { id: 'b', label: 'River lab', lane: 'Qualified' }] },
  { id: 'revenue', title: 'Invoice or revenue tile', atom: 'stat', value: 28450, label: 'Revenue · demo', type: 'currency' },
  { id: 'task', title: 'Task and owner row', atom: 'group', children: [{ atom: 'status', label: 'Review prototype', tone: 'warning' }, { atom: 'avatar', name: 'Alex River' }] },
  { id: 'report', title: 'Report export and share', ...chart('bar', ['North', 'South', 'West'], [1450, 1890, 1620], 'Regional report'), shell: true },
].map(preset => Object.freeze(preset)));
