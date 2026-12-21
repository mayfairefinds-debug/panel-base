import { RECORD_EXAMPLES } from '../presets/record-examples.js';
import { mount } from './runtime.js';
import { validateManifest, installSnippet } from './manifest.js';
const form = document.querySelector('#builder'), status = document.querySelector('#status'), exportButton = document.querySelector('#export');
let runtime, current;
function manifest() {
  const fields = new FormData(form), type = fields.get('type');
  const label = fields.get('linkLabel'), url = fields.get('linkURL');
  const sample = RECORD_EXAMPLES.find(example => example.id === fields.get('record')); 
  const images = [1,2].filter(index=>fields.get(`imageURL${index}`)).map(index=>({id:`image-${index}`,label:fields.get(`imageLabel${index}`),url:fields.get(`imageURL${index}`)}));
  let record = images.length ? {...(sample?.record || {fields:[],values:{}}),inspection:{images,view:fields.get('imageView')}} : sample?.record;
  if(!fields.get('shareURL')&&['shareTitle','shareText','shareImage','facebookAppId','shareDestination'].some(key=>fields.get(key)))throw new Error('Provide an explicitly public canonical HTTPS URL for sharing');
  if(fields.get('shareURL'))record={...(record||{fields:[],values:{}}),sharing:{url:fields.get('shareURL'),title:fields.get('shareTitle'),text:fields.get('shareText'),image:fields.get('shareImage')||null,destinations:fields.getAll('shareDestination'),facebookAppId:fields.get('facebookAppId')||null}};
  if (Boolean(label) !== Boolean(url)) throw new Error('Provide both link label and URL');
  return validateManifest({ version: 1, theme: fields.get('theme'), features: [{ id: 'information', type, catalogId: 'workspace-panels-3', title: fields.get('title'), text: fields.get('text'), placement: fields.get('placement'), ...(record ? { record } : {}), links: url ? [{ label, url }] : [] }] });
}
form.elements.record.addEventListener('change', () => { const sample = RECORD_EXAMPLES.find(example => example.id === form.elements.record.value); if (sample) { form.elements.title.value = sample.title; form.elements.text.value = 'Fictional supplied data. Display only; no provider, account, or commerce action.'; } });
form.addEventListener('submit', async event => {
  event.preventDefault(); const button = form.querySelector('button'); button.disabled = true;
  try { const next = manifest(); if (runtime) runtime.update(next); else runtime = await mount({ target: document.body, manifest: next }); current = next; exportButton.disabled = false; status.textContent = 'Preview applied. Open the edge tab, or move the floating panel.'; }
  catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});
document.querySelector('#remove').onclick = () => { runtime?.dispose(); runtime = undefined; status.textContent = 'Preview removed.'; };
exportButton.onclick = () => { const url = URL.createObjectURL(new Blob([JSON.stringify(current, null, 2) + '\n'], { type: 'application/json' })); const link = document.createElement('a'); link.href = url; link.download = 'panel-base-manifest.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
document.querySelector('#installation').addEventListener('submit', event => {
  event.preventDefault(); try { document.querySelector('#snippet').value = installSnippet(Object.fromEntries(new FormData(event.currentTarget))); document.querySelector('#copy').disabled = false; } catch (error) { status.textContent = error.message; }
});
document.querySelector('#copy').onclick = async () => { try { await navigator.clipboard.writeText(document.querySelector('#snippet').value); status.textContent = 'Code copied.'; } catch { status.textContent = 'Select the installation code and copy it manually.'; } };
window.addEventListener('pagehide', () => runtime?.dispose(), { once: true });
