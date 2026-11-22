import { normalizeInk } from '../core/ink.js';
const NS = 'http://www.w3.org/2000/svg';
export function inkSVG(ink, { color = 'currentColor', width = 2.5 } = {}) {
  const value = normalizeInk(ink), svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${value.width} ${value.height}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Original handwriting');
  svg.style.cssText = 'display:block;width:100%;height:auto;max-height:260px';
  for (const stroke of value.strokes) {
    if (stroke.points.length === 1) { const p = stroke.points[0], dot = document.createElementNS(NS, 'circle'); dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); dot.setAttribute('r', width); dot.setAttribute('fill', color); svg.append(dot); }
    else for (let i = 1; i < stroke.points.length; i++) { const a = stroke.points[i - 1], b = stroke.points[i], line = document.createElementNS(NS, 'line'); for (const [name, value] of Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: color, 'stroke-width': width * (.5 + (a.p + b.p) / 2), 'stroke-linecap': 'round' })) line.setAttribute(name, value); svg.append(line); }
  }
  return svg;
}
/** Pen, touch and mouse input. Stores logical coordinates, pressure and timing. */
export class BaseInkPad extends HTMLElement {
  #value = normalizeInk({ width: 1000, height: 360, strokes: [] });
  #redo = []; #stroke; #abort; #started; #frame; #theme; #paintedColor;
  constructor() {
    super(); this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:block;min-width:0}.pad{display:block;width:100%;height:auto;aspect-ratio:1000/360;background:var(--subtle,#f7f8f6);border:1px solid var(--line,#dce3dd);border-radius:var(--radius,5px);touch-action:none;cursor:crosshair;color:var(--ink-color,var(--text,#25312c));background-image:linear-gradient(transparent calc(100% - 1px),var(--line,#dce3dd) 1px);background-size:100% 36px}.pad:focus-visible{outline:2px solid var(--accent,#4b8062);outline-offset:2px}:host([disabled]) .pad{pointer-events:none;opacity:.5}.hint{font:10px system-ui;color:var(--muted,#748078);margin-top:4px}
      </style><canvas class="pad" width="1000" height="360" tabindex="0" role="img" aria-label="Drawing surface. Use a pen, touch or mouse; typing is available in the Type tab."></canvas><div class="hint">Pen / touch / mouse · pressure captured when available</div>`;
  }
  connectedCallback() {
    this.#abort?.abort(); this.#abort = new AbortController(); const pad = this.shadowRoot.querySelector('.pad');
    const on = (type, fn) => pad.addEventListener(type, fn, { signal: this.#abort.signal });
    on('pointerdown', event => { if (this.hasAttribute('disabled') || event.button !== 0 || this.#stroke) return; event.preventDefault(); this.#started = event.timeStamp; this.#stroke = { pointer: event.pointerType, points: [] }; pad.setPointerCapture(event.pointerId); this.#point(event); });
    on('pointermove', event => { if (!this.#stroke || !pad.hasPointerCapture(event.pointerId)) return; const events = event.getCoalescedEvents?.() || [event]; for (const point of events.length ? events : [event]) this.#point(point); });
    on('pointerup', event => { if (!this.#stroke || !pad.hasPointerCapture(event.pointerId)) return; this.#point(event); this.#finish(); });
    on('pointercancel', () => this.#finish()); on('lostpointercapture', () => this.#finish());
    on('keydown', event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); event.shiftKey ? this.redo() : this.undo(); } });
    this.#theme?.disconnect(); this.#theme = new MutationObserver(() => { if (getComputedStyle(pad).color !== this.#paintedColor) this.#render(); });
    for (let owner = this; owner; owner = owner.parentElement) this.#theme.observe(owner, { attributes: true, attributeFilter: ['data-theme', 'style', 'class'] }); this.#render();
  }
  disconnectedCallback() { this.#finish(); this.#abort?.abort(); this.#theme?.disconnect(); cancelAnimationFrame(this.#frame); this.#frame = undefined; }
  #point(event) {
    if (this.#value.strokes.reduce((n, stroke) => n + stroke.points.length, 0) + this.#stroke.points.length >= 24000) { this.#finish(); return; }
    const rect = this.shadowRoot.querySelector('.pad').getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.#stroke.points.push({ x: Math.max(0, Math.min(this.#value.width, (event.clientX - rect.left) / rect.width * this.#value.width)), y: Math.max(0, Math.min(this.#value.height, (event.clientY - rect.top) / rect.height * this.#value.height)), p: event.pressure || .5, t: Math.max(0, event.timeStamp - this.#started) });
    if (!this.#frame) this.#frame = requestAnimationFrame(() => { this.#frame = undefined; this.#render(); });
  }
  #finish() { if (!this.#stroke) return; const stroke = this.#stroke; this.#stroke = undefined; if (stroke.points.length) { this.#value = normalizeInk({ ...this.#value, strokes: [...this.#value.strokes, stroke] }); this.#redo = []; this.#change(); } }
  #render() {
    const canvas = this.shadowRoot.querySelector('.pad'), context = canvas.getContext('2d');
    if (canvas.width !== this.#value.width) canvas.width = this.#value.width;
    if (canvas.height !== this.#value.height) canvas.height = this.#value.height;
    canvas.style.aspectRatio = `${this.#value.width}/${this.#value.height}`;
    this.#paintedColor = getComputedStyle(canvas).color;
    context.clearRect(0, 0, canvas.width, canvas.height); context.strokeStyle = context.fillStyle = this.#paintedColor; context.lineCap = 'round';
    for (const stroke of [...this.#value.strokes, ...(this.#stroke?.points.length ? [this.#stroke] : [])]) {
      const first = stroke.points[0]; context.beginPath(); context.arc(first.x, first.y, 1.25, 0, Math.PI * 2); context.fill();
      for (let i = 1; i < stroke.points.length; i++) { const a = stroke.points[i - 1], b = stroke.points[i]; context.lineWidth = 2.5 * (.5 + (a.p + b.p) / 2); context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke(); }
    }
  }
  #change() { this.#render(); this.dispatchEvent(new CustomEvent('ink-change', { bubbles: true, composed: true, detail: this.value })); }
  get value() { return structuredClone(this.#value); }
  set value(value) { this.#stroke = undefined; this.#value = normalizeInk(value); this.#redo = []; this.#render(); }
  undo() { this.#finish(); if (!this.#value.strokes.length) return; this.#redo.push(this.#value.strokes.at(-1)); this.#value = normalizeInk({ ...this.#value, strokes: this.#value.strokes.slice(0, -1) }); this.#change(); }
  redo() { if (!this.#redo.length) return; this.#value = normalizeInk({ ...this.#value, strokes: [...this.#value.strokes, this.#redo.pop()] }); this.#change(); }
  clear() { this.#stroke = undefined; this.#value = normalizeInk({ ...this.#value, strokes: [] }); this.#redo = []; this.#change(); }
}
customElements.define('base-ink-pad', BaseInkPad);
