import './icon.js';
import { normalizeSummary, summaryLevel, SUMMARY_THRESHOLDS, formatSummaryValue, summaryDescription, trackerPoints } from '../core/summary.js';

/** Same information at different measured sizes. No panel/business dependencies. */
export class BaseSummary extends HTMLElement {
  static observedAttributes = ['detail', 'label', 'icon', 'value', 'value-label', 'format', 'currency', 'status', 'tone', 'live', 'primary-at', 'compact-at', 'preview-at', 'max-items'];
  #data;
  #observer;
  #width = 0;
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:block;min-width:0;writing-mode:horizontal-tb;color:var(--text,#25312c);font:11px/1.4 system-ui,sans-serif}:host([hidden]){display:none!important}*{box-sizing:border-box}
      .heading{display:flex;align-items:center;gap:6px;min-width:0}.heading base-icon{--icon-size:var(--summary-icon-size,16px);color:var(--accent,#4b8062)}.label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;color:var(--muted,#748078)}
      .status{display:inline-flex;align-items:center;gap:5px;margin-left:auto;color:var(--muted,#748078);font-size:9px}.status[data-tone=success]{color:var(--success,var(--accent,#4b8062))}.status[data-tone=warning]{color:var(--warning,#996509)}.status[data-tone=danger]{color:var(--danger,#bb3c44)}.status[data-tone=accent]{color:var(--accent,#4b8062)}.dot{width:5px;height:5px;border-radius:50%;background:currentColor;flex-shrink:0}.status.live .dot{animation:summary-pulse 2s ease-in-out infinite}.status-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:110px}
      .items{display:grid;grid-template-columns:repeat(var(--_columns,1),minmax(0,1fr));gap:var(--summary-gap,8px);margin-top:8px}.item{min-width:0}.value{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--summary-value-size,15px);font-weight:550;font-variant-numeric:tabular-nums;letter-spacing:-.3px}.item-label{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:8px;color:var(--muted,#748078);margin-top:2px}.tracker{display:block;width:100%;height:var(--summary-tracker-height,22px);margin-top:8px;color:var(--accent,#4b8062)}polyline{fill:none;stroke:currentColor;stroke-width:1.5;vector-effect:non-scaling-stroke}
      :host([data-detail=signal]) .heading{justify-content:center;position:relative;min-height:20px}:host([data-detail=signal]) .label,:host([data-detail=signal]) .items,:host([data-detail=signal]) .status-text{display:none}:host([data-detail=signal]) .status{position:absolute;right:0;top:0}:host([data-detail=signal]) .tracker{height:7px;margin-top:3px}
      :host([data-detail=primary]) .label,:host([data-detail=primary]) .status-text{display:none}:host([data-detail=primary]) .heading{gap:3px}:host([data-detail=primary]) .heading base-icon{--icon-size:12px}:host([data-detail=primary]) .items{margin-top:4px}:host([data-detail=primary]) .value{font-size:var(--summary-primary-size,15px)}:host([data-detail=primary]) .tracker{height:10px;margin-top:4px}
      :host([data-empty][data-detail=primary]) .label{display:block}
      :host([data-detail=compact]) .status-text{display:none}:host([data-detail=compact]) .value{font-size:var(--summary-compact-size,13px)}
      :host([data-detail=preview]) .items{gap:12px}:host([data-detail=preview]) .value{font-size:18px}:host([data-detail=preview]) .item-label{font-size:9px}:host([data-detail=preview]) .tracker{height:38px}
      .status.live .dot{animation-play-state:var(--summary-motion,running)}[hidden]{display:none!important}@keyframes summary-pulse{50%{opacity:.35;box-shadow:0 0 0 3px color-mix(in srgb,currentColor 10%,transparent)}}@media(prefers-reduced-motion:reduce){*{animation:none!important}}
    </style><div class="heading" part="heading"><base-icon aria-hidden="true"></base-icon><span class="label" part="label"></span><span class="status" part="status"><i class="dot" aria-hidden="true"></i><span class="status-text"></span></span></div><div class="items" part="items"></div><svg class="tracker" part="tracker" viewBox="0 0 100 24" preserveAspectRatio="none" role="img"><title></title><polyline></polyline></svg>`;
  }
  connectedCallback() {
    this.#observer?.disconnect();
    this.#observer = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (width === this.#width) return;
      this.#width = width; this.render();
    });
    this.#observer.observe(this);
    this.#width = this.clientWidth;
    this.render();
  }
  disconnectedCallback() { this.#observer?.disconnect(); }
  attributeChangedCallback() { this.render(); }
  set data(value) { this.#data = value === null ? undefined : normalizeSummary(value); this.render(); }
  get data() {
    return this.#data || normalizeSummary({
      label: this.getAttribute('label') || 'Information', icon: this.getAttribute('icon') || 'grid',
      items: this.hasAttribute('value') ? [{ id: 'primary', label: this.getAttribute('value-label') || 'Value', value: this.getAttribute('value'), format: this.getAttribute('format') || 'text', currency: this.getAttribute('currency') || 'USD' }] : [],
      status: this.hasAttribute('status') ? { label: this.getAttribute('status'), tone: this.getAttribute('tone') || 'neutral', live: this.hasAttribute('live') } : null,
    });
  }
  get description() { return summaryDescription(this.data); }
  render() {
    if (!this.shadowRoot) return;
    const model = this.data;
    const configured = this.getAttribute('detail') || 'auto';
    const thresholds = Object.fromEntries(Object.entries(SUMMARY_THRESHOLDS).map(([key, fallback]) => {
      const attr = key.replace('At', '-at');
      return [key, this.hasAttribute(attr) ? Number(this.getAttribute(attr)) : fallback];
    }));
    const detail = ['signal', 'primary', 'compact', 'preview'].includes(configured) ? configured : summaryLevel(this.#width, thresholds);
    this.dataset.detail = detail;
    this.toggleAttribute('data-empty', model.items.length === 0);
    const root = this.shadowRoot;
    root.querySelector('base-icon').setAttribute('name', model.icon);
    root.querySelector('.label').textContent = model.label;
    const status = root.querySelector('.status');
    status.hidden = !model.status;
    status.dataset.tone = model.status?.tone || 'neutral';
    status.classList.toggle('live', model.status?.live === true);
    root.querySelector('.status-text').textContent = model.status?.label || '';
    const max = this.hasAttribute('max-items') ? Number(this.getAttribute('max-items')) : 3;
    const limit = detail === 'signal' ? 0 : detail === 'primary' ? 1 : Number.isFinite(max) ? Math.max(0, Math.min(10, Math.floor(max))) : 3;
    const items = model.items.slice(0, limit);
    root.querySelector('.items').style.setProperty('--_columns', String(Math.max(1, items.length)));
    root.querySelector('.items').replaceChildren(...items.map(item => {
      const element = document.createElement('div'); element.className = 'item'; element.dataset.item = item.id;
      const value = document.createElement('span'); value.className = 'value'; value.textContent = formatSummaryValue(item, detail !== 'preview');
      const label = document.createElement('span'); label.className = 'item-label'; label.textContent = item.label;
      element.append(value, label); return element;
    }));
    const tracker = root.querySelector('.tracker');
    tracker.toggleAttribute('hidden', !model.tracker?.values.length);
    tracker.querySelector('title').textContent = model.tracker?.label || '';
    tracker.setAttribute('aria-label', model.tracker?.label || '');
    tracker.querySelector('polyline').setAttribute('points', trackerPoints(model.tracker?.values || []));
    this.setAttribute('aria-label', summaryDescription(model));
  }
}
customElements.define('base-summary', BaseSummary);
