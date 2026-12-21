import { flyoutPlacement } from '../core/panel-geometry.js';
import { recordDetails } from '../core/record-details.js';
import { CHECKLIST } from '../checklist.js';

export const MANIFEST_VERSION = 1;
// Install policy references the canonical catalog; it does not duplicate its entries.
export const INSTALLABLE = Object.freeze([
  Object.freeze({ type: 'panel', catalogId: 'workspace-panels-3' }),
  Object.freeze({ type: 'flyout', catalogId: 'workspace-panels-3' }),
]);
export const MAX_MANIFEST_BYTES = 32768;
const placements = ['floating', 'left', 'right', 'top', 'bottom'];
function object(value, keys, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new TypeError(`${name} must be an object`);
  if (Object.keys(value).some(key => !keys.includes(key))) throw new TypeError(`Unknown ${name} field`);
}
function text(value, name, max, empty = false) {
  if (typeof value !== 'string' || value.length > max || (!empty && !value.trim())) throw new TypeError(`Invalid ${name}`);
  return value;
}
export function publicURL(value, { local = false } = {}) {
  text(value, 'URL', 2048);
  const url = new URL(value);
  if (url.username || url.password || !(url.protocol === 'https:' || local && url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) throw new TypeError('Use an absolute HTTPS URL without credentials');
  return url.href;
}
export function validateManifest(input) {
  if (typeof input === 'string') {
    if (new TextEncoder().encode(input).length > MAX_MANIFEST_BYTES) throw new TypeError('Manifest too large');
    input = JSON.parse(input);
  }
  object(input, ['version', 'theme', 'features'], 'manifest');
  if (input.version !== MANIFEST_VERSION) throw new TypeError('Unsupported manifest version');
  const theme = input.theme ?? 'light';
  if (!['light', 'graphite', 'midnight'].includes(theme)) throw new TypeError('Unknown theme');
  if (!Array.isArray(input.features) || input.features.length < 1 || input.features.length > 8) throw new TypeError('Choose 1–8 features');
  const ids = new Set();
  const features = input.features.map(feature => {
    object(feature, ['id', 'type', 'catalogId', 'title', 'text', 'links', 'placement', 'record', 'owner'], 'feature');
    const id = text(feature.id, 'feature id', 64);
    if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(id) || ids.has(id)) throw new TypeError('Invalid or duplicate feature id');
    ids.add(id);
    if (!INSTALLABLE.some(entry => entry.type === feature.type && entry.catalogId === feature.catalogId) || !CHECKLIST.some(entry => entry.id === feature.catalogId)) throw new TypeError('Capability is not installable');
    if (!placements.includes(feature.placement) || (feature.type === 'flyout' && feature.placement === 'floating')) throw new TypeError('Invalid placement');
    const title = text(feature.title, 'title', 100), content = text(feature.text, 'text', 8000, true);
    const links = feature.links ?? [];
    if (!Array.isArray(links) || links.length > 12) throw new TypeError('Too many links');
    let owner;
    if(feature.owner!==undefined){
      object(feature.owner,['featureId','direction','span','align','offset','depth'],'flyout owner');
      if(feature.type!=='flyout')throw new TypeError('Only flyouts have panel owners');
      const {featureId,...options}=feature.owner,checked=flyoutPlacement({...options,edge:feature.placement});
      const {edge,...dimensions}=checked;owner={featureId:text(featureId,'owner feature ID',64),...dimensions};
    }
    return { ...(owner?{owner}:{}), id, type: feature.type, catalogId: feature.catalogId, title, text: content, placement: feature.placement,
      ...(feature.record === undefined ? {} : { record: recordDetails(feature.record) }),
      links: links.map(link => { object(link, ['label', 'url'], 'link'); return { label: text(link.label, 'link label', 100), url: publicURL(link.url) }; }) };
  });
  const byId=new Map(features.map(feature=>[feature.id,feature]));
  for(const feature of features){
    const seen=new Set([feature.id]);
    for(let owner=feature.owner;owner;owner=byId.get(owner.featureId)?.owner){
      if(!byId.has(owner.featureId)||seen.has(owner.featureId))throw new TypeError('Unknown or circular flyout owner');
      seen.add(owner.featureId);
    }
  }
  const result = { version: MANIFEST_VERSION, theme, features };
  if (new TextEncoder().encode(JSON.stringify(result)).length > MAX_MANIFEST_BYTES) throw new TypeError('Manifest too large');
  return result;
}
export function installSnippet({ loaderURL, manifestURL }) {
  const loader = publicURL(loaderURL), config = publicURL(manifestURL);
  const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  return `<script type="module" src="${escape(loader)}" data-panel-base-config="${escape(config)}"></script>`;
}
