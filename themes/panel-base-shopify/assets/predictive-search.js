if (!customElements.get('predictive-search')) customElements.define('predictive-search', class extends HTMLElement {
  connectedCallback() {
    if (this.controller) return;
    this.controller = new AbortController();this.version = 0;
    this.input = this.querySelector('input[type=search]');this.results = this.querySelector('[data-suggestions]');this.status = this.querySelector('[data-search-status]');
    for (const [name, value] of Object.entries({role: 'combobox', 'aria-autocomplete': 'list', 'aria-haspopup': 'dialog', 'aria-controls': this.results.id, 'aria-expanded': 'false'})) this.input.setAttribute(name, value);
    const options = {signal: this.controller.signal};
    this.input.addEventListener('input', () => {
      clearTimeout(this.timer);this.request?.abort();this.version++;
      this.close();
      if (this.input.value.trim()) this.timer = setTimeout(() => this.search(this.input.value.trim(), this.version), 180);
      else this.status.textContent = '';
    }, options);
    this.addEventListener('keydown', event => {
      if (event.key === 'Escape') {clearTimeout(this.timer);this.request?.abort();this.version++;this.close();this.input.focus();return;}
      if (!['ArrowDown', 'ArrowUp'].includes(event.key) || this.results.hidden) return;
      const links = [...this.results.querySelectorAll('a')], index = links.indexOf(document.activeElement);
      if (!links.length) return;
      event.preventDefault();
      const next = event.key === 'ArrowDown' ? index + 1 : index < 0 ? links.length - 1 : index - 1;
      if (next < 0) this.input.focus();else links[Math.min(next, links.length - 1)].focus();
    }, options);
    this.addEventListener('focusout', event => {if (!this.contains(event.relatedTarget)) {clearTimeout(this.timer);this.request?.abort();this.version++;this.close();}}, options);
  }
  close() {this.results.hidden = true;this.input.setAttribute('aria-expanded', 'false');this.input.removeAttribute('aria-busy');}
  async search(term, version) {
    this.request?.abort();const request = this.request = new AbortController();
    this.status.textContent = this.dataset.loading;this.input.setAttribute('aria-busy', 'true');
    try {
      const url = new URL(this.dataset.url, location.href);
      if (url.origin !== location.origin) throw Error('Invalid search origin');
      url.search = new URLSearchParams({q: term, section_id: 'predictive-search', 'resources[type]': 'query,product,collection,article,page', 'resources[limit]': '4'});
      const response = await fetch(url, {signal: request.signal});
      if (!response.ok) throw Error('Search unavailable');
      const document = new DOMParser().parseFromString(await response.text(), 'text/html'), content = document.querySelector('[data-predictive-content]');
      if (request.signal.aborted || version !== this.version || !this.isConnected) return;
      if (!content) throw Error('Missing results');
      this.results.replaceChildren(...content.childNodes);this.results.hidden = false;this.input.setAttribute('aria-expanded', 'true');this.status.textContent = '';this.input.removeAttribute('aria-busy');
    } catch (error) {if (error.name !== 'AbortError' && version === this.version) {this.close();this.status.textContent = this.dataset.error;}}
  }
  disconnectedCallback() {clearTimeout(this.timer);this.request?.abort();this.controller?.abort();this.controller = null;this.version++;this.close();
    for (const name of ['role', 'aria-autocomplete', 'aria-haspopup', 'aria-controls', 'aria-expanded']) this.input.removeAttribute(name);
  }
});
