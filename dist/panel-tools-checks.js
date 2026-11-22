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
 for(const id of ['panel-groups','panel-header-tabs']){
  const demo=extensionDemo({id});fixture.append(demo.node);await pause();
  assert(demo.node.querySelector(id==='panel-groups'?'[data-panel-group-tabs]':'[slot=header-tabs]'),'Registered example did not mount its tabs');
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
view.dispose();workspace.dispose();owner.remove();document.title=`${failed?'FAIL':'PASS'} Panel tools: ${passed} passed, ${failed} failed`;document.documentElement.dataset.checksDone='true';
