import './components/panels.js';
import {bindPanelSettings,panelSettingsRepository} from './platform/panel-settings.js';
import {PanelWorkspace} from './components/workspace.js';
import {workspaceSettings} from './components/workspace-settings.js';
import {itemCollection} from './components/item-collection.js';
import {element} from './atoms/ui.js';import {stack,grid} from './atoms/layout.js';import {input,field,button} from './atoms/inputs.js';
const results=document.querySelector('#results'),fixture=document.querySelector('#fixture');let passed=0,failed=0;
const assert=(v,m)=>{if(!v)throw Error(m);},pause=()=>new Promise(r=>setTimeout(r,40));
async function check(name,run){try{await run();passed++;results.append(element('li',{},'PASS '+name));}catch(e){failed++;results.append(element('li',{},'FAIL '+name+': '+e.message));}}
const owner=element('div',{style:{position:'relative',width:'100%',height:'700px',overflow:'hidden'}});fixture.append(owner);
const draft=input({value:'Unsaved value','aria-label':'Shared draft'}),rowInput=input({value:'12.00','aria-label':'Row draft'});
const collection=itemCollection({rows:[{id:'a',title:'Example item',price:12}],fields:[{key:'title',label:'Item'},{key:'price',label:'Price'}],renderCell:(_id,key)=>key==='price'?rowInput:undefined,renderCard:()=>element('p',{},'Image / item summary'),renderActions:()=>button('Review')});
const form=grid([field('Draft',draft),field('Other',input({value:'Other value'}))]);
const panel=element('base-panel',{id:'generic-tool',title:'Universal layout fixture',style:{'--x':'20px','--y':'50px','--w':'900px','--h':'550px'}},stack([form,collection]));owner.append(panel);
const workspace=new PanelWorkspace(owner,{stackBelow:0});await pause();
await check('panel publishes measured immutable layout context and scopes container queries',async()=>{assert(Object.isFrozen(panel.layoutContext),'Mutable context');assert(panel.layoutContext.width>0&&panel.layoutContext.height>0,'Missing measured context');assert(getComputedStyle(panel.shadowRoot.querySelector('.body')).containerName==='panel','Missing panel container');});
await check('resizing reflows shared forms and table without replacing controls or drafts',async()=>{
 const row=collection.querySelector('tbody tr');rowInput.value='37.25';panel.resize(260,500);await pause();
 assert(getComputedStyle(row).display==='grid','Narrow table did not adapt');assert(collection.querySelector('tbody tr')===row&&collection.contains(rowInput)&&rowInput.value==='37.25','Resize rebuilt row draft');
 const area=collection.querySelector('[data-collection-scroll]');assert(area.scrollWidth<=area.clientWidth+1,'Compact collection overflows');assert(getComputedStyle(area.querySelector('caption')).clipPath==='inset(50%)','Redundant caption visible');assert(draft.getBoundingClientRect().right<=panel.getBoundingClientRect().right,'Form escaped panel');
 panel.resize(900,550);await pause();if(owner.clientWidth>1000)assert(getComputedStyle(row).display==='table-row','Wide table did not restore');
});
await check('all edges provide native keyboard resize and pinned panels reject changes',async()=>{
 panel.resize(200,240);for(const edge of ['n','ne','e','se','s','sw','w','nw']){const handle=panel.shadowRoot.querySelector(`[data-edge=${edge}]`);assert(handle&&getComputedStyle(handle).display!=='none','Missing '+edge+' resize');handle.dispatchEvent(new KeyboardEvent('keydown',{key:edge.includes('w')?'ArrowLeft':edge.includes('n')?'ArrowUp':'ArrowRight',bubbles:true,cancelable:true}));}
 panel.setAttribute('pinned','');const before=panel.style.cssText;panel.resize(400,400);assert(panel.style.cssText===before,'Pinned resize allowed');panel.removeAttribute('pinned');
});
await check('all flyout placements publish context, resize, detach by keyboard and retain source nodes',async()=>{
 for(const edge of ['left','right','top','bottom']){panel.dock(edge);await pause();panel.resize(240,350);await pause();assert(panel.layoutContext.placement===edge,'Stale '+edge+' context');
 const size=panel.getBoundingClientRect();assert(Math.abs(size.width-240)<2,'Docked width did not resize');
 panel.shadowRoot.querySelector('.handle').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));await pause();assert(!panel.hasAttribute('edge'),'Keyboard failed to detach '+edge);assert(panel.contains(draft)&&draft.value==='Unsaved value'&&rowInput.value==='37.25','Docking lost drafts');}
});
await check('narrow-workspace stacking yields to explicit movement and resize',async()=>{
 workspace.configure({stackBelow:2000});panel.removeAttribute('free-layout');workspace.layout();assert(panel.getAttribute('layout')==='stack','Stack fixture missing');
 panel.shadowRoot.querySelector('.handle').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));workspace.layout();assert(!panel.hasAttribute('layout')&&panel.hasAttribute('free-layout'),'Stack overrode explicit movement');workspace.configure({stackBelow:0});
});
// Optional native pointer driver in the browser runner exercises actual pointer capture.
window.panelPointerSetup=(kind,edge)=>{
 panel.dock('floating');panel.resize(200,240);panel.move(25,70);if(kind==='detach')panel.dock(edge);
 panel.scrollIntoView({block:'center'});return true;
};
window.panelPointerState=()=>({edge:panel.getAttribute('edge'),x:panel.offsetLeft,y:panel.offsetTop,w:panel.offsetWidth,h:panel.offsetHeight,value:draft.value});
window.panelPointerPoint=(kind,edge)=>{const node=panel.shadowRoot.querySelector(kind==='detach'?'.handle':`[data-edge=${edge}]`),r=node.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};};
if(new URLSearchParams(location.search).has('native-pointer')){
 document.documentElement.dataset.panelPointerReady='true';for(let i=0;i<1000&&!document.documentElement.dataset.panelPointerDone;i++)await new Promise(r=>setTimeout(r,20));
 await check('native pointer resizes all eight handles and tears off every flyout',()=>assert(document.documentElement.dataset.panelPointerDone==='pass',document.documentElement.dataset.panelPointerError||'Native pointer driver unavailable'));
}
await check('resizing a flyout in a narrow stacked workspace preserves its docked placement',async()=>{
 workspace.configure({stackBelow:2000});panel.dock('right');panel.removeAttribute('free-layout');workspace.layout();assert(panel.getAttribute('layout')==='stack','Narrow fixture not stacked');panel.resize(260,350);await pause();assert(panel.getAttribute('edge')==='right','Programmatic resize detached narrow flyout');
 panel.shadowRoot.querySelector('[data-edge=w]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}));assert(panel.getAttribute('edge')==='right','Keyboard resize detached narrow flyout');workspace.configure({stackBelow:0});
});
await check('scoped settings restore placement, dimensions and explicit defaults after recreation',()=>{
 const data=new Map(),repository=panelSettingsRepository({storage:()=>({getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)})});
 const scope={userId:'fixture-user',workspaceId:'fixture-workspace'},defaults={'generic-tool':{edge:'right',open:false,hidden:false}};
 const settings=bindPanelSettings({root:owner,workspace,repository,defaults});settings.connect(scope);assert(panel.getAttribute('edge')==='right'&&!panel.hasAttribute('open'),'Default right flyout missing');
 panel.dock('left');panel.resize(260,310);panel.changed('Resized');workspace.configure({minimizeTo:'icons-center'});settings.disconnect();panel.dock('floating');
 settings.connect(scope);assert(panel.getAttribute('edge')==='left'&&panel.style.getPropertyValue('--flyout-width')==='260px','Saved position/size lost');assert(workspace.options.minimizeTo==='icons-center','Scoped minimize setting lost');
 settings.connect({userId:'another-user',workspaceId:'fixture-workspace'});assert(panel.getAttribute('edge')==='right','Another user inherited private placement');assert(workspace.options.minimizeTo==='icons-bottom','Another user inherited minimize preference');settings.dispose();
 const recreated=bindPanelSettings({root:owner,workspace,repository,defaults});recreated.connect(scope);assert(panel.getAttribute('edge')==='left','Recreated binding lost settings');recreated.dispose();workspace.configure({minimizeTo:'icons-bottom'});
});
await check('minimized icons pack at bottom/center and restore original geometry and nodes',async()=>{
 panel.dock('floating');panel.resize(240,300);panel.move(25,70);const before={x:panel.style.getPropertyValue('--x'),y:panel.style.getPropertyValue('--y'),w:panel.style.getPropertyValue('--w'),h:panel.style.getPropertyValue('--h')};
 const other=element('base-panel',{id:'second-tool',title:'Second tool'});owner.append(other);
 panel.minimize();other.minimize();await pause();const a=panel.getBoundingClientRect(),b=other.getBoundingClientRect(),r=owner.getBoundingClientRect();
 assert(a.width===44&&a.height===44&&b.left>=a.right+7,'Icons are not compact/nonoverlapping');assert(Math.abs((a.left+b.right)/2-(r.left+r.width/2))<2,'Shelf not centered');
 assert(a.bottom<=Math.min(r.bottom,innerHeight)-10,'Shelf outside visible owner');assert(panel.shadowRoot.querySelector('.shell').inert,'Full editor not inert');
 panel.shadowRoot.querySelector('.mini-open').click();await pause();assert(!panel.hasAttribute('minimized')&&panel.contains(draft)&&draft.value==='Unsaved value','Restore lost editor');
 for(const [key,token]of [['x','--x'],['y','--y'],['w','--w'],['h','--h']])assert(panel.style.getPropertyValue(token)===before[key],'Restore lost '+key);
 workspace.configure({minimizeTo:'icons-center'});panel.minimize();await pause();assert(panel.getBoundingClientRect().top<a.top-20,'Center setting did not move icons');
 panel.restore();other.remove();workspace.configure({minimizeTo:'icons-bottom'});
});
await check('minimized flyouts restore their edge and bar panels restore their placement',async()=>{
 for(const edge of ['left','right','top','bottom']){panel.dock(edge);panel.minimize();await pause();assert(panel.hasAttribute('minimized')&&panel.getBoundingClientRect().width===44,'Flyout did not become icon');assert(getComputedStyle(panel.tabElement).display==='none','Duplicate flyout tab visible');panel.shadowRoot.querySelector('.mini').dispatchEvent(new Event('pointerenter'));assert(panel.shadowRoot.querySelector('base-preview').open,'Minimized flyout summary preview unavailable');panel.shadowRoot.querySelector('.mini-open').click();assert(panel.getAttribute('edge')===edge&&panel.hasAttribute('open')&&!panel.hasAttribute('minimized'),'Flyout restore failed');}
 owner.setAttribute('data-panel-bars','');panel.dock('bar');panel.minimize();await pause();assert(panel.getBoundingClientRect().width===44,'Bar icon too large');panel.restore();assert(panel.getAttribute('placement')==='bar','Bar placement lost');panel.dock('floating');owner.removeAttribute('data-panel-bars');workspace.layout();
});
await check('native settings persist minimize destination and each flyout option remains expandable',async()=>{
 const settings=workspaceSettings(workspace,owner);fixture.prepend(settings);const control=settings.querySelector('select');
 panel.minimize();workspace.configure({minimizeTo:'tile'});assert(!panel.hasAttribute('edge')&&panel.hasAttribute('minimized')&&panel.getAttribute('minimize-presentation')!=='icon','Changing minimized icon to legacy tile failed');panel.restore();workspace.configure({minimizeTo:'icons-bottom'});panel.minimize();workspace.configure({minimizeTo:'flyout-right'});assert(panel.getAttribute('edge')==='right'&&!panel.hasAttribute('minimized')&&!panel.hasAttribute('open'),'Changing minimized icon to flyout failed');
 for(const edge of ['left','right','top','bottom']){control.value='flyout-'+edge;control.dispatchEvent(new Event('change'));panel.dock('floating');panel.minimize();await pause();assert(panel.getAttribute('edge')===edge&&!panel.hasAttribute('open'),'Minimize destination failed '+edge);panel.tabElement.click();assert(panel.hasAttribute('open')&&panel.getBoundingClientRect().width>100,'Flyout cannot expand');}
 const saved=workspace.snapshot();workspace.configure({minimizeTo:'icons-center'});workspace.applyLayout(saved);assert(workspace.options.minimizeTo==='flyout-bottom'&&control.value==='flyout-bottom','Setting snapshot/control did not restore');
 settings.dispose();settings.remove();panel.dock('floating');workspace.configure({minimizeTo:'icons-bottom'});
});
await check('workspace docking preview and drop are scoped and dispose cleanly',()=>{
 const r=owner.getBoundingClientRect();panel.dispatchEvent(new CustomEvent('panel-drag',{bubbles:true,detail:{x:r.left+3,y:r.top+100}}));assert(!owner.querySelector('[data-panel-dock-preview]').hidden,'Dock preview absent');
 panel.dispatchEvent(new CustomEvent('panel-drop',{bubbles:true,detail:{x:r.left+3,y:r.top+100}}));assert(panel.getAttribute('edge')==='left','Edge drop failed');assert(owner.querySelector('[data-panel-dock-preview]').hidden,'Preview remained after drop');
 panel.dispatchEvent(new CustomEvent('panel-drop',{bubbles:true,detail:{x:r.right+100,y:r.top}}));assert(panel.getAttribute('edge')==='left','Outside drop changed placement');workspace.dispose();assert(!owner.querySelector('[data-panel-dock-preview]'),'Disposed preview retained');
});
collection.dispose();panel.remove();document.title=`${failed?'FAIL':'PASS'} Panel layout: ${passed} passed, ${failed} failed`;document.documentElement.dataset.checksDone='true';
