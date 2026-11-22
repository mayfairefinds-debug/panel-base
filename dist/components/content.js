import { contentURL } from '../core/data.js';
import { fetchJSON } from '../platform/json.js';

/** A portable host for trusted DOM, isolated HTML tools, URLs, or rendered JSON. */
export class BaseContent extends HTMLElement {
  #controller;
  #dispose;
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:block;color:var(--text,#25312c);font:12px system-ui,sans-serif}
      iframe{display:block;width:100%;height:var(--content-height,150px);border:1px solid var(--line,#dce3dd);border-radius:var(--radius,5px);background:white}
      .status{color:var(--muted,#748078);font-size:11px;padding:8px 0}.status:empty{display:none}[hidden]{display:none!important}
    </style><slot></slot><div class="status" role="status"></div><div class="mount" part="mount" hidden></div>`;
  }
  disconnectedCallback() { this.clear(); }
  #reset() {
    this.#controller?.abort();
    this.#controller = undefined;
    const dispose = this.#dispose;
    this.#dispose = undefined;
    this.shadowRoot.querySelector('.mount').replaceChildren();
    this.shadowRoot.querySelector('.status').textContent = '';
    dispose?.();
  }
  #state(status, error) {
    this.dispatchEvent(new CustomEvent('content-state', { bubbles: true, composed: true, detail: { status, error } }));
  }
  clear() {
    this.#reset();
    this.shadowRoot.querySelector('slot').hidden = false;
    this.shadowRoot.querySelector('.mount').hidden = true;
    this.#state('placeholder');
  }
  mount(node, { dispose } = {}) {
    if (!(node instanceof Node)) throw new TypeError('mount() requires a DOM Node');
    if (dispose !== undefined && typeof dispose !== 'function') throw new TypeError('dispose must be a function');
    this.#reset();
    this.#dispose = dispose;
    this.shadowRoot.querySelector('slot').hidden = true;
    const target = this.shadowRoot.querySelector('.mount');
    target.hidden = false;
    target.append(node);
    this.#state('mounted');
    return node;
  }
  #frame({ scripts = true, forms = false } = {}) {
    const frame = document.createElement('iframe');
    frame.title = this.getAttribute('label') || 'Embedded tool';
    frame.setAttribute('sandbox', [scripts ? 'allow-scripts' : '', forms ? 'allow-forms' : ''].filter(Boolean).join(' '));
    frame.referrerPolicy = 'no-referrer';
    return frame;
  }
  embed(url, options) {
    const src = contentURL(url, document.baseURI);
    const frame = this.#frame(options);
    frame.src = src;
    this.mount(frame);
    return frame;
  }
  runHTML(html, options) {
    if (typeof html !== 'string') throw new TypeError('runHTML() requires an HTML string');
    const frame = this.#frame(options);
    frame.srcdoc = html;
    this.mount(frame);
    return frame;
  }
  async loadJSON(url, render) {
    const src = contentURL(url, document.baseURI);
    if (typeof render !== 'function') throw new TypeError('Provide a JSON-to-Node renderer');
    this.#reset();
    const controller = new AbortController();
    this.#controller = controller;
    const status = this.shadowRoot.querySelector('.status');
    status.textContent = 'Loading…';
    this.#state('loading');
    const timeout = setTimeout(() => controller.abort(new Error('Request timed out')), 15000);
    try {
      const data = await fetchJSON(src, { signal: controller.signal });
      if (this.#controller !== controller) return;
      const node = render(data);
      this.mount(node);
      return node;
    } catch (error) {
      if (this.#controller !== controller) return;
      status.textContent = error.message || 'Unable to load content';
      this.#state('error', status.textContent);
      throw error;
    } finally { clearTimeout(timeout); }
  }
}
customElements.define('base-content', BaseContent);
