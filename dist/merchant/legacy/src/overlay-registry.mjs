export const panelNames = ['queue', 'recent', 'insight', 'studio-workspace', 'studio-cameras', 'studio-overlays', 'studio-buttons', 'studio-stream'];
export const panelLabels = ['Queue', 'Last sent', 'Feedback', 'Workspace', 'Cameras', 'Overlays', 'Buttons', 'Stream'];

export class OverlayRegistry {
  panels = new Map();
  listeners = new Set();
  snapshot = [];
  subscribe = listener => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  getSnapshot = () => this.snapshot;
  emit() { this.snapshot = [...this.panels.values()]; this.listeners.forEach(fn => fn()); }
  register(id, panel) { this.panels.set(id, { ...this.panels.get(id), ...panel, id }); this.emit(); return () => { this.panels.delete(id); this.emit(); }; }
  update(id, patch) { const panel = this.panels.get(id); if (panel) { this.panels.set(id, { ...panel, ...patch, ...(patch.visible === false ? {open:false,locked:false} : {}) }); this.emit(); } }
  open(id) {
    if (!this.panels.has(id)) return false;
    const active = [...this.panels.values()].filter(p => p.open && p.id !== id);
    if (active.some(p => p.busy || p.locked)) { this.message = 'Finish the current operation or unlock the open panel before switching panels.'; this.emit(); return false; }
    this.message = '';
    active.forEach(p => this.panels.set(p.id, { ...p, open: false }));
    this.update(id, { open: true }); return true;
  }
  close(id) { const p = this.panels.get(id); if (p?.busy) return false; this.update(id, { open: false, locked: false }); return true; }
}
export function orderedPanels(panels, side) {
  return panels.filter(p => p.visible !== false && p.side === side).sort((a, b) => a.order - b.order || panelNames.indexOf(a.id) - panelNames.indexOf(b.id));
}

export function flyoutGeometry(width,side){
  const sidebar=width<=600?61:88;
  return {sidebar,width:Math.max(0,Math.min(420,width-sidebar-56))};
}
