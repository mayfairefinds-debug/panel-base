import { tabOffsets } from '../core/docking.js';
import { flyoutPlacement, ownedFlyoutRect } from '../core/panel-geometry.js';

const bindings=new WeakMap();
const attributes=['edge','open','placement','layout','free-layout'];
const tokens=['x','y','width','height','close-x','close-y','tab-x','tab-y','closed-tab-x','closed-tab-y'];
/** Internal policy for existing direct-child BasePanels. Does not own content or storage. */
export class PanelOwnership {
  #root; #schedule; #links=new Map(); #addedTabIndex=false;
  constructor(root,schedule){this.#root=root;this.#schedule=schedule;}
  get size(){return this.#links.size;}
  has(panel){return this.#links.has(panel);}
  owner(panel){return this.#links.get(panel)?.owner ?? null;}
  get(panel){const link=this.#links.get(panel);return link?{owner:link.owner,placement:link.placement}:null;}
  attach(panel,owner,placement){
    const checked=flyoutPlacement(placement);
    if(panel===owner||panel?.localName!=='base-panel'||owner?.localName!=='base-panel'||panel.parentElement!==this.#root||owner.parentElement!==this.#root)throw new TypeError('Flyout and distinct owner must belong to this workspace');
    for(let ancestor=owner;ancestor;ancestor=this.owner(ancestor))if(ancestor===panel)throw new TypeError('Circular panel ownership');
    if([panel,owner].some(node=>bindings.has(node)&&bindings.get(node)!==this))throw new TypeError('Release foreign workspace ownership before reassignment');
    const previous=this.#links.get(panel);
    bindings.set(panel,this);
    this.#links.set(panel,{owner,placement:checked,original:previous?.original??new Map(attributes.map(name=>[name,panel.getAttribute(name)]))});
    panel.setAttribute('data-panel-owned','');panel.setAttribute('data-panel-owned-direction',checked.direction);panel.removeAttribute('placement');panel.removeAttribute('layout');panel.setAttribute('edge',checked.edge);
    this.#schedule();return checked;
  }
  release(panel,{restore=false}={}){
    const link=this.#links.get(panel);if(!link)return false;
    this.#links.delete(panel);bindings.delete(panel);
    for(const name of ['data-panel-owned','data-panel-owned-direction','data-panel-owner-suspended','data-panel-owner-no-space'])panel.removeAttribute(name);
    for(const token of tokens)panel.style.removeProperty(`--owned-${token}`);
    if(restore)for(const [name,value]of link.original)value===null?panel.removeAttribute(name):panel.setAttribute(name,value);
    panel.sync();this.#schedule();return true;
  }
  depth(panel){let depth=0;for(let owner=this.owner(panel);owner;owner=this.owner(owner))depth++;return depth;}
  branch(panel){const result=[];for(let item=panel;item;item=this.owner(item))result.unshift(item);return result;}
  raise(panel){for(const item of this.branch(panel))item.raise();}
  resize(panel,width,height){
    const link=this.#links.get(panel);if(!link)return false;
    const side=['left','right'].includes(link.placement.edge);
    this.attach(panel,link.owner,{...link.placement,depth:side?width:height,span:{unit:'px',value:side?height:width}});return true;
  }
  #available(panel){return panel?.parentElement===this.#root&&!panel.hidden&&!panel.hasAttribute('inert')&&!panel.hasAttribute('minimized')&&!panel.hasAttribute('data-panel-tab-inactive')&&!panel.hasAttribute('data-panel-owner-suspended')&&!panel.hasAttribute('data-panel-owner-no-space')&&panel.getClientRects().length>0&&getComputedStyle(panel).visibility==='visible'&&(!panel.hasAttribute('edge')||panel.hasAttribute('open'));}
  #focusFallback(owner){
    for(let candidate=owner;candidate;candidate=this.owner(candidate)){
      if(candidate.parentElement!==this.#root||candidate.hidden||candidate.hasAttribute('data-panel-tab-inactive')||candidate.hasAttribute('data-panel-owner-suspended')||candidate.hasAttribute('inert')||!candidate.getClientRects().length||getComputedStyle(candidate).visibility!=='visible')continue;
      if(candidate.hasAttribute('minimized'))candidate.shadowRoot.querySelector('.mini-open').focus({preventScroll:true});
      else if(candidate.hasAttribute('edge'))candidate.tabElement.focus({preventScroll:true});
      else candidate.focusTitle();
      return;
    }
    // A disappearing owner must not leave focus inside a suspended sibling.
    if(!this.#root.hasAttribute('tabindex')){this.#root.tabIndex=-1;this.#addedTabIndex=true;}
    this.#root.focus({preventScroll:true});
  }
  layout(bounds){
    const rootRect=this.#root.getBoundingClientRect(),scale=Number(this.#root.dataset.canvasScale)||1;
    const write=(panel,key,value)=>{const token=`--owned-${key}`,next=`${value}px`;if(panel.style.getPropertyValue(token)!==next)panel.style.setProperty(token,next);};
    const offsets=new Map(),groups=new Map();
    for(const [panel,link]of this.#links){let edges=groups.get(link.owner);if(!edges)groups.set(link.owner,edges=new Map());const siblings=edges.get(link.placement.edge)??[];siblings.push(panel);edges.set(link.placement.edge,siblings);}
    for(const edges of groups.values())for(const [edge,siblings]of edges){const side=['left','right'].includes(edge);const values=tabOffsets(siblings.map(panel=>side?panel.tabElement.offsetHeight:panel.tabElement.offsetWidth),{start:0,gap:8});siblings.forEach((panel,index)=>offsets.set(panel,values[index]));}
    const ordered=[...this.#links].sort(([a],[b])=>this.depth(a)-this.depth(b));
    for(const [panel,link]of ordered){
      if(panel.getAttribute('edge')!==link.placement.edge||panel.hasAttribute('placement')){this.release(panel);continue;}
      const focused=panel.matches(':focus-within'),suspended=panel.parentElement!==this.#root||!this.#available(link.owner);
      if(panel.hasAttribute('data-panel-owner-suspended')!==suspended)panel.toggleAttribute('data-panel-owner-suspended',suspended);
      if(suspended){panel.closePreviews();if(focused)this.#focusFallback(link.owner);continue;}
      const rect=link.owner.getBoundingClientRect(),owner={x:(rect.left-rootRect.left)/scale+this.#root.scrollLeft,y:(rect.top-rootRect.top)/scale+this.#root.scrollTop,width:rect.width/scale,height:rect.height/scale};
      // The owner's attached tab is part of its housing; descendants must not cover it.
      if(link.placement.direction==='outward'&&link.owner.hasAttribute('edge')){
        const tabRect=link.owner.tabElement.getBoundingClientRect(),edge=link.placement.edge;
        if(edge==='bottom'&&tabRect.top>=rect.bottom-1)owner.height+=Math.max(0,(tabRect.bottom-rect.bottom)/scale);
        if(edge==='top'&&tabRect.bottom<=rect.top+1){const gap=Math.max(0,(rect.top-tabRect.top)/scale);owner.y-=gap;owner.height+=gap;}
        if(edge==='right'&&tabRect.left>=rect.right-1)owner.width+=Math.max(0,(tabRect.right-rect.right)/scale);
        if(edge==='left'&&tabRect.right<=rect.left+1){const gap=Math.max(0,(rect.left-tabRect.left)/scale);owner.x-=gap;owner.width+=gap;}
      }
      const tab=panel.tabElement,geometry=ownedFlyoutRect(owner,bounds,link.placement,{width:tab.offsetWidth,height:tab.offsetHeight,offset:offsets.get(panel)});
      const {x,y,width,height}=geometry.rect;
      for(const [key,value]of Object.entries({x,y,width,height,'close-x':geometry.close.x,'close-y':geometry.close.y,'tab-x':geometry.openTab.x-x,'tab-y':geometry.openTab.y-y,'closed-tab-x':geometry.closedTab.x-x-geometry.close.x,'closed-tab-y':geometry.closedTab.y-y-geometry.close.y}))write(panel,key,value);
      if(panel.hasAttribute('data-panel-owner-no-space')===geometry.usable)panel.toggleAttribute('data-panel-owner-no-space',!geometry.usable);
      if(focused&&!geometry.usable)panel.tabElement.focus({preventScroll:true});
      if(Number(panel.style.zIndex)<=Number(link.owner.style.zIndex))panel.raise();
      panel.updateContext();
    }
    // Follow actual transformed owner geometry throughout existing CSS/WAAPI motion.
    if(this.#links.size&&[...new Set([...this.#links.values()].map(link=>link.owner))].some(owner=>owner.getAnimations().some(animation=>animation.playState==='running')))this.#schedule();
  }
  dispose(){for(const panel of [...this.#links.keys()])this.release(panel,{restore:true});if(this.#addedTabIndex&&this.#root.getAttribute('tabindex')==='-1')this.#root.removeAttribute('tabindex');}
}
