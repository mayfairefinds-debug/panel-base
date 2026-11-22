export class BaseTooltip extends HTMLElement {
  static observedAttributes = ['tip'];
  #controller;
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:inline-block;position:relative}
      span{display:none;position:absolute;bottom:calc(100% + 6px);left:0;width:190px;background:var(--text,#25312c);color:var(--surface,#fff);padding:8px;border-radius:var(--radius,5px);font:11px/1.5 system-ui,sans-serif;z-index:100;pointer-events:none}
      :host(:hover) span,:host(:focus-within) span{display:block}:host([dismissed]) span{display:none}
    </style><slot></slot><span role="tooltip" id="tip" part="tip"></span>`;
  }
  connectedCallback() {
    this.#controller?.abort();
    this.#controller = new AbortController();
    this.addEventListener('keydown', event => {
      if (event.key === 'Escape') { this.setAttribute('dismissed', ''); event.stopPropagation(); }
    }, { signal: this.#controller.signal });
    for (const type of ['pointerleave', 'focusout']) {
      this.addEventListener(type, () => this.removeAttribute('dismissed'), { signal: this.#controller.signal });
    }
    this.shadowRoot.querySelector('slot').addEventListener('slotchange', () => this.render(), { signal: this.#controller.signal });
    this.render();
  }
  disconnectedCallback() { this.#controller?.abort(); }
  attributeChangedCallback() { this.render(); }
  render() {
    const text = this.getAttribute('tip') || '';
    this.shadowRoot.querySelector('span').textContent = text;
    for (const control of this.querySelectorAll('button,input,a,select,textarea')) control.setAttribute('aria-description', text);
  }
}
customElements.define('base-tooltip', BaseTooltip);
