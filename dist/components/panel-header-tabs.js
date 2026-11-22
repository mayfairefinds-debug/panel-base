/** Opt an existing tabs() assembly into a panel's compact title row.
 * Only its tab bar moves; tabpanels, editors and their listeners stay mounted.
 * Call dispose before removing the host. No application state is inferred.
 */
export function panelHeaderTabs(panel, views) {
  const bar = [...views.children].find(node => node.getAttribute('role') === 'tablist');
  if (panel.localName !== 'base-panel' || !bar || !panel.contains(views)) throw new TypeError('Supply a panel containing an existing tabs assembly');
  if ([...panel.children].some(node=>node.slot==='header-tabs')) throw new TypeError('This panel already has header tabs');
  const marker = document.createComment('Panel section tabs');
  const previous = bar.getAttribute('slot'),previousStyle=bar.getAttribute('style');
  const style=document.createElement('style');
  style.textContent='[data-panel-header-tab-bar]>[role=tab]{flex:0 1 auto;min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere}[data-panel-header-tab-bar]>[role=tab][aria-selected=true]{color:var(--on-accent,#163247);background:var(--accent,#a9d6ef);border-color:var(--accent,#a9d6ef)}';
  bar.append(style);bar.dataset.panelHeaderTabBar='';
  Object.assign(bar.style,{display:'flex',flexWrap:'wrap',overflow:'visible',margin:'0',minWidth:'0'});
  bar.before(marker);bar.slot='header-tabs';panel.append(bar);
  let disposed=false;
  return {dispose(){if(disposed)return;disposed=true;style.remove();delete bar.dataset.panelHeaderTabBar;if(previousStyle===null)bar.removeAttribute('style');else bar.setAttribute('style',previousStyle);if(previous===null)bar.removeAttribute('slot');else bar.setAttribute('slot',previous);marker.replaceWith(bar);}};
}
