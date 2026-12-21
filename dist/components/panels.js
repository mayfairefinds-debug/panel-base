import { DOCK_EDGES } from '../core/docking.js';
import {RESIZE_EDGES,resizePanelRect} from '../core/panel-geometry.js';
import { PANEL_PLACEMENTS, clampPosition } from '../core/layout.js';
import '../atoms/tab.js';
import '../atoms/icon.js';
import '../atoms/summary.js';
import './preview.js';
import { normalizeSummary, summaryDescription } from '../core/summary.js';
import { panelStyles } from './panel-styles.js';

let layer = 10;

/** A content container. Docking changes geometry, never its slotted content. */
export class BasePanel extends HTMLElement {
  static observedAttributes = ['edge', 'open', 'title', 'tab', 'icon', 'minimized', 'minimize-presentation', 'summary-detail', 'tab-detail', 'hidden', 'placement', 'layout', 'data-panel-tab-inactive', 'data-panel-owner-suspended', 'data-panel-owner-no-space', 'data-panel-owned-direction'];
  #controller;
  #drag;
  #returnFocus;
  #summary;
  #formAnimation;
  #bodyObserver;
  #context;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>${panelStyles}</style>
      <base-tab class="tab" part="tab" exportparts="control:tab-control,label:tab-label"></base-tab>
      <section class="shell" part="shell" data-atom="surface">
        <header part="header">
          <div class="handle" tabindex="0" aria-label="Move panel with arrow keys">
            <span class="grip" aria-hidden="true"></span><span class="title" part="title"></span>
          </div>
          <slot class="group-tab-slot" name="group-tabs"></slot>
          <slot class="header-tab-slot" name="header-tabs"></slot>
          <div class="actions">
            <select class="location" data-atom="select" aria-label="Panel location">${PANEL_PLACEMENTS.map(edge => `<option value="${edge}">${edge === 'floating' ? 'Float' : edge === 'bar' ? 'Top bar' : edge}</option>`).join('')}</select>
            <button type="button" class="minimize" part="minimize" data-atom="icon-button" data-variant="quiet" aria-label="Minimize panel"><base-icon name="minus" aria-hidden="true"></base-icon></button>
            <button type="button" class="close" part="close" data-atom="icon-button" data-variant="quiet" aria-label="Close panel"><base-icon name="close" aria-hidden="true"></base-icon></button>
          </div>
        </header>
        <div class="body" part="body" data-atom="scroll" tabindex="0"><slot></slot></div>
      </section>
      <section class="mini" part="minimized" data-atom="surface" hidden>
        <div class="mini-head"><div class="mini-handle" tabindex="0" aria-label="Move minimized panel with arrow keys"><span class="grip" aria-hidden="true"></span><span class="mini-label"></span></div><button type="button" class="mini-close" data-atom="icon-button" data-variant="quiet" aria-label="Close panel"><base-icon name="close" aria-hidden="true"></base-icon></button></div>
        <button type="button" class="mini-open" part="restore"><base-icon class="mini-icon" aria-hidden="true"></base-icon><base-summary class="mini-summary"></base-summary></button>
      </section>
      <base-preview><base-summary class="preview-summary" detail="preview"></base-summary></base-preview>`;
    for(const edge of RESIZE_EDGES){
      const resize=document.createElement('button');resize.type='button';resize.className='resize-handle';resize.dataset.edge=edge;
      resize.setAttribute('aria-label',`Resize panel ${edge}; arrow keys adjust edge`);resize.textContent=edge==='se'?'⌟':'';
      this.shadowRoot.querySelector('.shell').append(resize);
    }
  }

  connectedCallback() {
    this.#controller?.abort();
    this.#controller = new AbortController();
    const on = (target, type, handler) => target.addEventListener(type, handler, { signal: this.#controller.signal });
    const root = this.shadowRoot;
    const updateHeader=()=>{
      for(const [name,attribute] of [['group-tabs','data-panel-group-tabs'],['header-tabs','data-panel-header-tabs']]) {
        const present=root.querySelector(`slot[name="${name}"]`).assignedElements().length>0;
        if(this.hasAttribute(attribute)!==present)this.toggleAttribute(attribute,present);
      }
    };
    for(const slot of root.querySelectorAll('slot[name]'))on(slot,'slotchange',updateHeader);
    updateHeader();
    on(root.querySelector('.tab'), 'click', () => this.toggle());
    on(root.querySelector('.close'), 'click', () => this.close());
    on(root.querySelector('.minimize'), 'click', () => this.minimize());
    on(root.querySelector('.mini-close'), 'click', () => this.close());
    on(root.querySelector('.mini-open'), 'click', () => this.restore());
    on(root.querySelector('select'), 'change', event => this.dock(event.target.value));
    on(this, 'pointerdown', () => { this.#formAnimation?.cancel(); this.raise(); });
    // Compact bar actions extend outside the header: keep them reachable above floating panels.
    const raiseBarHeader = () => { if (this.getAttribute('placement') === 'bar') this.raise(); };
    on(root.querySelector('header'), 'focusin', raiseBarHeader);
    on(root.querySelector('header'), 'pointerenter', raiseBarHeader);
    for (const handle of root.querySelectorAll('.handle,.mini-handle')) {
      on(handle, 'pointerdown', event => {
        if (this.isPinned || event.button !== 0) return;
        const rect = this.getBoundingClientRect();
        this.#drag = { x: event.clientX - rect.left, y: event.clientY - rect.top, startX: event.clientX, startY: event.clientY, bar: this.getAttribute('placement') === 'bar', attached:this.hasAttribute('edge')||this.getAttribute('layout')==='stack', moved:false };
        handle.setPointerCapture(event.pointerId);
      });
      on(handle, 'pointermove', event => {
        if (!this.#drag) return;
        if(this.isPinned||this.hidden){this.#drag=undefined;this.dispatchEvent(new CustomEvent('panel-drag-end',{bubbles:true,composed:true}));return;}
        if (!this.#drag.moved && Math.hypot(event.clientX-this.#drag.startX,event.clientY-this.#drag.startY)<5)return;
        this.#drag.moved=true;
        if (this.#drag.bar || this.#drag.attached) {
          if (Math.hypot(event.clientX - this.#drag.startX, event.clientY - this.#drag.startY) < 5) return;
          this.detach();const scale=Number(this.parentElement.dataset.canvasScale)||1;this.#drag.x=Math.min(this.#drag.x,this.offsetWidth*scale-20);this.#drag.y=Math.min(this.#drag.y,20*scale);this.#drag.bar = this.#drag.attached = false;
        }
        const rect = this.parentElement.getBoundingClientRect();
        const scale = Number(this.parentElement.dataset.canvasScale) || 1;
        this.dispatchEvent(new CustomEvent('panel-drag',{bubbles:true,composed:true,detail:{x:event.clientX,y:event.clientY}}));
        this.move((event.clientX - rect.left - this.#drag.x) / scale, (event.clientY - rect.top - this.#drag.y) / scale);
      });
      on(handle, 'pointerup', event => {
        if (!this.#drag) return;
        const moved = this.#drag.moved;
        this.#drag = undefined;
        if (moved) this.dispatchEvent(new CustomEvent('panel-drop', { bubbles: true, composed: true, detail: { x: event.clientX, y: event.clientY } }));
        this.dispatchEvent(new CustomEvent('panel-drag-end',{bubbles:true,composed:true}));
        this.changed('Moved');
      });
      on(handle, 'lostpointercapture', () => { this.#drag = undefined;this.dispatchEvent(new CustomEvent('panel-drag-end',{bubbles:true,composed:true})); });
      on(handle,'pointercancel',()=>{this.#drag=undefined;this.dispatchEvent(new CustomEvent('panel-drag-end',{bubbles:true,composed:true}));});
      on(handle, 'keydown', event => {
        if(this.isPinned)return;
        if(event.key.startsWith('Arrow')&&(this.hasAttribute('edge')||this.getAttribute('layout')==='stack'))this.detach();
        if (this.getAttribute('placement') === 'bar') {
          if (event.key === 'ArrowDown') { event.preventDefault(); this.dock('floating'); this.focusTitle(); }
          else if (['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); this.dispatchEvent(new CustomEvent('panel-bar-shift', { bubbles: true, composed: true, detail: { direction: event.key === 'ArrowLeft' ? -1 : 1 } })); }
          return;
        }
        const directions = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
        const delta = directions[event.key];
        if (!delta) return;
        event.preventDefault();
        this.move(this.offsetLeft + delta[0], this.offsetTop + delta[1]);
        this.changed('Moved');
      });
    }
    for(const resize of root.querySelectorAll('.resize-handle')){
      let sizing;
      on(resize,'pointerdown',event=>{if(event.button!==0||!this.canResize)return;event.preventDefault();
        if(this.getAttribute('layout')==='stack'&&!this.hasAttribute('edge')||this.getAttribute('placement')==='bar')this.detach();
        sizing={x:event.clientX,y:event.clientY,rect:{x:this.offsetLeft,y:this.offsetTop,width:this.offsetWidth,height:this.offsetHeight}};
        resize.setPointerCapture(event.pointerId);
      });
      on(resize,'pointermove',event=>{if(!sizing)return;const scale=Number(this.parentElement.dataset.canvasScale)||1;
        this.resizeEdge(resize.dataset.edge,(event.clientX-sizing.x)/scale,(event.clientY-sizing.y)/scale,sizing.rect);
      });
      on(resize,'pointerup',()=>{if(sizing){sizing=undefined;this.changed('Resized');}});
      on(resize,'lostpointercapture',()=>{sizing=undefined;});on(resize,'pointercancel',()=>{sizing=undefined;});
      on(resize,'keydown',event=>{const delta={ArrowRight:[10,0],ArrowLeft:[-10,0],ArrowDown:[0,10],ArrowUp:[0,-10]}[event.key];if(!delta||!this.canResize)return;
        event.preventDefault();if(this.getAttribute('layout')==='stack'&&!this.hasAttribute('edge')||this.getAttribute('placement')==='bar')this.detach();this.resizeEdge(resize.dataset.edge,...delta);this.changed('Resized');
      });
    }
    this.#bodyObserver?.disconnect();this.#bodyObserver=new ResizeObserver(()=>this.updateContext());this.#bodyObserver.observe(root.querySelector('.body'));
    const preview = root.querySelector('base-preview');
    for (const trigger of [root.querySelector('.tab'), root.querySelector('.mini')]) {
      const show = () => { if (this.hasAttribute('minimized') || this.hasAttribute('edge')&&!this.hasAttribute('open')) preview.show(trigger); };
      on(trigger, 'pointerenter', show);
      on(trigger, 'focusin', show);
      on(trigger, 'pointerleave', preview.scheduleHide);
      on(trigger, 'focusout', () => preview.scheduleHide());
    }
    on(window, 'resize', () => {
      if (!this.hidden && !this.hasAttribute('edge')) this.fitPosition();
    });
    this.sync();
    requestAnimationFrame(() => {
      if (this.isConnected && !this.hidden && !this.hasAttribute('edge')) this.fitPosition();
    });
  }
  disconnectedCallback() { this.#bodyObserver?.disconnect();this.#controller?.abort(); this.#drag = undefined; this.#formAnimation?.cancel(); this.shadowRoot.querySelector('base-preview').hide(); }
  attributeChangedCallback() { this.sync(); }

  sync() {
    const root = this.shadowRoot;
    this.updateContext();
    const title = this.getAttribute('title') || 'Untitled';
    const edge = this.getAttribute('edge');
    const opened = this.hasAttribute('open');
    const minimized = this.hasAttribute('minimized') && (!edge || this.getAttribute('minimize-presentation')==='icon');
    root.querySelector('.title').textContent = title;
    const tab = root.querySelector('.tab');
    tab.setAttribute('label', this.getAttribute('tab') || title);
    tab.setAttribute('edge', this.getAttribute('data-panel-owned-direction')==='outward' ? DOCK_EDGES[edge]?.opposite || 'left' : edge || 'left');
    tab.setAttribute('accessible-label', `${title} flyout`);
    tab.setAttribute('icon', this.#summary?.icon || this.getAttribute('icon') || 'grid');
    tab.setAttribute('summary-detail', this.getAttribute('tab-detail') || 'auto');
    tab.summary = this.#summary || null;
    tab.expanded = opened;
    const suspended=this.hasAttribute('data-panel-owner-suspended'),noSpace=this.hasAttribute('data-panel-owner-no-space');
    tab.inert=minimized||suspended;
    const shell = root.querySelector('.shell');
    shell.inert = (Boolean(edge) && !opened) || minimized || suspended || noSpace;
    shell.setAttribute('aria-label', title);
    const bar = this.getAttribute('placement') === 'bar';
    root.querySelector('.handle').setAttribute('aria-label', bar ? `${title}: drag to move; Left/Right reorder; Down floats` : `Move ${title} with arrow keys`);
    const barOption = root.querySelector('option[value=bar]');
    barOption.disabled = !this.parentElement?.hasAttribute('data-panel-bars');
    root.querySelector('select').value = bar ? 'bar' : edge || 'floating';
    const mini = root.querySelector('.mini');
    mini.hidden = !minimized;mini.inert=suspended;
    root.querySelector('.mini-label').textContent = title;
    root.querySelector('.mini-summary').data = this.summary;
    root.querySelector('.mini-icon').setAttribute('name',this.summary.icon||'grid');
    root.querySelector('.mini-summary').setAttribute('detail', this.getAttribute('summary-detail') || 'auto');
    root.querySelector('.preview-summary').data = this.summary;
    root.querySelector('.mini-open').setAttribute('aria-label', `Restore ${summaryDescription(this.summary)}`);
    if (opened&&!minimized || (!edge && !minimized) || this.hidden) root.querySelector('base-preview').hide();
    if(this.hidden||suspended||noSpace||minimized||edge&&!opened)this.closePreviews();
  }
  get summary() { return this.#summary || normalizeSummary({ label: this.getAttribute('title') || 'Untitled', icon: this.getAttribute('icon') || 'grid' }); }
  set summary(value) { this.#summary = value === null ? undefined : normalizeSummary(value); this.sync(); }
  raise() { this.style.zIndex = String(++layer); }
  get tabElement() { return this.shadowRoot.querySelector('.tab'); }
  focusTitle() { if(this.hasAttribute('data-panel-owner-suspended')||this.hasAttribute('data-panel-owner-no-space'))return;this.shadowRoot.querySelector('.handle').focus({ preventScroll: true }); }
  // Passive owner layout constrains presentation without committing a user move.
  fitPosition() {
    const parent=this.parentElement;
    if(!parent || this.hasAttribute('edge') || this.getAttribute('placement')==='bar' || this.getAttribute('layout')==='stack' || this.hidden)return;
    const limit=clampPosition(Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER,this.offsetWidth,this.offsetHeight,parent.clientWidth,parent.clientHeight);
    const top=Number.parseFloat(parent.style.getPropertyValue('--panel-bar-height'))||0;
    this.style.setProperty('--fit-max-x',`${limit.x}px`);
    this.style.setProperty('--fit-max-y',`${Math.max(top,limit.y)}px`);
    this.style.setProperty('--fit-min-y',`${top}px`);
    this.setAttribute('data-panel-fit','');
  }
  move(x, y) {
    const parent = this.parentElement;
    if (!parent || this.hasAttribute('minimized')&&this.getAttribute('minimize-presentation')==='icon' || this.getAttribute('placement') === 'bar' || this.getAttribute('layout') === 'stack') return;
    const position = clampPosition(x, y, this.offsetWidth, this.offsetHeight, parent.clientWidth, parent.clientHeight);
    this.style.setProperty('--x', `${position.x}px`);
    this.style.setProperty('--y', `${Math.max(position.y, Number.parseFloat(parent.style.getPropertyValue('--panel-bar-height')) || 0)}px`);
    this.fitPosition();
  }
  closePreviews(){for(const preview of this.querySelectorAll('base-preview'))preview.hide();this.shadowRoot.querySelector('base-preview').hide();}
  get isPinned(){return this.hasAttribute('pinned')||this.hasAttribute('data-panel-group-pinned');}
  get canResize(){return !this.hasAttribute('data-panel-owner-suspended')&&!this.hasAttribute('data-panel-owner-no-space')&&!!this.parentElement&&this.getAttribute('resizable')!=='false'&&!this.hasAttribute('minimized')&&!this.isPinned;}
  get layoutContext(){return this.#context;}
  updateContext(){
    const body=this.shadowRoot.querySelector('.body'),width=body.clientWidth,height=body.clientHeight;
    const value={width,height,placement:this.getAttribute('edge')||this.getAttribute('placement')||'floating',visible:!this.hasAttribute('data-panel-owner-suspended')&&!this.hasAttribute('data-panel-owner-no-space')&&!this.hidden&&!this.hasAttribute('data-panel-tab-inactive')&&!this.hasAttribute('minimized')&&(!this.hasAttribute('edge')||this.hasAttribute('open')),size:width<480?'compact':width<800?'regular':'wide'};
    if(JSON.stringify(value)===JSON.stringify(this.#context))return;
    this.#context=Object.freeze(value);this.dataset.panelSize=value.size;
    this.dispatchEvent(new CustomEvent('panel-layout',{detail:this.#context,bubbles:true,composed:true}));
  }
  detach(){
    this.closePreviews();
    const rect=this.getBoundingClientRect(),owner=this.parentElement.getBoundingClientRect(),scale=Number(this.parentElement.dataset.canvasScale)||1;
    const wasBar=this.getAttribute('placement')==='bar';
    this.setAttribute('free-layout','');this.removeAttribute('layout');this.removeAttribute('edge');this.removeAttribute('open');this.removeAttribute('placement');
    // Bar dimensions are temporary packing geometry, not the stored floating size.
    if(!wasBar){this.style.setProperty('--w',`${rect.width/scale}px`);this.style.setProperty('--h',`${rect.height/scale}px`);}
    this.move((rect.left-owner.left)/scale,(rect.top-owner.top)/scale);this.changed('Detached');
  }
  resizeEdge(edge,dx,dy,rect={x:this.offsetLeft,y:this.offsetTop,width:this.offsetWidth,height:this.offsetHeight}){
    if(!this.canResize)return;this.closePreviews();
    const parent=this.parentElement,top=Number.parseFloat(parent.style.getPropertyValue('--panel-bar-height'))||0;
    if(this.hasAttribute('data-panel-owned')){this.resize(Math.max(160,rect.width+(edge.includes('e')?dx:edge.includes('w')?-dx:0)),Math.max(80,rect.height+(edge.includes('s')?dy:edge.includes('n')?-dy:0)));return;}
    if(this.hasAttribute('edge')){
      const width=Math.max(160,Math.min(rect.width+(edge.includes('e')?dx:edge.includes('w')?-dx:0),parent.clientWidth-72));
      const height=Math.max(80,Math.min(rect.height+(edge.includes('s')?dy:edge.includes('n')?-dy:0),parent.clientHeight-top-40));
      this.resize(width,height);return;
    }
    const styles=getComputedStyle(this),maxWidth=Math.max(0,parent.clientWidth-2*(parseFloat(styles.getPropertyValue('--dock-gutter'))||36)),maxHeight=Math.max(0,parent.clientHeight-(parseFloat(styles.getPropertyValue('--dock-clearance'))||40));
    const next=resizePanelRect(rect,edge,dx,dy,{left:Math.max(0,rect.x+rect.width-maxWidth),top:Math.max(top,rect.y+rect.height-maxHeight),right:Math.min(parent.clientWidth,rect.x+maxWidth),bottom:Math.min(parent.clientHeight-28,rect.y+maxHeight)});
    this.style.setProperty('--w',`${next.width}px`);this.style.setProperty('--h',`${next.height}px`);this.move(next.x,next.y);
  }
  resize(width,height){
    if(!this.canResize)return;
    if(![width,height].every(Number.isFinite))throw new TypeError('Finite panel size required');
    if(this.hasAttribute('data-panel-owned')&&!this.dispatchEvent(new CustomEvent('panel-owned-resize-request',{bubbles:true,composed:true,cancelable:true,detail:{width:Math.max(160,width),height:Math.max(80,height)}})))return;
    if(this.getAttribute('placement')==='bar'||this.getAttribute('layout')==='stack'&&!this.hasAttribute('edge'))this.detach();
    if(this.hasAttribute('edge')){
      this.style.setProperty('--flyout-width',`${Math.max(160,width)}px`);
      this.style.setProperty('--flyout-height',`${Math.max(80,height)}px`);return;
    }
    this.resizeEdge('se',width-this.offsetWidth,height-this.offsetHeight);
  }
  dock(edge) {
    if (!PANEL_PLACEMENTS.includes(edge) || (edge === 'bar' && !this.parentElement?.hasAttribute('data-panel-bars'))) return;
    this.#formAnimation?.cancel();
    this.closePreviews();
    const wasVisible = !this.hidden && (!this.hasAttribute('edge') || this.hasAttribute('open')) && !this.hasAttribute('minimized');
    const rect = this.getBoundingClientRect();
    const parentRect = this.parentElement.getBoundingClientRect();
    this.hidden = false;
    this.shadowRoot.querySelector('base-preview').hide();
    this.removeAttribute('minimized');
    this.removeAttribute('placement');
    if (edge === 'bar') {
      this.removeAttribute('edge'); this.removeAttribute('open'); this.setAttribute('placement', 'bar');
    } else if (edge === 'floating') {
      this.setAttribute('free-layout','');this.removeAttribute('layout');
      this.removeAttribute('edge');
      this.removeAttribute('open');
      const scale = Number(this.parentElement.dataset.canvasScale) || 1;
      this.move(Math.max(0, (rect.left - parentRect.left) / scale), Math.max(0, (rect.top - parentRect.top) / scale));
    } else {
      this.setAttribute('edge', edge);
      this.setAttribute('open', '');
    }
    this.raise();
    this.changed('Docked');
    if (edge !== 'bar' && wasVisible) this.animateTransition(rect);
  }
  toggle() {
    if(this.hasAttribute('data-panel-owner-suspended'))return;
    if(this.hasAttribute('data-panel-owner-no-space')){this.tabElement.focus({preventScroll:true});return;}
    if (!this.hasAttribute('edge')) return this.restore();
    this.shadowRoot.querySelector('base-preview').hide();
    if (this.hasAttribute('open')) return this.close();
    this.#returnFocus = this.shadowRoot.querySelector('.tab');
    this.setAttribute('open', '');
    this.raise();
    this.shadowRoot.querySelector('.close').focus({ preventScroll: true });
    this.changed('Opened');
  }
  close() {
    this.closePreviews();
    this.shadowRoot.querySelector('base-preview').hide();
    if (this.hasAttribute('edge')) {
      this.removeAttribute('open');
      (this.#returnFocus || this.shadowRoot.querySelector('.tab')).focus({ preventScroll: true });
    } else {
      this.hidden = true;
      this.dispatchEvent(new CustomEvent('panel-closed', { bubbles: true, composed: true }));
    }
    this.changed('Closed');
  }
  minimize() {
    if(!this.dispatchEvent(new CustomEvent('panel-minimize-request',{bubbles:true,composed:true,cancelable:true})))return;
    this.minimizeTo('tile');
  }
  minimizeTo(target) {
    this.#formAnimation?.cancel();
    if(target==='icon'){
      this.hidden=false;this.setAttribute('minimize-presentation','icon');this.setAttribute('minimized','');
      this.raise();this.changed('Minimized');this.shadowRoot.querySelector('.mini-open').focus({preventScroll:true});return;
    }
    this.removeAttribute('minimize-presentation');
    if (this.getAttribute('placement') === 'bar') this.dock('floating');
    if (this.hasAttribute('edge')) return this.close();
    const previous = this.getBoundingClientRect();
    this.hidden = false;
    this.setAttribute('minimized', '');
    this.raise();
    this.shadowRoot.querySelector('.mini-open').focus({ preventScroll: true });
    this.changed('Minimized');
    this.animateForm(previous);
  }
  restore() {
    const icon=this.getAttribute('minimize-presentation')==='icon';this.#formAnimation?.cancel();
    const previous = this.getBoundingClientRect(), wasMinimized = this.hasAttribute('minimized');
    this.shadowRoot.querySelector('base-preview').hide();
    this.hidden = false;
    this.removeAttribute('minimized');
    this.removeAttribute('minimize-presentation');
    if (this.hasAttribute('edge')) this.setAttribute('open', '');
    else if(!this.hasAttribute('data-panel-tab-inactive'))this.fitPosition();
    this.raise(); this.focusTitle(); this.changed('Restored');
    if (wasMinimized && icon) this.animateTransition(previous);
    else if (wasMinimized && !icon && !this.hasAttribute('edge')) this.animateForm(previous);
  }
  animateForm(previous) {
    this.#formAnimation?.cancel();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || this.closest('[data-reduced-motion=true]')) return;
    const current = this.getBoundingClientRect();
    if (!previous.width || !current.width || !previous.height || !current.height) return;
    this.#formAnimation = this.animate([{ transform: `scale(${previous.width / current.width},${previous.height / current.height})`, opacity: .65, transformOrigin: '0 0' }, { transform: 'scale(1)', opacity: 1, transformOrigin: '0 0' }], { duration: 180, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  animateTransition(previous) {
    this.#formAnimation?.cancel();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || this.closest('[data-reduced-motion=true]')) return;
    const current = this.getBoundingClientRect();
    if (!previous.width || !current.width || !previous.height || !current.height) return;
    const dx = previous.left - current.left, dy = previous.top - current.top;
    const sx = previous.width / current.width, sy = previous.height / current.height;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2 && Math.abs(1 - sx) < 0.02 && Math.abs(1 - sy) < 0.02) return;
    this.#formAnimation = this.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})`, transformOrigin: '0 0' },
      { transform: 'translate(0,0) scale(1)', transformOrigin: '0 0' }
    ], { duration: 280, easing: 'cubic-bezier(.22,.8,.25,1)' });
  }
  changed(action) {
    this.dispatchEvent(new CustomEvent('panel-change', { bubbles: true, composed: true, detail: { action, title: this.getAttribute('title'), id: this.id } }));
  }
}
customElements.define('base-panel', BasePanel);
export { BaseTooltip } from './tooltip.js';
