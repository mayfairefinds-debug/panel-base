/** Keep controls in light DOM: native labels, validity and form submission work. */
export class BaseField extends HTMLElement {
  static observedAttributes = ['label', 'hint', 'error'];
  #observer;
  #label;
  #hint;
  #error;
  #control;
  #previousInvalid;
  #prefix = `field-${crypto.randomUUID()}`;
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>:host{display:grid;gap:5px;color:var(--text,#25312c);font:11px system-ui,sans-serif}::slotted([data-field-label]){font-size:10px}::slotted([data-field-hint]){font-size:10px;color:var(--muted,#748078)}::slotted([data-field-error]){font-size:10px;color:var(--danger,#bf4343)}::slotted([hidden]){display:none!important}</style><slot></slot>`;
  }
  connectedCallback() {
    if (!this.#label) {
      this.#label = document.createElement('label'); this.#label.dataset.fieldLabel = '';
      this.#hint = document.createElement('small'); this.#hint.dataset.fieldHint = ''; this.#hint.id = `${this.#prefix}-hint`;
      this.#error = document.createElement('small'); this.#error.dataset.fieldError = ''; this.#error.id = `${this.#prefix}-error`;
      this.prepend(this.#label); this.append(this.#hint, this.#error);
    }
    this.#observer?.disconnect();
    this.#observer = new MutationObserver(() => this.render());
    this.#observer.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['id'] });
    this.render();
  }
  disconnectedCallback() { this.#observer?.disconnect(); this.#release(); }
  attributeChangedCallback() { if (this.isConnected && this.#label) this.render(); }
  #release() {
    if (!this.#control) return;
    const own = new Set([this.#hint.id, this.#error.id]);
    const remaining = (this.#control.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && !own.has(id));
    if (remaining.length) this.#control.setAttribute('aria-describedby', remaining.join(' ')); else this.#control.removeAttribute('aria-describedby');
    if (this.#previousInvalid === null) this.#control.removeAttribute('aria-invalid'); else this.#control.setAttribute('aria-invalid', this.#previousInvalid);
    this.#control = undefined;
  }
  render() {
    // Replacing a slotted control must not permanently remove generated labels.
    if (this.#label.parentElement !== this) this.prepend(this.#label);
    if (this.#hint.parentElement !== this) this.append(this.#hint);
    if (this.#error.parentElement !== this) this.append(this.#error);
    const control = this.querySelector('input:not([type=hidden]),textarea,select');
    if (this.firstElementChild !== this.#label) this.prepend(this.#label);
    if (control) {
      let anchor = control;
      while (anchor.parentElement !== this) anchor = anchor.parentElement;
      if (anchor.nextElementSibling !== this.#hint) anchor.after(this.#hint);
      if (this.#hint.nextElementSibling !== this.#error) this.#hint.after(this.#error);
    }
    if (control !== this.#control) {
      this.#release(); this.#control = control;
      this.#previousInvalid = control?.getAttribute('aria-invalid') ?? null;
    }
    const label = this.getAttribute('label') || '';
    const hint = this.getAttribute('hint') || '';
    const error = this.getAttribute('error') || '';
    for (const [element, text] of [[this.#label, label], [this.#hint, hint], [this.#error, error]]) {
      if (element.textContent !== text) element.textContent = text;
      element.hidden = !text;
    }
    if (!control) { this.#label.removeAttribute('for'); return; }
    if (!control.id) control.id = `${this.#prefix}-control`;
    this.#label.htmlFor = control.id;
    const own = new Set([this.#hint.id, this.#error.id]);
    const descriptions = (control.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && !own.has(id));
    if (hint) descriptions.push(this.#hint.id);
    if (error) descriptions.push(this.#error.id);
    if (descriptions.length) control.setAttribute('aria-describedby', descriptions.join(' ')); else control.removeAttribute('aria-describedby');
    if (error) control.setAttribute('aria-invalid', 'true');
    else if (this.#previousInvalid !== null) control.setAttribute('aria-invalid', this.#previousInvalid);
    else control.removeAttribute('aria-invalid');
  }
}
customElements.define('base-field', BaseField);
