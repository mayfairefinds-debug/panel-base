if (!customElements.get('product-recommendations')) customElements.define('product-recommendations', class extends HTMLElement {
  connectedCallback() {
    if (this.controller || this.loaded) return;
    this.controller = new AbortController();
    this.observer = new IntersectionObserver(entries => {if (entries.some(e => e.isIntersecting)) {this.observer.disconnect();this.load();}}, {rootMargin: '200px'});
    this.observer.observe(this);
  }
  async load() {
    const controller = this.controller;
    try {
      const url = new URL(this.dataset.url, location.href);
      if (url.origin !== location.origin) return;
      const response = await fetch(url, {signal: controller.signal});
      if (!response.ok) throw Error('Recommendations unavailable');
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      const content = doc.querySelector('[data-recommendations-content]');
      if (!content || controller.signal.aborted || !this.isConnected) return;
      this.querySelector('[data-recommendations-content]').replaceChildren(...content.childNodes);this.loaded = true;
    } catch (error) {if (error.name !== 'AbortError') this.setAttribute('data-unavailable', '');}
  }
  disconnectedCallback() {this.observer?.disconnect();this.controller?.abort();this.controller = null;}
});
