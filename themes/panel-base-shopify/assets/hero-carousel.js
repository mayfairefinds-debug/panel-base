if (!customElements.get('storefront-hero')) customElements.define('storefront-hero', class extends HTMLElement {
  connectedCallback() {
    if (this._controller) return;
    this._slides = [...this.querySelectorAll('[data-hero-slide]')];
    this._track = this.querySelector('[data-hero-track]');
    if (!this._slides.length || !this._track) return;
    this._controller = new AbortController();
    const options = {signal: this._controller.signal};
    this._index = 0;
    this.setAttribute('data-enhanced', '');
    this.addEventListener('click', event => {
      const link = event.target.closest?.('a[data-step],a[data-to]');
      if (!link || !this.contains(link)) return;
      event.preventDefault();
      this._show(link.hasAttribute('data-step') ? this._index + Number(link.dataset.step) : Number(link.dataset.to));
    }, options);
    this._track.addEventListener('keydown', event => {
      if (event.target !== this._track || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      this._show(event.key === 'Home' ? 0 : event.key === 'End' ? this._slides.length - 1 : this._index + (event.key === 'ArrowRight' ? 1 : -1));
    }, options);
    this._track.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.target.closest?.('a,button,input,select,textarea')) return;
      this._pointer = {id: event.pointerId, x: event.clientX, y: event.clientY};
    }, options);
    this._track.addEventListener('pointerup', event => {
      const point = this._pointer;this._pointer = null;
      if (!point || point.id !== event.pointerId) return;
      const dx = event.clientX - point.x, dy = event.clientY - point.y;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) this._show(this._index + (dx < 0 ? 1 : -1));
    }, options);
    this._track.addEventListener('pointercancel', () => {this._pointer = null;}, options);
    this.addEventListener('shopify:block:select', event => {
      const slide = event.target.closest?.('[data-hero-slide]');
      const index = this._slides.indexOf(slide);
      if (index >= 0) this._show(index, false);
    }, options);
    this._show(0, false);
  }
  _show(index, announce = true) {
    this._animation?.cancel();
    this._index = (index + this._slides.length) % this._slides.length;
    this._slides.forEach((slide, i) => {
      if (i !== this._index && slide.contains(document.activeElement)) this._track.focus({preventScroll: true});
      slide.hidden = i !== this._index;slide.inert = i !== this._index;
    });
    const current = this._slides[this._index];
    this.dataset.current = String(this._index);
    this.querySelectorAll('[data-to]').forEach(link => {
      if (Number(link.dataset.to) === this._index) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    for (const link of this.querySelectorAll('[data-step]')) {
      const next = (this._index + Number(link.dataset.step) + this._slides.length) % this._slides.length;
      link.setAttribute('href', '#' + this._slides[next].id);
    }
    if (announce) {
      this.querySelector('[data-hero-status]').textContent = current.dataset.announcement;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this._animation = current.animate([{opacity: .5}, {opacity: 1}], {duration: 150, easing: 'cubic-bezier(.16,1,.3,1)'});
    }
  }
  disconnectedCallback() {
    this._controller?.abort();this._controller = null;
    this._animation?.cancel();this._pointer = null;
    for (const slide of this._slides || []) {slide.hidden = false;slide.inert = false;}
    this.removeAttribute('data-enhanced');
  }
});
