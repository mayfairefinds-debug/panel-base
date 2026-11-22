import { intakeOptions, inventoryOptions } from './src/intake-options.js';
import { showPreferences } from './src/show-plan.mjs';
import { branding } from './src/branding.js';
import { panelNames } from './src/overlay-registry.mjs';
import { marketplaceSettings } from '../marketplace-policy.js';
import { whatnotDefaults } from '../whatnot-defaults.js';
const pair = (values, convert, fallback) => [0, 1, 2].map(i => convert(Array.isArray(values) ? values[i] : undefined) ?? fallback);
const flyoutNames = panelNames;
const flyoutPages = ['dashboard', 'intake', 'queue', 'inventory', 'shows', 'studio', 'social', 'adventure', 'admin'];
function flyoutLayout(values = {}) {
  const source = values && typeof values === 'object' ? values : {};
  const cleanEntry = (entry, fallback) => ({
    visible: entry?.visible !== false,
    side: entry?.side === 'bottom' || entry?.edge === 'bottom' ? 'bottom' : entry?.side === 'left' ? 'left' : 'right',
    edge: entry?.edge === 'bottom' ? 'bottom' : 'top',
    offset: Number.isFinite(Number(entry?.offset)) ? Math.min(90, Math.max(0, Number(entry.offset))) : fallback,
    order: Number.isInteger(Number(entry?.order)) ? Math.max(0, Math.min(20, Number(entry.order))) : 0,
  });
  const defaults = {};
  for (const name of flyoutNames) defaults[name] = cleanEntry(source.defaults?.[name], name === 'recent' ? 70 : 12);
  const pages = {};
  for (const page of flyoutPages) {
    const pageSource = source.pages?.[page];
    if (!pageSource || typeof pageSource !== 'object') continue;
    pages[page] = {};
    for (const name of flyoutNames) if (pageSource[name]) pages[page][name] = cleanEntry(pageSource[name], defaults[name].offset);
  }
  return { defaults, pages };
}
export function preferences(values = {}) {
  const source = values && typeof values === 'object' ? values : {};
  const defaults = source.defaults || {};
  return {
    whatnot: whatnotDefaults(source.whatnot),
    marketplaces: marketplaceSettings(source.marketplaces),
    review: { showAccuracyFeedback: source.review?.showAccuracyFeedback !== false },
    progress: { goal: Number.isInteger(source.progress?.goal) ? Math.max(0, Math.min(100, source.progress.goal)) : 5, celebrate: source.progress?.celebrate !== false },
    branding: branding(source.branding),
    shows: showPreferences(source.shows),
    intake: intakeOptions(source.intake), inventory: inventoryOptions(source.inventory),
    updatedAt: Number.isSafeInteger(source.updatedAt) && source.updatedAt >= 0 ? source.updatedAt : 0,
    cameraQuality:['auto','detail','balanced','hub'].includes(source.cameraQuality)?source.cameraQuality:'auto',
    cameraIds: pair(source.cameraIds, v => typeof v === 'string' ? v.slice(0, 500) : '', ''),
    zoom: pair(source.zoom, v => Number.isFinite(Number(v)) ? Math.min(4, Math.max(1, Math.round(Number(v) * 10) / 10)) : 1, 1),
    defaults: {
      cost: /^\d{1,8}(\.\d{1,2})?$/.test(String(defaults.cost ?? '')) ? String(defaults.cost) : '',
      quantity: Number.isInteger(Number(defaults.quantity)) && Number(defaults.quantity) >= 1 && Number(defaults.quantity) <= 1000000 ? String(defaults.quantity) : '1',
      bin: typeof defaults.bin === 'string' ? defaults.bin.slice(0, 120) : '',
    },
    flyouts: { trigger: source.flyouts?.trigger === 'click' ? 'click' : 'hover', behavior: source.flyouts?.behavior === 'stay' ? 'stay' : 'auto', delay: Number.isFinite(Number(source.flyouts?.delay)) ? Math.min(60, Math.max(0, Number(source.flyouts.delay))) : 3 },
    flyoutLayout: flyoutLayout(source.flyoutLayout),
    page: ['dashboard', 'intake', 'queue', 'inventory', 'shows', 'studio', 'social', 'adventure'].includes(source.page) ? source.page : 'intake',
    filter: ['all', 'ready', 'working'].includes(source.filter) ? source.filter : 'all',
  };
}
