import { hasIcon } from './icon.js';
export { registerIcon } from './icon.js';
/** Small DOM factories. Strings are text, never interpreted as HTML. */
export function element(tag, attributes = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'className') node.className = value;
    else if (key === 'style') { for (const [property, setting] of Object.entries(value)) property.startsWith('--') ? node.style.setProperty(property, setting) : node.style[property] = setting; }
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in node && !key.startsWith('aria') && !key.startsWith('data-') && key !== 'role') node[key] = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of [children].flat(Infinity)) if (child !== null && child !== undefined) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
}
export const text = (value, { kind = 'body', level = 2, ...attributes } = {}) => element(kind === 'heading' ? `h${Math.max(1, Math.min(6, level))}` : kind === 'caption' ? 'small' : kind === 'mono' ? 'code' : 'span', { ...attributes, 'data-ui': kind }, value);
export const keycap = value => element('kbd', { 'data-ui': 'keycap' }, value);
export function link(label, href, attributes = {}) {
  const url = new URL(href, document.baseURI);
  if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) throw new TypeError('Unsupported link protocol');
  return element('a', { ...attributes, href: url.href, rel: attributes.target === '_blank' ? 'noopener noreferrer' : undefined, 'data-ui': 'link' }, label);
}
export function truncate(value) { return element('span', { 'data-ui': 'truncate', title: String(value) }, value); }
export function image(src, { alt = '', fallback = 'Image unavailable', ...attributes } = {}) {
  const wrapper = element('span', { 'data-ui': 'image' });
  const img = element('img', { ...attributes, alt, loading: 'lazy', decoding: 'async' });
  img.addEventListener('error', () => wrapper.replaceChildren(element('span', { role: 'img', 'aria-label': alt || fallback }, fallback)), { once: true });
  if (src) { const url = new URL(src, document.baseURI); if (!['http:', 'https:', 'data:', 'blob:'].includes(url.protocol)) throw new TypeError('Unsupported image URL'); img.src = url.href; wrapper.append(img); }
  else wrapper.append(element('span', { role: 'img', 'aria-label': alt || fallback }, fallback));
  return wrapper;
}
export function avatar({ name, src, size = 28 } = {}) {
  const node = element('span', { 'data-ui': 'avatar', title: name || '', role: 'img', 'aria-label': name || 'Unassigned', style: { width: `${size}px`, height: `${size}px` } });
  node.append(src ? image(src, { alt: name }) : (name || '?').split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()); return node;
}
export const avatarStack = people => element('span', { 'data-ui': 'avatar-stack' }, people.map(person => avatar(person)));
export const emoji = (value, label) => element('span', { role: 'img', 'aria-label': label, 'data-ui': 'emoji' }, value);
export function icon(name, label) {
  if (!hasIcon(name)) throw new TypeError(`Unknown icon: ${name}`);
  return element('base-icon', { name, role: label ? 'img' : undefined, 'aria-label': label, 'aria-hidden': label ? undefined : 'true' });
}
