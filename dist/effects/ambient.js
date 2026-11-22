import { reducedMotion } from './motion.js';
export function ambient(node, kind = 'gradient') {
  const previous = { background: node.style.background, backgroundSize: node.style.backgroundSize, boxShadow: node.style.boxShadow }; let animation;
  if (kind === 'gradient') { node.style.background = 'linear-gradient(120deg,var(--surface),color-mix(in srgb,var(--accent) 20%,var(--surface)),var(--surface))'; node.style.backgroundSize = '250% 250%'; if (!reducedMotion(node)) animation = node.animate([{ backgroundPosition: '0% 50%' }, { backgroundPosition: '100% 50%' }, { backgroundPosition: '0% 50%' }], { duration: 8000, iterations: Infinity }); }
  else if (kind === 'grain') { node.style.background = 'radial-gradient(var(--grid) .65px,transparent .9px),var(--surface)'; node.style.backgroundSize = '3px 3px'; }
  else if (kind === 'glow') { node.style.boxShadow = '0 0 16px color-mix(in srgb,var(--accent) 25%,transparent)'; if (!reducedMotion(node)) animation = node.animate([{ opacity: .65 }, { opacity: 1 }, { opacity: .65 }], { duration: 2400, iterations: Infinity }); }
  else if (kind === 'shimmer') { node.style.background = 'linear-gradient(100deg,var(--hover) 30%,var(--surface) 50%,var(--hover) 70%)'; node.style.backgroundSize = '250% 100%'; if (!reducedMotion(node)) animation = node.animate([{ backgroundPosition: '100% 0' }, { backgroundPosition: '-100% 0' }], { duration: 1800, iterations: Infinity }); }
  else throw new TypeError('Unknown ambient effect');
  const media = matchMedia('(prefers-reduced-motion: reduce)'), stop = () => { if (media.matches) animation?.cancel(); }; media.addEventListener('change', stop);
  const observer = new MutationObserver(() => { if (reducedMotion(node)) animation?.cancel(); }); observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-reduced-motion'] });
  return () => { animation?.cancel(); observer.disconnect(); media.removeEventListener('change', stop); Object.assign(node.style, previous); };
}
