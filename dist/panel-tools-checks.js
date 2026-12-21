import './components/panels.js';
import {PanelWorkspace} from './components/workspace.js';
import {panelGroupControls} from './components/panel-groups.js';
import {extensionDemo} from './extension-demos.js';
import {tabs} from './atoms/layout.js';
import {panelHeaderTabs} from './components/panel-header-tabs.js';
import {userFunctionArea} from './components/user-functions.js';
import {element} from './atoms/ui.js';
const fixture=document.querySelector('#fixture'),results=document.querySelector('#results'),assert=(value,message)=>{if(!value)throw Error(message);},pause=()=>new Promise(resolve=>setTimeout(resolve,50));let passed=0,failed=0;
async function check(label,run){try{await run();passed++;results.append(element('li',{},'PASS '+label));}catch(error){failed++;results.append(element('li',{},'FAIL '+label+': '+error.message));}}
const owner=element('div',{style:{position:'relative',width:'100%',height:'700px',overflow:'hidden'}}),input=element('input',{value:'Unsaved generic text'});
const first=element('base-panel',{id:'editor',title:'Text editor',style:{'--x':'10px','--y':'60px','--w':'160px','--h':'150px'}},input),second=element('base-panel',{id:'chart',title:'Chart',style:{'--x':'180px','--y':'60px','--w':'160px','--h':'150px'}},'Independent display');owner.append(first,second);fixture.append(owner);const workspace=new PanelWorkspace(owner,{stackBelow:0});await pause();
await check('any panel can join a logical group without moving or remounting',()=>{
 const before=[first,second].map(panel=>panel.style.cssText);workspace.setGroups([{id:'work',label:'Working tools',members:['editor','chart']}]);assert([first,second].every((panel,index)=>panel.style.cssText===before[index]),'Logical grouping changed positions');assert(first.firstElementChild===input,'Grouping remounted content');
});
await check('locking relative positions moves both panels; pinned members stop the whole move',async()=>{
 workspace.lockGroup('work',true);await pause();const start=[first.offsetLeft,second.offsetLeft];first.shadowRoot.querySelector('.handle').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));await pause();assert(first.offsetLeft===start[0]+10&&second.offsetLeft===start[1]+10,'Locked group did not move together');second.setAttribute('pinned','');const pinned=first.offsetLeft;first.shadowRoot.querySelector('.handle').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));await pause();assert(first.offsetLeft===pinned,'Pinned member was moved indirectly');second.removeAttribute('pinned');
});
await check('detaching positions retains membership and allows independent movement',async()=>{
 workspace.lockGroup('work',false);const x=second.offsetLeft;first.shadowRoot.querySelector('.handle').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}));await pause();assert(second.offsetLeft===x&&workspace.groups[0].members.length===2,'Detaching removed membership or moved another panel');
});
await check('attached panels touch and reflow after resize while preserving the input',async()=>{
 workspace.attachGroup('work','row');await pause();assert(second.offsetLeft===first.offsetLeft+first.offsetWidth,'Panels did not attach');first.resize(170,160);first.changed('Resized');await pause();assert(second.offsetLeft===first.offsetLeft+first.offsetWidth,'Attachment broke after resize');assert(input.value==='Unsaved generic text','Resize discarded text');
});
await check('group minimize/restore and geometry snapshots preserve the same panels',async()=>{
 const oldX=first.style.getPropertyValue('--x');workspace.groupAction('work','minimize');await pause();workspace.lockGroup('work',true);assert(first.style.getPropertyValue('--x')===oldX,'Locking an icon overwrote full geometry');workspace.attachGroup('work','row');workspace.groupAction('work','minimize');await pause();assert(first.hasAttribute('minimized')&&second.hasAttribute('minimized'),'Group did not minimize');const saved=workspace.snapshot();workspace.groupAction('work','restore');workspace.setGroups([]);workspace.applyLayout(saved);assert(workspace.groups[0].attachment==='row'&&first.hasAttribute('minimized'),'Saved group state lost');workspace.groupAction('work','restore');assert(first.firstElementChild===input&&input.value==='Unsaved generic text','Restore changed panel identity');
});
await check('native group controls can create an ordinary group of unrelated tools',()=>{
 const controls=panelGroupControls(workspace,owner);fixture.append(controls);controls.querySelector('[aria-label="Group name"]').value='Any tools';controls.querySelector('[value=editor]').checked=true;controls.querySelector('[value=chart]').checked=true;[...controls.querySelectorAll('button')].find(button=>button.textContent==='Save group').click();assert(workspace.groups.some(group=>group.label==='Any tools'&&!group.locked),'Group controls did not create an ordinary group');controls.dispose();controls.remove();
});
await check('attachments that cannot fit roll back geometry and keep the logical group',()=>{
 const original=workspace.snapshot();first.resize(owner.clientWidth-72,600);second.resize(owner.clientWidth-72,600);const before=JSON.stringify(workspace.snapshot());let rejected=false;try{workspace.attachGroup('work','column');}catch{rejected=true;}assert(rejected&&JSON.stringify(workspace.snapshot())===before,'Failed attachment changed geometry');workspace.applyLayout(original);
});
await check('tabbed groups share one frame and keyboard selection retains drafts and node identity',async()=>{
 workspace.setGroups([{id:'work',label:'Working tools',members:['editor','chart'],presentation:'tabs'}]);await pause();
 assert(!first.hasAttribute('data-panel-tab-inactive')&&getComputedStyle(second).display==='none','More than one frame is displayed');
 const x=first.offsetLeft,y=first.offsetTop,w=first.offsetWidth;
 const bar=first.querySelector('[data-panel-group-tabs]');bar.querySelector('[aria-selected=true]').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));await pause();
 assert(workspace.groups[0].active==='chart'&&second.offsetLeft===x&&second.offsetTop===y&&second.offsetWidth===w,'Selection changed the frame');
 assert(document.activeElement===second.querySelector('[role=tab][aria-selected=true]'),'Keyboard focus did not follow selection');
 assert(first.firstElementChild===input&&input.value==='Unsaved generic text'&&!first.layoutContext.visible,'Draft or inactive context changed');
 second.move(30,80);second.resize(200,180);second.changed('Resized');await pause();workspace.selectGroupTab('work','editor');await pause();
 assert(first.offsetLeft===30&&first.offsetTop===80&&first.offsetWidth===second.style.getPropertyValue('--w').replace('px','')*1,'Shared geometry was lost');
});
await check('tabbed frame close/minimize/restore, docking and layout reconstruction retain active selection',async()=>{
 workspace.selectGroupTab('work','chart');second.minimize();await pause();
 assert(second.hasAttribute('minimized')&&first.hasAttribute('minimized')&&getComputedStyle(first).display==='none','Minimize duplicated icons');
 second.restore();second.dock('right');await pause();assert(first.getAttribute('edge')==='right','Docking did not apply to the frame');
 second.close();await pause();assert(!first.hasAttribute('open')&&!second.hasAttribute('open'),'Close did not close the frame');
 first.restore();await pause();assert(workspace.groups[0].active==='editor'&&first.hasAttribute('open'),'Host reopening did not select requested member');
 const saved=workspace.snapshot();workspace.setGroups([]);workspace.applyLayout(saved);await pause();
 assert(workspace.groups[0].presentation==='tabs'&&workspace.groups[0].active==='editor'&&first.firstElementChild===input,'Saved tabs lost their active identity/content');
 first.dock('floating');workspace.tabGroup('work',false);await pause();assert(getComputedStyle(first).display!=='none'&&getComputedStyle(second).display!=='none'&&!first.querySelector('[data-panel-group-tabs]'),'Separating left a panel suppressed');
});
await check('tabbed frames respect pinning, membership validation and presentation disposal',async()=>{
 workspace.tabGroup('work',true);second.setAttribute('pinned','');await pause();const before=first.offsetLeft;
 first.shadowRoot.querySelector('.handle').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));await pause();
 assert(first.offsetLeft===before&&!first.canResize,'Pinned inactive member did not protect the frame');second.removeAttribute('pinned');await pause();
 const third=element('base-panel',{id:'extra',title:'Extra context'},'Independent content');owner.append(third);third.setAttribute('pinned','');
 const saved=JSON.stringify(workspace.groups);let rejected=false;try{workspace.setGroups([{...workspace.groups[0],members:['editor','chart','extra']}]);}catch{rejected=true;}
 assert(rejected&&JSON.stringify(workspace.groups)===saved,'Pinned membership change was partially applied');third.remove();
 workspace.tabGroup('work',false);await pause();assert(!first.hasAttribute('data-panel-group-pinned')&&!second.hasAttribute('role'),'Separating leaked pin/accessibility presentation');
 const otherOwner=element('div',{style:{position:'relative',width:'100%',height:'200px'}}),a=element('base-panel',{id:'disposal-a',title:'A'}),b=element('base-panel',{id:'disposal-b',title:'B'});fixture.append(otherOwner);otherOwner.append(a,b);
 const other=new PanelWorkspace(otherOwner);other.setGroups([{id:'disposal',label:'Disposable group',members:[a.id,b.id],presentation:'tabs'}]);other.dispose();
 assert(!b.hasAttribute('data-panel-tab-inactive')&&!a.querySelector('[data-panel-group-tabs]')&&a.parentElement===otherOwner,'Disposal leaked suppression or removed a panel');otherOwner.remove();
});
await check('changing tabbed membership can replace the active member without measuring a hidden frame',async()=>{
 workspace.tabGroup('work',true);workspace.selectGroupTab('work','chart');const third=element('base-panel',{id:'replacement',title:'Replacement context'},'Independent context');owner.append(third);
 workspace.setGroups([{id:'work',label:'Working tools',members:['editor','replacement'],presentation:'tabs',active:'chart'}]);await pause();
 assert(workspace.groups[0].active==='editor'&&first.offsetWidth>=160&&first.offsetHeight>=80,'Replacing active membership collapsed the frame');
 assert(!second.hasAttribute('data-panel-tab-inactive')&&!second.querySelector('[data-panel-group-tabs]'),'Removed member stayed suppressed');
 workspace.setGroups([{id:'work',label:'Working tools',members:['editor','chart']}]);third.remove();
});
await check('both registered panel examples mount and release their owned presentation',async()=>{
 for(const id of ['panel-groups','panel-header-tabs','panel-owned-flyouts']){
  const demo=extensionDemo({id});fixture.append(demo.node);await pause();
  assert(demo.node.querySelector(id==='panel-groups'?'[data-panel-group-tabs]':id==='panel-owned-flyouts'?'[data-panel-owned]':'[slot=header-tabs]'),'Registered example did not mount its tabs');
  demo.dispose();assert(!demo.node.querySelector('[data-panel-tab-inactive]'),'Example disposal leaked suppression');demo.node.remove();
 }
});
await check('existing section tabs can occupy the panel header and dispose back into their source',async()=>{
 const draft=element('input',{value:'Header draft'}),views=tabs([{id:'one',label:'Welcome',content:draft},{id:'two',label:'Materials',content:'Original content'}]);
 first.append(views);const bar=views.querySelector('[role=tablist]'),binding=panelHeaderTabs(first,views);await pause();
 assert(first.hasAttribute('data-panel-header-tabs')&&bar.assignedSlot?.name==='header-tabs','Tabs stayed in the body');
 assert(bar.getBoundingClientRect().top<first.shadowRoot.querySelector('.body').getBoundingClientRect().top,'Tab row did not move into title row');
 bar.querySelector('[role=tab]').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));
 assert(views.querySelector('[role=tabpanel]:not([hidden])').textContent==='Original content'&&draft.value==='Header draft','Header selection lost state');
 binding.dispose();binding.dispose();await pause();assert(bar.parentElement===views&&!first.hasAttribute('data-panel-header-tabs'),'Disposal did not restore the original bar');views.remove();
});
await check('tab settings are explicit and disposal releases presentation without removing panels',async()=>{
 const controls=panelGroupControls(workspace,owner);fixture.append(controls);const picker=controls.querySelector('[aria-label="Panel group"]');picker.value='work';picker.dispatchEvent(new Event('change'));
 controls.querySelector('[aria-label="Group presentation"]').value='tabs';[...controls.querySelectorAll('button')].find(button=>button.textContent==='Save group').click();await pause();
 assert(workspace.groups[0].presentation==='tabs','Native setting did not enable tabs');workspace.tabGroup('work',false);controls.dispose();controls.remove();
 workspace.setGroups([{id:'work',label:'Working tools',members:['editor','chart']}]);first.resize(160,150);second.resize(160,150);first.move(10,60);second.move(180,60);
});
await check('all grouped panel tabs wrap visibly within a narrow frame',async()=>{
 const saved=workspace.snapshot(),extra=Array.from({length:6},(_,index)=>element('base-panel',{id:`wrap-${index}`,title:index===5?'A long context label that must remain readable':'Context details '+(index+1)},'Independent context'));
 owner.append(...extra);first.resize(280,450);workspace.setGroups([{id:'all-tabs',label:'All contexts',members:[first.id,second.id,...extra.map(panel=>panel.id)],presentation:'tabs'}]);await pause();
 const bar=first.querySelector('[data-panel-group-tabs]'),buttons=[...bar.querySelectorAll('[role=tab]')],bounds=bar.getBoundingClientRect(),header=first.shadowRoot.querySelector('header').getBoundingClientRect();
 assert(buttons.length===8&&bar.scrollWidth<=bar.clientWidth+1&&bar.scrollHeight<=bar.clientHeight+1,'Tabs require scrolling');
 assert(new Set(buttons.map(button=>Math.round(button.getBoundingClientRect().top))).size>1,'Tabs did not wrap');
 assert(buttons.every(button=>{const r=button.getBoundingClientRect();return r.width>0&&r.left>=bounds.left-1&&r.right<=bounds.right+1&&r.bottom<=header.bottom+1&&button.scrollWidth<=button.clientWidth+1;}),'A tab label is clipped or outside its header');
 workspace.setGroups([]);extra.forEach(panel=>panel.remove());workspace.applyLayout(saved);await pause();
});
await check('all section labels wrap visibly in the panel header',async()=>{
 const saved=workspace.snapshot();first.resize(280,450);
 const views=tabs(['Welcome','Materials','Silk','Copper','Handwork','Design','Magic'].map(label=>({id:label,label,content:label+' content'})));first.append(views);const binding=panelHeaderTabs(first,views);await pause();
 const bar=first.querySelector('[slot=header-tabs]'),buttons=[...bar.querySelectorAll('[role=tab]')],bounds=bar.getBoundingClientRect(),header=first.shadowRoot.querySelector('header').getBoundingClientRect();
 assert(buttons.length===7&&bar.scrollWidth<=bar.clientWidth+1&&bar.scrollHeight<=bar.clientHeight+1,'Section tabs require scrolling');
 assert(new Set(buttons.map(button=>Math.round(button.getBoundingClientRect().top))).size>1,'Section labels did not wrap');
 assert(buttons.every(button=>{const r=button.getBoundingClientRect();return r.width>0&&r.left>=bounds.left-1&&r.right<=bounds.right+1&&r.bottom<=header.bottom+1;}),'Section tab is clipped');
 buttons.at(-1).click();assert(views.querySelector('[role=tabpanel]:not([hidden])').textContent==='Magic content','Last visible section is not selectable');
 binding.dispose();views.remove();workspace.applyLayout(saved);await pause();
});
window.groupTabsNativeSetup=()=>{
 first.move(10,60);first.resize(300,200);workspace.tabGroup('work',true);workspace.selectGroupTab('work','editor');first.scrollIntoView({block:'center'});
 const r=first.querySelector('[data-panel-id=chart]').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};
};
window.groupTabsNativePoint=()=>{const r=first.querySelector('[data-panel-id=chart]').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};};
window.groupTabsNativeState=()=>({active:workspace.groups[0].active,draft:input.value,focused:document.activeElement?.dataset.panelId,visible:[first,second].filter(panel=>getComputedStyle(panel).display!=='none').length});
window.groupTabsNativeCleanup=()=>{workspace.tabGroup('work',false);first.resize(160,150);second.resize(160,150);};
window.groupPointerSetup=()=>{first.move(10,60);second.move(180,60);workspace.lockGroup('work',true);first.scrollIntoView({block:'center'});};
window.groupPointerPoint=()=>{const r=first.shadowRoot.querySelector('.handle').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};};
window.groupPointerState=()=>({first:first.offsetLeft,second:second.offsetLeft,y:first.offsetTop});
if(new URLSearchParams(location.search).has('native-pointer')){document.documentElement.dataset.groupPointerReady='true';for(let i=0;i<1000&&!document.documentElement.dataset.groupPointerDone;i++)await new Promise(r=>setTimeout(r,20));await check('native tab click, keyboard selection and title dragging preserve panel identity and group positions',()=>assert(document.documentElement.dataset.groupPointerDone==='pass',document.documentElement.dataset.groupPointerError||'Native driver unavailable'));}
const view=userFunctionArea();fixture.append(view);let invoked=0;
await check('the function area is a placeholder until a program explicitly supplies actions',async()=>{
 assert(!view.querySelector('button')&&!view.querySelector('input')&&!view.querySelector('form'),'A function builder or fake action was mounted');view.setActions([{id:'change-text',label:'Change example text',run:()=>{invoked++;input.value='Explicit function result';}}]);assert(invoked===0,'Supplying an action executed it');view.querySelector('button').click();await pause();assert(invoked===1&&input.value==='Explicit function result','Program action did not run explicitly');
});
await check('clearing an action scope rejects late feedback without affecting a new program action',async()=>{
 let reject;view.setActions([{id:'pending',label:'Pending example',run:()=>new Promise((_resolve,fail)=>reject=fail)}]);view.querySelector('button').click();assert(view.querySelector('button').disabled,'Action was not locked while running');view.clear();view.setActions([{id:'next',label:'Next context',run:()=>{}}]);reject(Error('Old context failure'));await pause();assert(view.querySelector('output').textContent===''&&!view.querySelector('button').disabled&&view.querySelector('button').textContent==='Next context','Late action changed the new scope');
});
view.dispose();workspace.dispose();owner.remove();
// UC-18 uses the original housing, in a separate test-owned workspace.
const flyoutStage=element('div',{tabIndex:-1,style:{position:'relative',width:'100%',height:'800px',overflow:'hidden','--flyout-duration':'0ms'}});
const mainPanel=element('base-panel',{id:'owner-main',title:'Collection builder',style:{'--x':'40px','--y':'180px','--w':'200px','--h':'200px'}},'Supplied collection');
const draft=element('textarea',{value:'Keep this draft', 'aria-label':'Owned draft'}),detailDraft=element('input',{value:'Nested context'});
const childPanel=element('base-panel',{id:'owner-child',title:'Related records'},draft),nestedPanel=element('base-panel',{id:'owner-nested',title:'Record details'},detailDraft);
flyoutStage.append(element('style',{},'.uc18-owner-hidden{visibility:hidden}'),mainPanel,childPanel,nestedPanel);fixture.append(flyoutStage);
const ownedWorkspace=new PanelWorkspace(flyoutStage,{stackBelow:0}),settle=async()=>{await pause();await pause();},rect=panel=>panel.getBoundingClientRect(),near=(a,b)=>Math.abs(a-b)<1.1;
await settle();
await check('owned flyouts cover four edges and both directions with bounded geometry and unchanged drafts',async()=>{
 for(const edge of ['left','right','top','bottom'])for(const direction of ['inward','outward']){
  ownedWorkspace.attachFlyout(childPanel,mainPanel,{edge,direction,depth:80,span:'full'});if(!childPanel.hasAttribute('open'))childPanel.toggle();await settle();
  const a=rect(childPanel),bounds=rect(flyoutStage);assert(a.left>=bounds.left-1&&a.right<=bounds.right+1&&a.top>=bounds.top-1&&a.bottom<=bounds.bottom+1,'Owned surface escaped workspace');
  assert(childPanel.getAttribute('edge')===edge&&ownedWorkspace.flyoutOwner(childPanel).placement.direction===direction,'Chosen edge/direction changed');assert(childPanel.firstChild===draft&&draft.value==='Keep this draft','Attachment remounted a draft');
 }
});
await check('pixel/proportional spans, alignment and offset follow owner movement and resizing',async()=>{
 ownedWorkspace.attachFlyout(childPanel,mainPanel,{edge:'bottom',direction:'outward',depth:80,span:{unit:'ratio',value:.5},align:'end',offset:-5});await settle();
 assert(near(childPanel.offsetWidth,mainPanel.offsetWidth/2),'Proportional span lost');const x=childPanel.offsetLeft;
 mainPanel.move(50,200);await settle();assert(near(childPanel.offsetLeft,x+10)&&near(childPanel.offsetTop,mainPanel.offsetTop+mainPanel.offsetHeight),'Owner movement not followed');
 mainPanel.resize(210,210);await settle();assert(near(childPanel.offsetWidth,mainPanel.offsetWidth/2),'Resize did not update proportional span');
 ownedWorkspace.attachFlyout(childPanel,mainPanel,{edge:'bottom',span:{unit:'px',value:120},align:'center',offset:7,depth:80});await settle();assert(near(childPanel.offsetWidth,120)&&near(childPanel.offsetLeft,mainPanel.offsetLeft+(mainPanel.offsetWidth-120)/2+7),'Pixel span/alignment failed');
});
await check('a flyout can own a flyout; self/cyclic/foreign ownership rejects before mutation',async()=>{
 ownedWorkspace.attachFlyout(childPanel,mainPanel,{edge:'bottom',depth:90});
 ownedWorkspace.attachFlyout(nestedPanel,childPanel,{edge:'bottom',depth:60,span:{unit:'ratio',value:.75}});nestedPanel.toggle();await settle();
 assert(nestedPanel.offsetTop>=childPanel.offsetTop+childPanel.offsetHeight&&near(rect(nestedPanel).top,childPanel.tabElement.getBoundingClientRect().bottom),'Nested owner/tab clearance lost');
 const old=mainPanel.outerHTML;let rejected=0;
 for(const [child,parent]of [[mainPanel,nestedPanel],[childPanel,childPanel],[nestedPanel,first]])try{ownedWorkspace.attachFlyout(child,parent);}catch{rejected++;}
 assert(rejected===3&&mainPanel.outerHTML===old&&ownedWorkspace.flyoutOwner(nestedPanel).owner===childPanel,'Invalid ownership partially applied');
});
await check('nested Escape closes active deepest child first and respects consumed inner interactions',async()=>{
 detailDraft.focus();const consume=event=>event.preventDefault();detailDraft.addEventListener('keydown',consume,{once:true});
 detailDraft.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,composed:true,cancelable:true}));assert(nestedPanel.hasAttribute('open'),'Consumed Escape escaped child');
 detailDraft.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,composed:true,cancelable:true}));await settle();assert(!nestedPanel.hasAttribute('open')&&childPanel.hasAttribute('open'),'Escape closed the owner first');
 assert(nestedPanel.shadowRoot.activeElement===nestedPanel.tabElement,'Focus did not return to child tab');nestedPanel.toggle();
});
await check('owner close/minimize suppresses descendant content/tabs and preserves open states for restoration',async()=>{
 mainPanel.close();await settle();for(const panel of [childPanel,nestedPanel])assert(panel.hasAttribute('data-panel-owner-suspended')&&panel.hasAttribute('open')&&panel.tabElement.inert&&panel.shadowRoot.querySelector('.shell').inert&&getComputedStyle(panel).display==='none','Descendant not suspended');
 mainPanel.restore();await settle();assert(!nestedPanel.hasAttribute('data-panel-owner-suspended')&&nestedPanel.firstChild===detailDraft,'Owner restore lost nested state');
 mainPanel.minimize();await settle();assert(childPanel.hasAttribute('data-panel-owner-suspended'),'Minimized owner exposed child');mainPanel.restore();await settle();assert(!childPanel.hasAttribute('data-panel-owner-suspended'),'Minimize restore lost child');
});
await check('owner removal suspends descendants until the same node reconnects; reassignment is explicit',async()=>{
 mainPanel.remove();await settle();assert(childPanel.hasAttribute('data-panel-owner-suspended'),'Removed owner left child interactive');flyoutStage.prepend(mainPanel);await settle();assert(!childPanel.hasAttribute('data-panel-owner-suspended'),'Reconnected owner did not restore child');
 ownedWorkspace.attachFlyout(nestedPanel,mainPanel,{edge:'top',depth:60});await settle();assert(ownedWorkspace.flyoutOwner(nestedPanel).owner===mainPanel,'Explicit reassignment failed');
 ownedWorkspace.attachFlyout(nestedPanel,childPanel,{edge:'bottom',depth:60});
});
await check('no-space retains a reachable tab and configured dimensions recover when room returns',async()=>{
 ownedWorkspace.attachFlyout(childPanel,mainPanel,{edge:'right',direction:'outward',depth:100});mainPanel.move(flyoutStage.clientWidth-mainPanel.offsetWidth,180);await settle();
 assert(childPanel.hasAttribute('data-panel-owner-no-space')&&childPanel.shadowRoot.querySelector('.shell').inert,'No-space surface remained interactive');
 const tab=childPanel.tabElement.getBoundingClientRect(),bounds=rect(flyoutStage);assert(tab.width>0&&tab.left>=bounds.left-1&&tab.right<=bounds.right+1&&!childPanel.tabElement.inert,'No-space tab unreachable');
 assert(nestedPanel.hasAttribute('data-panel-owner-suspended'),'No-space owner exposed nested child');mainPanel.move(10,180);await settle();
 assert(!childPanel.hasAttribute('data-panel-owner-no-space')&&near(childPanel.offsetWidth,100)&&ownedWorkspace.flyoutOwner(childPanel).placement.depth===100,'Requested depth did not recover');
});
await check('tabbed owner visibility suspends children and owned children reject conflicting spatial/tabbed groups',async()=>{
 ownedWorkspace.setGroups([{id:'owner-tabs',label:'Owner tabs',members:[mainPanel.id,nestedPanel.id]}]);
 let rejected=false;try{ownedWorkspace.tabGroup('owner-tabs',true);}catch{rejected=true;}assert(rejected,'Owned child entered competing tab frame');ownedWorkspace.setGroups([]);
 ownedWorkspace.releaseFlyout(nestedPanel);ownedWorkspace.setGroups([{id:'owner-tabs',label:'Owner tabs',members:[mainPanel.id,nestedPanel.id],presentation:'tabs'}]);ownedWorkspace.selectGroupTab('owner-tabs',nestedPanel.id);await settle();assert(childPanel.hasAttribute('data-panel-owner-suspended'),'Inactive owner exposed child');
 ownedWorkspace.selectGroupTab('owner-tabs',mainPanel.id);await settle();assert(!childPanel.hasAttribute('data-panel-owner-suspended'),'Active owner did not restore child');ownedWorkspace.setGroups([]);
});
await check('direct spatial group APIs reject owned children without changing geometry or membership',()=>{
 ownedWorkspace.setGroups([{id:'logical-owned',label:'Logical peers',members:[mainPanel.id,childPanel.id]}]);const before=JSON.stringify(ownedWorkspace.snapshot());let rejected=0;
 for(const operation of [()=>ownedWorkspace.lockGroup('logical-owned',true),()=>ownedWorkspace.attachGroup('logical-owned','row'),()=>ownedWorkspace.applyLayout({...ownedWorkspace.snapshot(),groups:[{id:'bad',label:'Bad',members:[mainPanel.id,childPanel.id],locked:true}]})])try{operation();}catch{rejected++;}
 assert(rejected===3&&JSON.stringify(ownedWorkspace.snapshot())===before,'Competing group operations partially mutated ownership');ownedWorkspace.setGroups([]);
});
await check('focus leaves suspended content and CSS-hidden owners suspend descendant interaction',async()=>{
 draft.focus();mainPanel.hidden=true;await settle();assert(document.activeElement===flyoutStage&&childPanel.tabElement.inert,'Suspended sibling retained focus');
 mainPanel.hidden=false;await settle();draft.focus();mainPanel.style.visibility='hidden';await settle();assert(document.activeElement===flyoutStage,'CSS-hidden owner retained descendant focus');assert(childPanel.hasAttribute('data-panel-owner-suspended'),'CSS-hidden owner exposed child');mainPanel.style.visibility='visible';await settle();assert(!childPanel.hasAttribute('data-panel-owner-suspended'),'Visible owner failed to restore child');mainPanel.style.removeProperty('visibility');mainPanel.classList.add('uc18-owner-hidden');await settle();assert(childPanel.hasAttribute('data-panel-owner-suspended'),'CSS-class hidden owner exposed child');mainPanel.classList.remove('uc18-owner-hidden');await settle();assert(!childPanel.hasAttribute('data-panel-owner-suspended'),'CSS-class restoration lost child');
});
await check('sibling tabs share existing measured packing instead of overlapping',async()=>{
 ownedWorkspace.attachFlyout(nestedPanel,mainPanel,{edge:'right',depth:100});await settle();const a=childPanel.tabElement.getBoundingClientRect(),b=nestedPanel.tabElement.getBoundingClientRect();assert(b.top>=a.bottom-1,'Sibling tabs overlapped');ownedWorkspace.releaseFlyout(nestedPanel);
});
await check('settled owned housing does not keep scheduling layout frames',async()=>{
 await new Promise(resolve=>setTimeout(resolve,250));let layouts=0;const original=ownedWorkspace.layout;
 ownedWorkspace.layout=function(){layouts++;return original.call(this);};
 try{await new Promise(resolve=>setTimeout(resolve,250));assert(layouts<4,'Idle ownership kept scheduling '+layouts+' layouts');}finally{ownedWorkspace.layout=original;}
});
await check('owned resize updates requested dimensions; detaching restores ordinary floating housing',async()=>{
 childPanel.resize(170,130);await settle();const placement=ownedWorkspace.flyoutOwner(childPanel).placement;assert(placement.depth===170&&placement.span.unit==='px'&&placement.span.value===130,'Owned resize bypassed configuration');
 ownedWorkspace.releaseFlyout(childPanel);await settle();assert(!ownedWorkspace.flyoutOwner(childPanel)&&!childPanel.hasAttribute('data-panel-owned')&&!childPanel.hasAttribute('edge')&&childPanel.firstChild===draft,'Release rebuilt or retained owned housing');
});
if(new URLSearchParams(location.search).has('native-pointer')){
 mainPanel.dock('floating');mainPanel.move(20,100);mainPanel.resize(200,180);
 ownedWorkspace.attachFlyout(childPanel,mainPanel,{edge:'bottom',depth:100});childPanel.setAttribute('open','');
 ownedWorkspace.attachFlyout(nestedPanel,childPanel,{edge:'bottom',depth:80});nestedPanel.setAttribute('open','');await settle();
 window.ownedNativePoint=kind=>{flyoutStage.scrollIntoView({block:'center'});const node=kind==='tab'?childPanel.tabElement.shadowRoot.querySelector('button'):kind==='resize'?mainPanel.shadowRoot.querySelector('[data-edge=e]'):(kind==='detach'?childPanel:mainPanel).shadowRoot.querySelector('.handle');const r=node.getBoundingClientRect();return {x:r.left+Math.min(20,r.width/2),y:r.top+r.height/2};};
 window.ownedNativeState=()=>({x:mainPanel.offsetLeft,y:mainPanel.offsetTop,width:mainPanel.offsetWidth,childX:childPanel.offsetLeft,childY:childPanel.offsetTop,nestedY:nestedPanel.offsetTop,childOpen:childPanel.hasAttribute('open'),nestedOpen:nestedPanel.hasAttribute('open'),suspended:nestedPanel.hasAttribute('data-panel-owner-suspended'),attached:!!ownedWorkspace.flyoutOwner(childPanel),draft:draft.value});
 window.ownedNativeFocus=()=>detailDraft.focus();
 document.documentElement.dataset.ownedPointerReady='true';
 for(let i=0;i<1000&&!document.documentElement.dataset.ownedPointerDone;i++)await new Promise(resolve=>setTimeout(resolve,20));
 await check('native owner drag/resize, tab touch/click, nested Escape and child tear-off preserve drafts',()=>assert(document.documentElement.dataset.ownedPointerDone==='pass',document.documentElement.dataset.ownedPointerError||'Native driver unavailable'));
}
await check('workspace-edge owners retain inward docking and dispose clears tracking without replacing content',async()=>{
 ownedWorkspace.attachFlyout(childPanel,mainPanel,{edge:'bottom',depth:100});mainPanel.dock('left');await settle();assert(mainPanel.getAttribute('edge')==='left'&&!mainPanel.hasAttribute('data-panel-owned'),'Workspace edge changed ownership');
 mainPanel.close();await settle();assert(childPanel.hasAttribute('data-panel-owner-suspended'),'Closed edge owner exposed child');mainPanel.toggle();await settle();assert(!childPanel.hasAttribute('data-panel-owner-suspended'),'Opened edge owner did not restore child');
 ownedWorkspace.dispose();assert(!childPanel.hasAttribute('data-panel-owned')&&!childPanel.hasAttribute('data-panel-owner-suspended')&&childPanel.firstChild===draft,'Dispose leaked owned projection/content');mainPanel.move(20,40);await settle();assert(!childPanel.style.getPropertyValue('--owned-x'),'Disposed ownership still tracked movement');
});
ownedWorkspace.dispose();flyoutStage.remove();
document.title=`${failed?'FAIL':'PASS'} Panel tools: ${passed} passed, ${failed} failed`;document.documentElement.dataset.checksDone='true';
