import './preview.js';
import { panelShell } from '../atoms/layout.js';

/** Anchor a persistent, ordinary panel body to any explicit item trigger. No data ownership. */
export function attachHoverPanel(anchor, { title = 'Information', content, footer, width = '340px' } = {}) {
  if (!(anchor instanceof HTMLElement) || !(content instanceof Node)) throw new TypeError('An anchor and content node are required');
  const controller = new AbortController(), { signal } = controller;
  const panel = document.createElement('base-preview');
  panel.setAttribute('interactive', ''); panel.setAttribute('label', title);
  panel.style.setProperty('--preview-width', width);
  panel.style.setProperty('--preview-padding', '0px');
  panel.id = `hover-panel-${crypto.randomUUID()}`;
  panel.append(panelShell({ title, body: content, footer }));
  anchor.after(panel);
  const previous = ['aria-haspopup', 'aria-controls'].map(name => [name, anchor.getAttribute(name)]);
  anchor.setAttribute('aria-haspopup', 'dialog'); anchor.setAttribute('aria-controls', panel.id);
  let disposed = false;
  const show = () => { if (!disposed) panel.show(anchor); };
  anchor.addEventListener('pointerenter', show, { signal });
  anchor.addEventListener('pointerleave', panel.scheduleHide, { signal });
  anchor.addEventListener('focus', show, { signal });
  anchor.addEventListener('click', show, { signal });
  anchor.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); show(); content.querySelector('input,select,textarea,button,[tabindex="0"]')?.focus(); }
  }, { signal });
  panel.addEventListener('focusout', event => {
    if (!panel.contains(event.relatedTarget) && event.relatedTarget !== anchor) panel.scheduleHide();
  }, { signal });
  return {
    panel, show, hide: () => panel.hide(),
    dispose() {
      if (disposed) return;
      disposed = true; controller.abort(); panel.remove();
      for (const [name, value] of previous) { if (value === null) anchor.removeAttribute(name); else anchor.setAttribute(name, value); }
    },
  };
}
