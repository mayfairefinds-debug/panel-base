// Configuration layout state: shipped default, explicit saved layout, unsaved changes.
// Geometry only; panel content and notes are owned elsewhere.

/** Fields that make up a panel's arrangement. `open` is excluded: flyouts open and close constantly. */
const ARRANGEMENT_FIELDS = Object.freeze(['edge','placement','barAlign','barOrder','hidden','minimized','x','y','w','h','flyoutWidth','flyoutHeight','freeLayout']);

/**
 * Build a configuration's default layout from shipped panel states.
 * Tool panels outside the configuration are hidden; when a configuration has tools,
 * every non-shell, non-tool panel is hidden too, so only its tools show.
 */
export function defaultConfigurationLayout({defaults, tools, toolIds, isShell, workspace, extraPanels = []}) {
  const members = new Set(tools), hasTools = members.size > 0;
  const panels = [];
  for (const [id, initial] of defaults) {
    let hidden = initial.hidden;
    if (toolIds.has(id)) hidden = !members.has(id);
    else if (hasTools && !isShell(id)) hidden = true;
    panels.push({
      id, edge: initial.edge || null, placement: initial.edge ? null : initial.placement || null, barAlign: initial.barAlign || null,
      barOrder: Number(initial.barOrder) || 0, open: false, hidden: Boolean(hidden), minimized: false, freeLayout: Boolean(initial.freeLayout),
      x: initial.x || '', y: initial.y || '', w: initial.w || '', h: initial.h || '', flyoutWidth: initial.flyoutWidth || '', flyoutHeight: initial.flyoutHeight || '',
    });
  }
  for (const panel of extraPanels) if (!defaults.has(panel.id)) panels.push({...panel, hidden: hasTools ? true : panel.hidden});
  return {version: 1, workspace, groups: [], panels};
}

/** Membership is authoritative: a panel outside the configuration never shows, whatever a saved layout says. */
export function applyMembership(layout, {tools, toolIds, isShell}) {
  const members = new Set(tools), hasTools = members.size > 0;
  return {...layout, panels: layout.panels.map(panel => {
    if (toolIds.has(panel.id)) return members.has(panel.id) ? panel : {...panel, hidden: true};
    if (hasTools && !isShell(panel.id)) return {...panel, hidden: true};
    return panel;
  })};
}

/** Add panels a saved layout predates, using the default layout's state for them. */
export function withMissingPanels(layout, fallback) {
  const known = new Set(layout.panels.map(panel => panel.id));
  return {...layout, panels: [...layout.panels, ...fallback.panels.filter(panel => !known.has(panel.id))]};
}

function arrangement(panel) {
  return ARRANGEMENT_FIELDS.map(key => {
    const value = panel[key];
    return value === undefined || value === null ? '' : String(value);
  }).join('|');
}

/**
 * True when the current arrangement differs from the baseline it started from.
 * Panels absent from the baseline (opened later) and ignored panels do not count.
 */
export function layoutChanged(current, baseline, ignore = () => false) {
  if (!current || !baseline) return false;
  const reference = new Map(baseline.panels.map(panel => [panel.id, panel]));
  for (const panel of current.panels) {
    if (ignore(panel.id)) continue;
    const before = reference.get(panel.id);
    if (before && arrangement(before) !== arrangement(panel)) return true;
  }
  const groups = layout => JSON.stringify((layout.groups || []).map(group => ({...group, members: [...group.members].filter(id => !ignore(id))})));
  return groups(current) !== groups(baseline);
}

/** Status shown in the top bar. */
export function layoutStatus({changed, saved}) {
  return changed ? 'changed' : saved ? 'saved' : 'default';
}
