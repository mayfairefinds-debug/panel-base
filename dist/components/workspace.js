import {PanelOwnership} from './panel-ownership.js';
import {PanelGroupTabs} from './panel-group-tabs.js';
import {panelGroups,linkedPanels,groupDelta,attachedPositions} from '../core/panel-groups.js';
import {panelLayout,MINIMIZE_TARGETS} from '../core/panel-settings.js';
import { barPositions } from '../core/layout.js';
import { DOCK_EDGES, tabOffsets, tabPositions } from '../core/docking.js';

/** Owner-scoped workspace policy. No demo IDs, storage or business data. */
export class PanelWorkspace {
  #root;
  #ownership;
  #options;
  #abort = new AbortController();
  #resize;
  #mutations;
  #frame;
  #observed = new Set();
  #disposed = false;
  #dockPreview;
  #dragPanel;
  #groups=[];
  #groupTabs;
  #positions=new Map();
  #groupGesture;
  #groupMutation=false;

  constructor(root, options = {}) {
    if (!(root instanceof HTMLElement)) throw new TypeError('Workspace requires a host element');
    this.#root = root;
    this.#ownership = new PanelOwnership(root,()=>this.schedule());
    this.#groupTabs = new PanelGroupTabs(this);
    this.#options = { tabStart: 20, tabGap: 8, stackBelow: 700, minimizeTo:'icons-bottom' };
    this.configure(options);
    this.#resize = new ResizeObserver(() => this.schedule());
    this.#resize.observe(root);
    this.#mutations = new MutationObserver(records => {if(records.some(record=>record.type==='childList'||record.target===root||record.target.parentElement===root))this.schedule();});
    this.#mutations.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['edge', 'title', 'tab', 'hidden', 'minimized', 'placement', 'bar-order', 'bar-align', 'pinned', 'open', 'style', 'class', 'inert', 'data-panel-tab-inactive'] });
    root.addEventListener('panel-change', event => {
      if(['Docked','Detached'].includes(event.detail.action))this.#ownership.release(event.target);

      if(!this.#groupMutation){
        const tabbed=this.#groups.find(group=>group.presentation==='tabs'&&group.members.includes(event.target.id));
        if(tabbed){
          const active=this.panels.find(panel=>panel.id===tabbed.active);
          if(['Restored','Opened'].includes(event.detail.action)&&active!==event.target){
            if(active)this.#groupTabs.copyFrame(active,event.target);
            event.target.hidden=false;event.target.removeAttribute('minimized');event.target.removeAttribute('minimize-presentation');
            if(event.target.hasAttribute('edge'))event.target.setAttribute('open','');
            tabbed.active=event.target.id;
          }
          this.#groupTabs.sync(this.#groups);
        }
        if(event.detail.action==='Moved'){this.#groupGesture=event.target;this.#syncGroupMovement();}
        if(event.detail.action==='Resized')for(const group of this.#groups.filter(g=>g.attachment!=='none'&&g.members.includes(event.target.id)))try{this.attachGroup(group.id,group.attachment);}catch(error){root.dispatchEvent(new CustomEvent('panel-group-error',{detail:error.message}));}
        if(['Docked','Detached'].includes(event.detail.action)&&event.target.hasAttribute('edge')){let changed=false;this.#groups=this.#groups.map(group=>{if(group.locked&&group.members.includes(event.target.id)){changed=true;return {...group,locked:false,attachment:'none'};}return group;});if(changed)this.#groupsChanged();}
      }
      if(this.#ownership.size)this.#layoutOwnership();
      this.schedule();
    }, { signal: this.#abort.signal });
    root.addEventListener('panel-minimize-request',event=>{
      const panel=event.target;if(!this.panels.includes(panel))return;event.preventDefault();
      this.minimizePanel(panel);
      this.layout();
    },{signal:this.#abort.signal});
    for(const type of ['resize','scroll'])window.addEventListener(type,()=>this.schedule(),{signal:this.#abort.signal,passive:true});
    root.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const active=event.composedPath().find(node=>this.panels.includes(node));
      const opened = this.panels.filter(panel => panel.hasAttribute('edge') && panel.hasAttribute('open') && !panel.hidden && !panel.hasAttribute('minimized') && !panel.hasAttribute('data-panel-tab-inactive') && !panel.hasAttribute('data-panel-owner-suspended') && !panel.hasAttribute('data-panel-owner-no-space'));
      const branch=active?opened.filter(panel=>this.#ownership.branch(panel).includes(active)):[];
      const ordered=(branch.length?branch:opened).sort((a,b)=>(branch.length?this.#ownership.depth(b)-this.#ownership.depth(a):0)||Number(b.style.zIndex)-Number(a.style.zIndex));
      if (ordered[0]) { event.preventDefault(); ordered[0].close(); }
    }, { signal: this.#abort.signal });
    this.#dockPreview=document.createElement('div');this.#dockPreview.dataset.panelDockPreview='';this.#dockPreview.hidden=true;
    this.#dockPreview.setAttribute('aria-hidden','true');this.#dockPreview.style.cssText='position:absolute;pointer-events:none;z-index:2147483646;border:2px solid var(--accent,#4b8062);background:color-mix(in srgb,var(--accent,#4b8062) 12%,transparent);border-radius:6px';root.append(this.#dockPreview);
    root.addEventListener('panel-drag',event=>{
      if(!this.panels.includes(event.target))return;this.#dragPanel=event.target;this.#groupGesture=event.target;this.schedule();
      const target=this.dropTarget(event.detail),preview=this.#dockPreview;preview.hidden=!target;if(!target)return;
      const w=root.clientWidth,h=root.clientHeight,bar=Number.parseFloat(root.style.getPropertyValue('--panel-bar-height'))||0;
      const styles=getComputedStyle(event.target),px=(token,fallback)=>{const value=styles.getPropertyValue(token).trim();return /^\d+(?:\.\d+)?px$/.test(value)?parseFloat(value):fallback;};
      const inset=px('--dock-inset',28),gutter=px('--dock-gutter',36),side=['left','right'].includes(target);
      const width=target==='bar'?w:Math.max(0,Math.min(px('--flyout-width',side?px('--flyout-size',320):px('--flyout-span',550)),w-2*gutter));
      const height=target==='bar'?bar:Math.max(0,Math.min(px('--flyout-height',side?px('--flyout-span',h-bar-2*inset):px('--flyout-size',220)),h-px('--dock-clearance',40)));
      Object.assign(preview.style,{left:`${target==='right'?w-width:side||target==='bar'?0:gutter}px`,top:`${target==='bottom'?h-height:target==='bar'?0:bar+(side?inset:0)}px`,width:`${width}px`,height:`${height}px`});preview.dataset.edge=target;
    },{signal:this.#abort.signal});
    root.addEventListener('panel-drag-end',()=>{this.#dragPanel=null;this.#dockPreview.hidden=true;},{signal:this.#abort.signal});
    root.addEventListener('panel-drop',event=>{
      const panel=event.target,target=this.dropTarget(event.detail);this.#dockPreview.hidden=true;
      if(!this.panels.includes(panel)||!target||panel.hasAttribute('pinned'))return;
      if(target==='bar'){
        panel.removeAttribute('bar-align');const entries=this.barPanels.filter(item=>item!==panel);
        const index=entries.findIndex(item=>{const bounds=item.getBoundingClientRect();return event.detail.y<bounds.top+bounds.height&&event.detail.x<bounds.left+bounds.width/2;});
        entries.splice(index<0?entries.length:index,0,panel);entries.forEach((item,i)=>item.setAttribute('bar-order',String(i)));
      }
      panel.dock(target);this.layout();
    },{signal:this.#abort.signal});
    root.addEventListener('panel-bar-shift', event => {
      const entries = this.barPanels, index = entries.indexOf(event.target), next = index + event.detail.direction;
      if (index < 0 || next < 0 || next >= entries.length || event.target.hasAttribute('pinned')) return;
      event.target.removeAttribute('bar-align');
      [entries[index], entries[next]] = [entries[next], entries[index]];
      entries.forEach((item, i) => item.setAttribute('bar-order', String(i)));
      this.layout(); event.target.changed('Moved');
    }, { signal: this.#abort.signal });
    root.addEventListener('pointerdown',event=>{const panel=event.composedPath().find(node=>this.panels.includes(node));if(panel&&this.#ownership.size)this.#ownership.raise(panel);},{signal:this.#abort.signal});
    root.addEventListener('panel-owned-resize-request',event=>{if(this.#ownership.resize(event.target,event.detail.width,event.detail.height)){event.preventDefault();this.layout();}},{signal:this.#abort.signal});
    this.layout();
  }
  attachFlyout(panel,owner,placement={}){
    if(this.#disposed)throw new Error('Workspace disposed');
    if(this.#groups.some(group=>(group.locked||group.presentation==='tabs')&&group.members.includes(panel?.id)))throw new TypeError('Release child from spatial/tabbed groups before attaching a flyout');
    const result=this.#ownership.attach(panel,owner,placement);this.layout();panel.changed('Owner attached');return result;
  }
  flyoutOwner(panel){return this.#ownership.get(panel);}
  releaseFlyout(panel){if(!this.#ownership.has(panel))return;const rect=panel.getBoundingClientRect();this.#ownership.release(panel);panel.detach();const root=this.#root.getBoundingClientRect(),scale=Number(this.#root.dataset.canvasScale)||1;panel.move((rect.left-root.left)/scale,(rect.top-root.top)/scale);this.layout();}
  #layoutOwnership(){
    const rect=this.#root.getBoundingClientRect(),scale=Number(this.#root.dataset.canvasScale)||1,view=this.#options.viewport?.getBoundingClientRect();
    const clamp=(value,min,max)=>Math.max(min,Math.min(max,value)),width=this.#root.clientWidth,height=this.#root.clientHeight;
    const left=clamp(view?(view.left-rect.left)/scale:0,0,width),top=clamp(Math.max(parseFloat(this.#root.style.getPropertyValue('--panel-bar-height'))||0,view?(view.top-rect.top)/scale:0),0,height);
    this.#ownership.layout({left,top,right:clamp(view?(view.right-rect.left)/scale:width,left,width),bottom:clamp(view?(view.bottom-rect.top)/scale:height,top,height)});
  }
  dropTarget({x,y}){
    const rect=this.#root.getBoundingClientRect();if(![x,y].every(Number.isFinite)||x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return null;
    const scale=Number(this.#root.dataset.canvasScale)||1,bar=(Number.parseFloat(this.#root.style.getPropertyValue('--panel-bar-height'))||0)*scale;
    if(this.#root.hasAttribute('data-panel-bars')&&y<=rect.top+bar)return 'bar';
    const distances=[['left',x-rect.left],['right',rect.right-x],['top',y-rect.top-bar],['bottom',rect.bottom-y]].filter(([,d])=>d>=0&&d<=24*scale).sort((a,b)=>a[1]-b[1]);
    return distances[0]?.[0]||null;
  }
  get panels() { return [...this.#root.querySelectorAll(':scope > base-panel')]; }
  get barPanels() { return this.panels.filter(panel => !panel.hasAttribute('data-panel-tab-inactive') && panel.getAttribute('placement') === 'bar' && !panel.hidden&&!panel.hasAttribute('minimized')).sort((a, b) => (Number(a.getAttribute('bar-order')) || 0) - (Number(b.getAttribute('bar-order')) || 0)); }
  get options() { return { ...this.#options }; }
  minimizePanel(panel){
    const target=this.#options.minimizeTo;
    if(this.#ownership.has(panel)&&target.startsWith('flyout-')){panel.close();return;}
    if(target.startsWith('icons-'))panel.minimizeTo('icon');
    else{
      if(panel.hasAttribute('minimized'))panel.restore();
      if(target.startsWith('flyout-')){
        if(!panel.hasAttribute('edge')){panel.style.setProperty('--flyout-width',`${panel.offsetWidth}px`);panel.style.setProperty('--flyout-height',`${panel.offsetHeight}px`);}
        panel.dock(target.slice(7));panel.close();
      }else panel.minimizeTo('tile');
    }
  }
  configure(options) {
    for (const key of Object.keys(options)) {
      if(key==='viewport'){if(!(options[key] instanceof HTMLElement))throw new TypeError('Workspace viewport must be an element');continue;}
      if(key==='minimizeTo'){if(!MINIMIZE_TARGETS.includes(options[key]))throw new TypeError('Invalid minimize target');continue;}
      if (!['tabStart', 'tabGap', 'stackBelow'].includes(key)) throw new TypeError(`Unknown workspace option: ${key}`);
      if (!Number.isFinite(options[key]) || options[key] < 0) throw new TypeError(`${key} must be a finite nonnegative number`);
    }
    const previous=this.#options.minimizeTo;this.#options = { ...this.#options, ...options };
    if(options.minimizeTo&&options.minimizeTo!==previous&&!options.minimizeTo.startsWith('icons-')){
      for(const panel of this.panels.filter(panel=>panel.hasAttribute('minimized')))this.minimizePanel(panel);
    }
    this.schedule();
    this.#root.dispatchEvent(new CustomEvent('workspace-settings-change',{detail:this.options}));
  }
  schedule() {
    if (this.#disposed || this.#frame !== undefined) return;
    this.#frame = requestAnimationFrame(() => { this.#frame = undefined; this.layout(); });
  }
  layout() {
    if (this.#disposed) return;
    this.#groupTabs.sync(this.#groups);
    const panels = this.panels;this.#syncGroupMovement();if(this.#dragPanel&&!panels.includes(this.#dragPanel)){this.#dockPreview.hidden=true;this.#dragPanel=null;}
    if (this.#root.hasAttribute('data-panel-bars')) {
      const bars = this.barPanels;
      const aligned = bars.findLastIndex(panel => panel.getAttribute('bar-align') === 'end');
      const packed = barPositions(bars.map(panel => Number.parseFloat(panel.style.getPropertyValue('--bar-preferred-width')) || 240), this.#root.clientWidth, { endIndex: aligned < 0 ? null : aligned });
      bars.forEach((panel, index) => {
        const position = packed.positions[index];
        for (const [key, value] of Object.entries(position)) panel.style.setProperty(`--bar-${key}`, `${value}px`);
      });
      this.#root.style.setProperty('--panel-bar-height', `${packed.height}px`);
      this.#root.style.setProperty('--workspace-top', `${packed.height}px`);
    }
    const stacked = this.#root.clientWidth < this.#options.stackBelow;
    const minimized=panels.filter(panel=>panel.hasAttribute('minimized')&&!panel.hidden&&!panel.hasAttribute('data-panel-tab-inactive'));
    const icons=this.#options.minimizeTo!=='tile';
    for(const panel of minimized){
      if(icons)panel.setAttribute('minimize-presentation','icon');else panel.removeAttribute('minimize-presentation');
    }
    if(icons&&minimized.length){
      const rect=this.#root.getBoundingClientRect(),scale=Number(this.#root.dataset.canvasScale)||1,viewport=this.#options.viewport?.getBoundingClientRect();
      const left=Math.max(0,(Math.max(0,viewport?.left||0)-rect.left)/scale),right=Math.min(this.#root.clientWidth,(Math.min(innerWidth,viewport?.right??innerWidth)-rect.left)/scale);
      const top=Math.max(Number.parseFloat(this.#root.style.getPropertyValue('--panel-bar-height'))||0,(Math.max(0,viewport?.top||0)-rect.top)/scale),bottom=Math.min(this.#root.clientHeight,(Math.min(innerHeight,viewport?.bottom??innerHeight)-rect.top)/scale);
      const size=44,gap=8,columns=Math.max(1,Math.floor((right-left-16+gap)/(size+gap))),rows=Math.ceil(minimized.length/columns),height=rows*(size+gap)-gap;
      const startY=this.#options.minimizeTo==='icons-center'?Math.max(top+8,top+(bottom-top-height)/2):Math.max(top+8,bottom-height-12);
      minimized.forEach((panel,index)=>{const row=Math.floor(index/columns),count=Math.min(columns,minimized.length-row*columns),width=count*(size+gap)-gap;
        panel.style.setProperty('--mini-x',`${Math.max(left+8,left+(right-left-width)/2)+(index%columns)*(size+gap)}px`);
        panel.style.setProperty('--mini-y',`${startY+row*(size+gap)}px`);
      });
    }
    for (const panel of panels) {
      if(this.#ownership.has(panel))continue;
      if(panel.hasAttribute('data-panel-tab-inactive'))continue;
      if (panel.getAttribute('placement') === 'bar') { panel.removeAttribute('layout'); continue; }
      if (stacked&&!panel.hasAttribute('free-layout')) { if (panel.getAttribute('layout') !== 'stack') panel.setAttribute('layout', 'stack'); }
      else panel.removeAttribute('layout');
      if ((!stacked||panel.hasAttribute('free-layout')) && !panel.hasAttribute('edge') && !panel.hidden) panel.fitPosition();
    }
    const targets = new Set([...panels, ...panels.map(panel => panel.tabElement).filter(Boolean)]);
    for (const target of this.#observed) if (!targets.has(target)) this.#resize?.unobserve(target);
    for (const target of targets) if (!this.#observed.has(target)) this.#resize?.observe(target);
    this.#observed = targets;
    for (const [name, edge] of Object.entries(DOCK_EDGES)) {
      const docked = panels.filter(panel => panel.getAttribute('edge') === name && !this.#ownership.has(panel)&& !panel.hidden&&!panel.hasAttribute('data-panel-tab-inactive')&&!panel.hasAttribute('minimized'));
      const lengths = docked.map(panel => {
        const tab = panel.tabElement;
        return tab ? (edge.axis === 'x' ? tab.offsetHeight : tab.offsetWidth) : 0;
      });
      const offsets = tabOffsets(lengths, { start: this.#options.tabStart, gap: this.#options.tabGap });
      const side=edge.axis==='x',styles=getComputedStyle(this.#root);
      const reserved=Number.parseFloat(this.#root.style.getPropertyValue('--workspace-top'))||0;
      const inset=Number.parseFloat(styles.getPropertyValue(side?'--dock-inset':'--dock-gutter'))||(side?28:36);
      const available=side?innerHeight-reserved-2*inset:Math.min(innerWidth,this.#root.clientWidth)-2*inset;
      const laneSize=Math.max(0,...docked.map(panel=>side?panel.tabElement?.offsetWidth||0:panel.tabElement?.offsetHeight||0));
      const positions=stacked?tabPositions(lengths,{available:Math.max(0,available),start:this.#options.tabStart,gap:this.#options.tabGap,laneSize}):offsets.map(offset=>({offset,laneOffset:0}));
      docked.forEach((panel,index)=>{panel.style.setProperty('--tab-offset',`${positions[index].offset}px`);panel.style.setProperty('--tab-lane-offset',`${positions[index].laneOffset}px`);});
      if(side)this.#root.style.setProperty(`--stack-${name}-gutter`,`${stacked?Math.max(Number.parseFloat(styles.getPropertyValue('--dock-gutter'))||36,...positions.map(position=>position.laneOffset+laneSize+this.#options.tabGap)):(Number.parseFloat(styles.getPropertyValue('--dock-gutter'))||36)}px`);
    }
    this.#groupTabs.sync(this.#groups);
    this.#layoutOwnership();
    this.#rememberPositions();
  }
  snapshot(){
    return panelLayout({version:1,groups:this.groups,workspace:{minimizeTo:this.#options.minimizeTo},panels:this.panels.map(panel=>({id:panel.id,edge:panel.getAttribute('edge'),placement:panel.getAttribute('placement'),barAlign:panel.getAttribute('bar-align'),barOrder:Number(panel.getAttribute('bar-order'))||0,open:panel.hasAttribute('open'),hidden:panel.hidden,minimized:panel.hasAttribute('minimized'),freeLayout:panel.hasAttribute('free-layout'),...Object.fromEntries([['x','--x'],['y','--y'],['w','--w'],['h','--h'],['flyoutWidth','--flyout-width'],['flyoutHeight','--flyout-height']].map(([key,token])=>[key,panel.style.getPropertyValue(token)]))}))});
  }
  applyLayout(value){
    const saved=panelLayout(value);this.#assertOwnedGroups(saved.groups);this.configure(saved.workspace);for(const state of saved.panels){const panel=this.panels.find(p=>p.id===state.id);if(!panel)continue;
      for(const [key,attribute]of [['edge','edge'],['placement','placement'],['barAlign','bar-align']]){if(state[key])panel.setAttribute(attribute,state[key]);else panel.removeAttribute(attribute);}
      panel.setAttribute('bar-order',String(state.barOrder));for(const [key,attribute]of [['open','open'],['minimized','minimized'],['freeLayout','free-layout']])panel.toggleAttribute(attribute,state[key]);panel.hidden=state.hidden;
      for(const [key,token]of [['x','--x'],['y','--y'],['w','--w'],['h','--h'],['flyoutWidth','--flyout-width'],['flyoutHeight','--flyout-height']]){if(state[key])panel.style.setProperty(token,state[key]);else panel.style.removeProperty(token);}
    }this.setGroups(saved.groups.map(group=>({...group,members:group.members.filter(id=>this.panels.some(panel=>panel.id===id))})).filter(group=>group.members.length));this.layout();
  }
  #assertOwnedGroups(groups){if(groups.some(group=>(group.locked||group.presentation==='tabs')&&group.members.some(id=>this.panels.some(panel=>panel.id===id&&this.#ownership.has(panel)))))throw new TypeError('Owned flyouts cannot join spatial/tabbed groups');}
  get groups(){return structuredClone(this.#groups);}
  get groupOperationActive(){return this.#groupMutation;}
  setGroups(value){
    const next=panelGroups(value);
    this.#assertOwnedGroups(next);
    for(const group of next)for(const id of group.members)if(!this.panels.some(panel=>panel.id===id))throw new TypeError('Group members must belong to this workspace');
    const entering=next.filter(group=>group.presentation==='tabs'&&!this.#groups.some(old=>old.id===group.id&&old.presentation==='tabs'&&JSON.stringify(old.members)===JSON.stringify(group.members)));
    for(const group of entering)if(group.members.some(id=>this.panels.find(panel=>panel.id===id).hasAttribute('pinned')))throw Error('Unpin members before tabbing them together');
    this.#groups=next;this.#groupMutation=true;
    try{this.#groupTabs.sync(this.#groups);for(const group of entering){const active=this.panels.find(panel=>panel.id===group.active);active.restore();if(active.hasAttribute('edge')||active.getAttribute('placement')==='bar')active.dock('floating');
      active.style.setProperty('--w',`${active.offsetWidth}px`);active.style.setProperty('--h',`${active.offsetHeight}px`);
    }this.#groupTabs.sync(this.#groups);}finally{this.#groupMutation=false;}
    this.#rememberPositions();this.#groupsChanged();
  }
  tabGroup(id,enabled=true){const group=this.#groups.find(group=>group.id===id);if(!group)throw TypeError('Unknown panel group');this.setGroups(this.groups.map(item=>item.id===id?{...item,presentation:enabled?'tabs':'separate',active:item.active||item.members[0]}:item));}
  selectGroupTab(id,panelId,focus=false){
    const group=this.#groups.find(group=>group.id===id&&group.presentation==='tabs');
    if(!group||!group.members.includes(panelId))throw TypeError('Choose a member of a tabbed group');
    const previous=this.panels.find(panel=>panel.id===group.active),panel=this.panels.find(panel=>panel.id===panelId);
    if(!panel)throw TypeError('Panel is no longer mounted');
    if(previous&&previous!==panel)this.#groupTabs.copyFrame(previous,panel);
    group.active=panelId;this.#groupTabs.sync(this.#groups);this.layout();
    if(focus)this.#groupTabs.focus(panel);this.#groupsChanged();
  }
  #groupsChanged(){this.#root.dispatchEvent(new CustomEvent('workspace-settings-change',{detail:this.options}));this.schedule();}
  #members(id){const group=this.#groups.find(group=>group.id===id);if(!group)throw new TypeError('Unknown panel group');return group.members.map(id=>this.panels.find(panel=>panel.id===id)).filter(Boolean);}
  #rect(panel){const pct=(raw,dim)=>parseFloat(raw)*dim/100;const number=(token,fallback,dim)=>{const raw=panel.style.getPropertyValue(token),value=parseFloat(raw);return Number.isFinite(value)?raw.trim().endsWith('%')?pct(raw,dim):value:fallback;};const w=this.#root.clientWidth,h=this.#root.clientHeight;return {x:number('--x',0,w),y:number('--y',0,h),width:panel.hasAttribute('minimized')?number('--w',360,w):panel.offsetWidth,height:panel.hasAttribute('minimized')?number('--h',300,h):panel.offsetHeight};}
  #bounds(){return {width:this.#root.clientWidth,height:this.#root.clientHeight-28,top:parseFloat(this.#root.style.getPropertyValue('--panel-bar-height'))||0};}
  #rememberPositions(){for(const panel of this.panels)this.#positions.set(panel.id,this.#rect(panel));}
  #setPositions(panels,positions){panels.forEach((panel,index)=>{panel.style.setProperty('--x',`${positions[index].x}px`);panel.style.setProperty('--y',`${positions[index].y}px`);});this.#rememberPositions();}
  moveGroup(id,dx,dy){const panels=this.#members(id);if(panels.some(panel=>panel.hasAttribute('pinned')||panel.hasAttribute('edge')||panel.getAttribute('placement')==='bar'))throw Error('Unpin and float group members before moving this group');const rects=panels.map(panel=>this.#rect(panel)),delta=groupDelta(rects,dx,dy,this.#bounds());this.#setPositions(panels,rects.map(r=>({x:r.x+delta.x,y:r.y+delta.y})));this.#groupsChanged();}
  lockGroup(id,locked){const panels=this.#members(id);if(locked&&panels.some(panel=>this.#ownership.has(panel)))throw new TypeError('Owned flyouts cannot join spatial groups');if(this.#groups.find(group=>group.id===id)?.presentation==='tabs')throw Error('Choose separate panels before locking positions');if(locked&&panels.some(panel=>panel.hasAttribute('pinned')||panel.hasAttribute('edge')||panel.getAttribute('placement')==='bar'))throw Error('Float and unpin members before locking their relative positions');if(locked)for(const panel of panels){const saved=this.#rect(panel),x=panel.hasAttribute('minimized')?saved.x:panel.offsetLeft,y=panel.hasAttribute('minimized')?saved.y:panel.offsetTop;panel.setAttribute('free-layout','');panel.removeAttribute('layout');panel.style.setProperty('--x',`${x}px`);panel.style.setProperty('--y',`${y}px`);}this.#groups=this.#groups.map(group=>group.id===id?{...group,locked:!!locked,attachment:'none'}:group);this.#rememberPositions();this.#groupsChanged();}
  attachGroup(id,direction){const panels=this.#members(id);if(panels.some(panel=>this.#ownership.has(panel)))throw new TypeError('Owned flyouts cannot join spatial groups');if(this.#groups.find(group=>group.id===id)?.presentation==='tabs')throw Error('Choose separate panels before attaching positions');if(panels.some(panel=>panel.hasAttribute('pinned')))throw Error('Unpin group members before attaching');const original=this.snapshot();this.#groupMutation=true;try{for(const panel of panels){panel.restore();if(panel.hasAttribute('edge')||panel.getAttribute('placement')==='bar')panel.dock('floating');panel.setAttribute('free-layout','');panel.removeAttribute('layout');}const positions=attachedPositions(panels.map(p=>this.#rect(p)),{...this.#bounds(),direction});this.#setPositions(panels,positions);this.#groups=this.#groups.map(group=>group.id===id?{...group,attachment:direction,locked:true}:group);}catch(error){this.applyLayout(original);throw error;}finally{this.#groupMutation=false;}this.#groupsChanged();}
  groupAction(id,action){if(!['minimize','restore','close'].includes(action))throw TypeError('Unknown group action');const tabbed=this.#groups.find(group=>group.id===id&&group.presentation==='tabs');if(tabbed){const active=this.panels.find(panel=>panel.id===tabbed.active);active?.[action]();this.#groupTabs.sync(this.#groups);this.#groupsChanged();return;}this.#groupMutation=true;try{for(const panel of this.#members(id))panel[action]();}finally{this.#groupMutation=false;}this.#rememberPositions();this.#groupsChanged();}
  #syncGroupMovement(){const selected=this.#groupGesture||this.#dragPanel;if(!selected){this.#rememberPositions();return;}this.#groupGesture=null;const before=this.#positions.get(selected.id),ids=linkedPanels(this.#groups,selected.id),panels=this.panels.filter(panel=>ids.includes(panel.id));if(!before||panels.length<2||selected.hasAttribute('edge')){this.#rememberPositions();return;}const current=this.#rect(selected),rects=panels.map(panel=>this.#positions.get(panel.id)||this.#rect(panel));const delta=panels.some(panel=>panel.hasAttribute('pinned'))?{x:0,y:0}:groupDelta(rects,current.x-before.x,current.y-before.y,this.#bounds());this.#setPositions(panels,rects.map(rect=>({x:rect.x+delta.x,y:rect.y+delta.y})));}
  dispose() {
    this.#disposed = true;
    this.#ownership.dispose();
    this.#abort.abort();
    this.#resize?.disconnect();
    this.#mutations?.disconnect();
    if (this.#frame !== undefined) cancelAnimationFrame(this.#frame);
    this.#observed.clear();this.#dockPreview?.remove();this.#groupTabs.dispose();
  }
}
