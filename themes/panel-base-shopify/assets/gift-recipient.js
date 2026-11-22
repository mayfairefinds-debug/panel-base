if (!customElements.get('gift-recipient')) customElements.define('gift-recipient', class extends HTMLElement {
  connectedCallback() {
    if (this.controller) return;
    this.controller = new AbortController();
    const toggle = this.querySelector('[data-recipient-toggle]'), fields = this.querySelector('[data-recipient-fields]');
    const date = this.querySelector('[data-recipient-date]');
    const localDate = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const now = new Date(), end = new Date(now);end.setDate(end.getDate() + 90);
    date.min = localDate(now);date.max = localDate(end);
    this.querySelector('[data-recipient-offset]').value = String(now.getTimezoneOffset());
    const update = () => {
      fields.hidden = !toggle.checked;
      for (const input of fields.querySelectorAll('input,textarea')) input.disabled = !toggle.checked;
      this.querySelector('[data-recipient-email]').required = toggle.checked;
    };
    toggle.addEventListener('change', update, {signal: this.controller.signal});update();
  }
  disconnectedCallback() {this.controller?.abort();this.controller = null;}
});
