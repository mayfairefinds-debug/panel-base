/** Decorative CSS animation; no measurements are inferred from this visual. */
export class BaseDisplay extends HTMLElement {
  static observedAttributes = ['label'];
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:block;color:var(--accent,#4b8062)}.stage{height:118px;position:relative;overflow:hidden;background:var(--subtle,#f7f8f6);border:1px solid var(--line,#dce3dd);border-radius:var(--radius,5px)}
      .label{position:absolute;top:8px;left:10px;color:var(--muted,#748078);font:9px ui-monospace,monospace;z-index:1}
      .orbit{position:absolute;left:50%;top:50%;width:76px;height:76px;margin:-38px;border:1px solid currentColor;border-radius:50%;opacity:.65}
      .orbit:before{content:'';position:absolute;inset:15px;border:1px dashed currentColor;border-radius:50%}.orbit:after{content:'';position:absolute;top:0;left:50%;width:6px;height:6px;border-radius:50%;background:currentColor;box-shadow:0 0 15px currentColor;transform:translate(-50%,-50%)}
      .orbit{animation:spin 12s linear infinite}.cross{position:absolute;left:50%;top:50%;width:10px;height:1px;background:currentColor;transform:translate(-50%,-50%)}.cross:after{content:'';position:absolute;width:1px;height:10px;background:currentColor;left:5px;top:-5px}
      .wave{display:none;position:absolute;inset:35px 15px 15px;align-items:center;justify-content:space-between;gap:4px}.wave i{flex:1;background:currentColor;height:var(--height);opacity:.6;animation:pulse 1.8s ease-in-out infinite alternate;animation-delay:var(--delay)}
      :host([mode=wave]) .wave{display:flex}:host([mode=wave]) .orbit,:host([mode=wave]) .cross{display:none}
      :host([paused]) *{animation-play-state:paused!important}@keyframes spin{to{transform:rotate(360deg)}}@keyframes pulse{to{transform:scaleY(.25);opacity:.2}}
      @media(prefers-reduced-motion:reduce){*{animation:none!important}}
    </style><div class="stage" part="stage"><span class="label"></span><div aria-hidden="true"><div class="orbit"></div><div class="cross"></div><div class="wave">${Array.from({length:24},(_,i)=>`<i style="--height:${20+(i*29)%70}%;--delay:-${i*.17}s"></i>`).join('')}</div></div></div>`;
  }
  connectedCallback() { this.render(); }
  attributeChangedCallback() { this.render(); }
  render() { this.shadowRoot.querySelector('.label').textContent = this.getAttribute('label') || 'Ambient display'; }
}
customElements.define('base-display', BaseDisplay);
