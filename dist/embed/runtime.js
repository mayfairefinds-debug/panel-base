import { validateManifest } from './manifest.js';
import { createHost } from './host.js';
const registration = Symbol.for('panel-base.embed.registration');
const tags = ['base-panel', 'base-tab', 'base-icon', 'base-summary', 'base-preview'];
let dependencies;
async function loadDependencies() {
  if (!dependencies) dependencies = (async () => {
    for (const tag of tags) {
      const existing = customElements.get(tag);
      if (existing && existing[registration] !== '0.7.0') throw new Error(`Conflicting custom element: ${tag}`);
    }
    const [panels, workspace, foundation, records] = await Promise.all([
      import('../components/panels.js'), import('../components/workspace.js'), import('../platform/foundation.js'), import('../components/record-details.js'),
    ]);
    for (const tag of tags) Object.defineProperty(customElements.get(tag), registration, { value: '0.7.0', configurable: true });
    return { BasePanel: panels.BasePanel, PanelWorkspace: workspace.PanelWorkspace, ThemeProvider: foundation.ThemeProvider, createRecordDetails: records.createRecordDetails };
  })().catch(error => { dependencies = undefined; throw error; });
  return dependencies;
}
function makePanel(feature, BasePanel, owner, createRecordDetails) {
  const panel = new BasePanel();
  panel.shadowRoot.querySelector('base-preview').eventTarget = owner;
  panel.id = feature.id; panel.setAttribute('title', feature.title); panel.setAttribute('tab', feature.title);
  panel.style.cssText = '--x:16px;--y:16px;--w:320px;--h:320px';
  if (feature.placement !== 'floating') panel.setAttribute('edge', feature.placement);
  const paragraph = document.createElement('p'); paragraph.textContent = feature.text; panel.append(paragraph);
  for (const link of feature.links) { const node = document.createElement('a'); node.textContent = link.label; node.href = link.url; node.target = '_blank'; node.rel = 'noopener noreferrer'; panel.append(node); }
  const record = feature.record ? createRecordDetails(feature.record) : null;
  if (record) panel.append(record);
  return { panel, dispose: () => record?.dispose() };
}
/** An instance owns only its added node. Updates validate before replacing content. */
export async function mount({ target, manifest, signal } = {}) {
  if (!(target instanceof HTMLElement) || !target.isConnected || target.ownerDocument !== document) throw new TypeError('Target must be a connected element in this document');
  let current = validateManifest(manifest);
  if (signal?.aborted) throw signal.reason;
  const { BasePanel, PanelWorkspace, ThemeProvider, createRecordDetails } = await loadDependencies();
  if (signal?.aborted) throw signal.reason;
  const view = await createHost(target, { signal });
  let workspace, theme, disposed = false, contentViews = [];
  const dispose = () => { if (disposed) return; disposed = true; signal?.removeEventListener('abort', dispose); contentViews.splice(0).forEach(view => view.dispose()); workspace?.dispose(); theme?.dispose(); view.dispose(); current = undefined; };
  try {
    theme = new ThemeProvider(view.host, { theme: current.theme });
    workspace = new PanelWorkspace(view.owner, { stackBelow: 0 });
    function apply(next) {
      const views = [];
      try { for (const feature of next.features) views.push(makePanel(feature, BasePanel, view.owner, createRecordDetails)); }
      catch (error) { views.forEach(view => view.dispose()); throw error; }
      contentViews.splice(0).forEach(view => view.dispose());
      contentViews = views;
      // Keep controller-owned overlay and replace only our panels.
      for (const panel of [...view.owner.querySelectorAll(':scope > base-panel')]) { workspace.releaseFlyout(panel); panel.remove(); }
      view.owner.append(...views.map(view => view.panel));
      for(const feature of next.features)if(feature.owner){const {featureId,...placement}=feature.owner;workspace.attachFlyout(views.find(view=>view.panel.id===feature.id).panel,views.find(view=>view.panel.id===featureId).panel,{...placement,edge:feature.placement});}
      theme.update({ theme: next.theme }); workspace.layout(); current = next;
    }
    apply(current);
    signal?.addEventListener('abort', dispose, { once: true });
    if (signal?.aborted) { dispose(); throw signal.reason; }
    return Object.freeze({
      update(manifest) { if (disposed) throw new Error('Embed is disposed'); apply(validateManifest(manifest)); },
      dispose,
      get manifest() { if (disposed) throw new Error('Embed is disposed'); return structuredClone(current); },
    });
  } catch (error) { dispose(); throw error; }
}
