import { formatMetric } from '../core/data.js';

/** A presentation atom. No network, shared globals, timers or app selectors. */
export class BaseMetric extends HTMLElement {
  static observedAttributes = ['label', 'value', 'format', 'currency'];
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:block;font:12px system-ui,sans-serif;color:var(--text,#25312c)}
      .label{display:block;font-size:9px;color:var(--muted,#748078);white-space:nowrap}
      .value{display:block;font-size:22px;font-weight:550;letter-spacing:-.6px;font-variant-numeric:tabular-nums}
      :host([inline]){display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
      :host([inline]) .label{font-size:9px}:host([inline]) .value{font-size:12px;letter-spacing:0}
    </style><span class="label" part="label"></span><span class="value" part="value"></span>`;
  }
  connectedCallback() { this.render(); }
  attributeChangedCallback() { this.render(); }
  set value(value) { this.setAttribute('value', String(value ?? '')); }
  get value() { return this.getAttribute('value'); }
  render() {
    this.shadowRoot.querySelector('.label').textContent = this.getAttribute('label') || '';
    this.shadowRoot.querySelector('.value').textContent = formatMetric(this.value, this.getAttribute('format') || 'text', this.getAttribute('currency') || 'USD');
  }
}
customElements.define('base-metric', BaseMetric);
