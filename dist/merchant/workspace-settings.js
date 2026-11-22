/** Application geometry only. Saved user arrangements override these defaults. */
export const MERCHANT_WORK_PANELS = Object.freeze(['merchant-intake', 'merchant-input', 'merchant-inventory', 'merchant-queue', 'merchant-shows', 'merchant-item-viewer']);
export function merchantCompactDefaults({ width, height, top = 40 }) {
  if (![width, height, top].every(Number.isFinite) || width < 240 || height < 240 || top < 0 || top > height - 120) throw new TypeError('Workspace dimensions are unavailable');
  const gap = 12, y = top + gap, h = Math.max(120, height - y - gap), mobile = width < 800;
  let tools, list, viewer;
  if (width >= 1280) {
    const left = 280, right = Math.min(460, Math.max(380, Math.round(width * .32))), middle = width - left - right - gap * 4;
    tools = { x: gap, y, w: left, h };
    list = { x: gap * 2 + left, y, w: middle, h };
    viewer = { x: gap * 3 + left + middle, y, w: right, h };
  } else if (!mobile) {
    const right = Math.max(350, Math.round(width * .4)), left = width - right - gap * 3;
    tools = list = { x: gap, y, w: left, h };
    viewer = { x: gap * 2 + left, y, w: right, h };
  } else {
    tools = list = viewer = { x: gap, y, w: width - gap * 2, h: Math.min(h, 620) };
  }
  const cameraHeight = Math.min(260, Math.floor(tools.h * .5)), formY = tools.y + cameraHeight + gap;
  const rect = ({ x, y, w, h }, hidden = false) => ({ x: `${x}px`, y: `${y}px`, w: `${w}px`, h: `${h}px`, edge: null, placement: null, open: false, minimized: false, freeLayout: false, hidden });
  return {
    'merchant-intake': rect({ ...tools, h: cameraHeight }),
    'merchant-input': rect({ ...tools, y: formY, h: Math.max(1, tools.h - cameraHeight - gap) }),
    'merchant-inventory': rect(list), 'merchant-queue': rect(list, true), 'merchant-shows': rect(list, true),
    'merchant-item-viewer': rect(viewer),
  };
}
/** Explicit reflow retains content, other panels, groups and currently open tools. */
export function merchantCompactLayout(snapshot, dimensions, { activeList = 'merchant-inventory', protectedIds = [] } = {}) {
  const defaults = merchantCompactDefaults(dimensions), protectedSet = new Set(protectedIds);
  if (snapshot.groups?.some(group => (group.locked || group.attachment !== 'none') && group.members.some(id => MERCHANT_WORK_PANELS.includes(id))) || MERCHANT_WORK_PANELS.some(id => protectedSet.has(id))) throw new Error('Unpin or release position-locked work panels before applying Compact workspace.');
  const restore = new Set(['merchant-intake', 'merchant-input', 'merchant-item-viewer', activeList]);
  return { ...snapshot, panels: snapshot.panels.map(panel => defaults[panel.id] ? { ...panel, ...defaults[panel.id], hidden: restore.has(panel.id) ? false : panel.hidden, minimized: restore.has(panel.id) ? false : panel.minimized } : { ...panel }) };
}
