import './icon.js';
import './summary.js';
import { DOCK_EDGES } from '../core/docking.js';
import { normalizeSummary, summaryDescription } from '../core/summary.js';

export class BaseTab extends HTMLElement {
  static observedAttributes = ['label', 'icon', 'edge', 'expanded', 'disabled', 'accessible-label', 'summary-detail'];
  #summary;
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:inline-block;color:var(--muted,#748078)}*{box-sizing:border-box}
      button{position:relative;isolation:isolate;display:flex;align-items:center;gap:var(--tab-gap,8px);writing-mode:var(--_tab-writing,horizontal-tb);padding:var(--tab-pad-block,12px) var(--tab-pad-inline,9px);border:0;background:transparent;color:inherit;font:500 var(--tab-font,10px)/1 system-ui,sans-serif;letter-spacing:.3px;white-space:nowrap;cursor:pointer}
      button::before,button::after{content:'';position:absolute;inset:0;z-index:-2;clip-path:var(--_tab-shape);background:var(--line,#dce3dd);pointer-events:none}button::after{inset:1px;z-index:-1;background:var(--surface,#fff)}
      button:hover,button[aria-expanded=true]{color:var(--accent,#4b8062)}button[aria-expanded=true]::before{background:var(--accent,#4b8062)}button:focus-visible{outline:2px solid var(--accent,#4b8062);outline-offset:-3px}button:disabled{opacity:.45;cursor:not-allowed}base-icon{--icon-size:12px;color:var(--accent,#4b8062)}
      .summary{width:var(--tab-summary-width,72px)}:host([has-summary]) button{writing-mode:horizontal-tb;padding:var(--tab-summary-padding,6px)}:host([has-summary]) .direction{display:none}[hidden]{display:none!important}
    </style><button type="button" part="control"><base-icon class="identity" aria-hidden="true" hidden></base-icon><span class="label" part="label"></span><base-summary class="summary" part="summary" hidden></base-summary><base-icon class="direction" aria-hidden="true"></base-icon></button>`;
  }
  connectedCallback() { this.render(); }
  attributeChangedCallback() { this.render(); }
  get expanded() { return this.hasAttribute('expanded'); }
  set expanded(value) { this.toggleAttribute('expanded', Boolean(value)); }
  get summary() { return this.#summary; }
  set summary(value) { this.#summary = value === null || value === undefined ? undefined : normalizeSummary(value); this.render(); }
  focus(options) { this.shadowRoot.querySelector('button').focus(options); }
  render() {
    const edgeName = this.getAttribute('edge') || 'left';
    const edge = Object.hasOwn(DOCK_EDGES, edgeName) ? DOCK_EDGES[edgeName] : DOCK_EDGES.left;
    const control = this.shadowRoot.querySelector('button');
    const label = this.getAttribute('label') || 'Open panel';
    this.shadowRoot.querySelector('.label').textContent = label;
    this.shadowRoot.querySelector('.label').hidden = Boolean(this.#summary);
    const summary = this.shadowRoot.querySelector('.summary');
    summary.hidden = !this.#summary;
    summary.setAttribute('detail', this.getAttribute('summary-detail') || 'auto');
    if (this.#summary) summary.data = this.#summary;
    this.toggleAttribute('has-summary', Boolean(this.#summary));
    const identity = this.shadowRoot.querySelector('.identity');
    identity.hidden = Boolean(this.#summary) || !this.hasAttribute('icon');
    identity.setAttribute('name', this.getAttribute('icon') || 'grid');
    const accessible = this.getAttribute('accessible-label') || label;
    control.setAttribute('aria-label', this.#summary ? `${accessible}. ${summaryDescription(this.#summary)}` : accessible);
    control.setAttribute('aria-expanded', String(this.expanded));
    control.disabled = this.hasAttribute('disabled');
    this.shadowRoot.querySelector('.direction').setAttribute('name', this.expanded ? edge.closeIcon : edge.openIcon);
    this.style.setProperty('--_tab-writing', edge.axis === 'x' ? 'vertical-rl' : 'horizontal-tb');
    this.style.setProperty('--_tab-shape', edgeName === 'right'
      ? 'polygon(var(--tab-cut,7px) 0,100% 0,100% 100%,0 100%,0 var(--tab-cut,7px))'
      : 'polygon(0 0,calc(100% - var(--tab-cut,7px)) 0,100% var(--tab-cut,7px),100% 100%,0 100%)');
  }
}
customElements.define('base-tab', BaseTab);
