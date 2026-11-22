import { useAnimatedNumber, useDrag } from '../platform/foundation.js';
export function reducedMotion(node) { return node?.closest('[data-reduced-motion]')?.dataset.reducedMotion === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches; }
export function animate(node, frames, options = {}) {
  if (reducedMotion(node)) return () => {};
  const animation = node.animate(frames, { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)', ...options }), media = matchMedia('(prefers-reduced-motion: reduce)');
  const stop = () => { if (reducedMotion(node)) animation.cancel(); }, observer = new MutationObserver(stop);
  observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-reduced-motion'] }); media.addEventListener('change', stop);
  const cleanup = () => { observer.disconnect(); media.removeEventListener('change', stop); };
  animation.finished.then(cleanup, cleanup); return () => { animation.cancel(); cleanup(); };
}
export const numberTicker = (node, from, to, options = {}) => useAnimatedNumber(from, to, n => node.textContent = new Intl.NumberFormat(options.locale || 'en-US', { maximumFractionDigits: options.digits ?? 0 }).format(n), { ...options, host: node, reducedMotion: reducedMotion(node) });
export const barGrow = node => animate(node, [{ transform: 'scaleX(0)', transformOrigin: 'left' }, { transform: 'scaleX(1)', transformOrigin: 'left' }]);
export function lineDraw(path) { const length = path.getTotalLength(); return animate(path, [{ strokeDasharray: `${length}`, strokeDashoffset: length }, { strokeDasharray: `${length}`, strokeDashoffset: 0 }], { duration: 700 }); }
export function stagger(nodes) { const disposers = [...nodes].map((node, i) => animate(node, [{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }], { delay: i * 55, fill: 'backwards' })); return () => disposers.forEach(dispose => dispose()); }
export function hoverLift(node) {
  let cancel = () => {}; const enter = () => { cancel(); cancel = animate(node, [{ transform: 'translateY(0)' }, { transform: 'translateY(-3px)' }], { duration: 140, fill: 'forwards' }); }, leave = () => { cancel(); cancel = animate(node, [{ transform: 'translateY(-3px)' }, { transform: 'translateY(0)' }], { duration: 140 }); };
  node.addEventListener('pointerenter', enter); node.addEventListener('pointerleave', leave); node.addEventListener('focus', enter); node.addEventListener('blur', leave);
  return () => { cancel(); node.removeEventListener('pointerenter', enter); node.removeEventListener('pointerleave', leave); node.removeEventListener('focus', enter); node.removeEventListener('blur', leave); };
}
/** A bounded visual drag returning to rest; application position is never changed. */
export function springOnDrag(node) {
  let x = 0, y = 0, cancel = () => {}; const previousTouch = node.style.touchAction; node.style.touchAction = 'none';
  const dispose = useDrag(node, { start: () => { cancel(); return {}; }, move: ({ dx, dy }) => { x = Math.max(-80, Math.min(80, dx)); y = Math.max(-80, Math.min(80, dy)); node.style.translate = `${x}px ${y}px`; }, end: () => { const fromX = x, fromY = y; node.style.translate = ''; cancel = animate(node, Array.from({ length: 31 }, (_, i) => { const t = i / 30, spring = Math.exp(-6 * t) * Math.cos(12 * t); return { translate: i === 30 ? '0 0' : `${fromX * spring}px ${fromY * spring}px`, offset: t }; }), { duration: 650, easing: 'linear' }); } });
  return () => { dispose(); cancel(); node.style.translate = ''; node.style.touchAction = previousTouch; };
}
