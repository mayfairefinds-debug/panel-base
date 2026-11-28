import { atomStyleURL } from '../atoms/styles.js';
import { previewPosition } from '../core/summary.js';

/** A small content surface using native top-layer popovers, not copied content. */
export class BasePreview extends HTMLElement {
  /** Optional scope for Escape; default preserves standalone document behavior. */
  eventTarget;
  #anchor;
  #controller;
  #closeTimer;
  #observer;
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      @import url("${atomStyleURL}");
      :host{display:contents}.popup{position:fixed;inset:auto;margin:0;padding:0;border:0;width:var(--preview-width,320px);max-width:calc(100dvw - 16px);max-height:calc(100dvh - 16px);overflow:auto;background:transparent;color:var(--text,#25312c);box-shadow:var(--shadow,0 6px 22px #18302420)}.surface{padding:var(--preview-padding,14px);--atom-cut:var(--panel-cut,12px)}.popup::backdrop{background:transparent;pointer-events:none}
    </style><div class="popup" popover="auto" role="tooltip" part="popup"><div class="surface" data-atom="surface" part="surface"><slot></slot></div></div>`;
  }
  connectedCallback() {
    const popup = this.shadowRoot.querySelector('.popup');
    popup.setAttribute('role', this.hasAttribute('interactive') ? 'dialog' : 'tooltip');
    if (this.hasAttribute('interactive')) popup.setAttribute('aria-label', this.getAttribute('label') || 'Information');
    this.#observer?.disconnect();
    this.#observer = new ResizeObserver(() => { if (this.open) this.#position(); });
    this.#observer.observe(this.shadowRoot.querySelector('.popup'));
    this.shadowRoot.querySelector('.popup').addEventListener('toggle', this.#toggle);
    this.shadowRoot.querySelector('.popup').addEventListener('pointerenter', this.cancelHide);
    this.shadowRoot.querySelector('.popup').addEventListener('pointerleave', this.scheduleHide);
  }
  disconnectedCallback() {
    this.hide();
    this.#observer?.disconnect();
    const popup = this.shadowRoot.querySelector('.popup');
    popup.removeEventListener('toggle', this.#toggle);
    popup.removeEventListener('pointerenter', this.cancelHide);
    popup.removeEventListener('pointerleave', this.scheduleHide);
  }
  get open() { return this.shadowRoot.querySelector('.popup').matches(':popover-open'); }
  #toggle = event => { if (event.newState === 'closed') { this.#controller?.abort(); this.#anchor = undefined; this.cancelHide(); } };
  cancelHide = () => { clearTimeout(this.#closeTimer); };
  scheduleHide = () => { this.cancelHide(); this.#closeTimer = setTimeout(() => this.hide(), 140); };
  show(anchor) {
    if (!(anchor instanceof Element) || !this.isConnected || !anchor.isConnected) return;
    this.cancelHide();
    this.#anchor = anchor;
    const popup = this.shadowRoot.querySelector('.popup');
    if (!this.open) popup.showPopover();
    this.#position();
    this.#controller?.abort(); this.#controller = new AbortController();
    const signal = this.#controller.signal;
    (this.eventTarget || this.ownerDocument).addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !this.open) return;
      event.preventDefault(); event.stopPropagation(); this.hide();
    }, { capture: true, signal });
    window.addEventListener('resize', () => this.hide(), { signal });
    this.ownerDocument.addEventListener('scroll', event => {
      if (!event.composedPath().includes(popup)) this.hide();
    }, { capture: true, signal });
  }
  #position() {
    if (!this.#anchor?.isConnected) return this.hide();
    const popup = this.shadowRoot.querySelector('.popup');
    const position = previewPosition(this.#anchor.getBoundingClientRect(), popup.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight });
    popup.style.left = `${position.left}px`; popup.style.top = `${position.top}px`;
  }
  hide() {
    this.cancelHide(); this.#controller?.abort();
    const popup = this.shadowRoot.querySelector('.popup');
    if (this.open) popup.hidePopover();
    this.#anchor = undefined;
  }
}
customElements.define('base-preview', BasePreview);
