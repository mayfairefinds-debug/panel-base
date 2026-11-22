// Original line artwork. Finite names; external SVG/HTML is never accepted.
export const ICONS = Object.freeze({
  close: '<path d="m5 5 10 10M15 5 5 15"/>',
  minus: '<path d="M4 10h12"/>',
  chart: '<path d="M3 3v14h14M6 13V9M10 13V5M14 13V7"/>',
  note: '<path d="M4 3h12v10l-4 4H4V3ZM12 17v-4h4M7 7h6M7 10h4"/>',
  activity: '<path d="M2 10h4l2-6 4 12 2-6h4"/>',
  tool: '<path d="m12 4 4 4M4 16l8-8M10 4l2-2 6 6-2 2M3 17l3-1-2-2-1 3Z"/>',
  plus: '<path d="M10 4v12M4 10h12"/>',
  'chevron-left': '<path d="m12 4-6 6 6 6"/>',
  'chevron-right': '<path d="m8 4 6 6-6 6"/>',
  'chevron-up': '<path d="m4 12 6-6 6 6"/>',
  'chevron-down': '<path d="m4 8 6 6 6-6"/>',
  search: '<circle cx="8.5" cy="8.5" r="5"/><path d="m12 12 5 5"/>',
  check: '<path d="m4 10 4 4 8-9"/>',
  settings: '<path d="M4 3v14M10 3v14M16 3v14M2 7h4M8 13h4M14 7h4"/>',
  grid: '<rect x="3" y="3" width="5" height="5"/><rect x="12" y="3" width="5" height="5"/><rect x="3" y="12" width="5" height="5"/><rect x="12" y="12" width="5" height="5"/>',
  info: '<circle cx="10" cy="10" r="7"/><path d="M10 9v5M10 6v.1"/>',
  warning: '<path d="m10 3 8 14H2L10 3ZM10 8v4M10 14v.1"/>',
  refresh: '<path d="M16 8a6 6 0 1 0 0 5M16 3v5h-5"/>',
  arrow: '<path d="M3 10h14m-5-5 5 5-5 5"/>',
});
const registered = new Map(), changes = new EventTarget();
export function registerIcon(name, path) {
  if (!/^[a-z][a-z0-9-]*$/.test(name) || typeof path !== 'string' || path.length > 10000 || !/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+eE-]+$/.test(path)) throw new TypeError('Invalid icon path');
  registered.set(name, `<path d="${path}"/>`); changes.dispatchEvent(new Event('change'));
}
export const hasIcon = name => registered.has(name) || Object.hasOwn(ICONS, name);

export class BaseIcon extends HTMLElement {
  #change = () => this.render();
  static observedAttributes = ['name'];
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = '<style>:host{display:inline-flex;width:var(--icon-size,16px);height:var(--icon-size,16px);vertical-align:middle;flex-shrink:0;color:inherit}svg{display:block;width:100%;height:100%}</style><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" part="svg"></svg>';
  }
  connectedCallback() { changes.addEventListener('change', this.#change); this.render(); }
  disconnectedCallback() { changes.removeEventListener('change', this.#change); }
  attributeChangedCallback() { this.render(); }
  render() {
    const name = this.getAttribute('name');
    this.shadowRoot.querySelector('svg').innerHTML = registered.get(name) || (Object.hasOwn(ICONS, name) ? ICONS[name] : '');
  }
}
customElements.define('base-icon', BaseIcon);
