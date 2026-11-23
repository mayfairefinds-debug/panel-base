import {createResearchCost} from './research-cost.js';
import {createTokensView} from './tokens-view.js';
import {createRecoveryView} from './recovery-view.js';
import {userFunctionArea} from '../components/user-functions.js';
import {createReadCache} from './platform/read-cache.js';
import {bindPanelSettings,panelSettingsRepository} from '../platform/panel-settings.js';
import {merchantCompactDefaults,merchantCompactLayout} from './workspace-settings.js';
import {createItemHandoff} from './item-handoff.js';
import {createWhatnotShowsView} from './whatnot-shows-view.js';
import {createConnectionsView} from './connections-view.js';
import { createShowsSource } from './shows-source.js';
import { createShowsView } from './shows-view.js';
import {createInvestigationSource} from './investigation-source.js';
import {createInvestigationsView} from './investigations-view.js';
import {createStudioControl} from './studio-control-view.js';
import {createHostInformation} from './host-information-view.js';
import {createCatalogRefresh} from './catalog-refresh.js';
import { createCatalogSource } from './catalog-source.js';
import { createCatalogView } from './catalog-view.js';
import { createItemViewer } from './item-viewer.js';
import { createItemContext } from './item-context.js';
import { itemThumbnail } from './item-thumbnail.js';
import { keyValue } from '../display/values.js';
import '../components/panels.js';
import { PanelWorkspace } from '../components/workspace.js';
import {workspaceSettings} from '../components/workspace-settings.js';
import { element } from '../atoms/ui.js';
import { button, field, input, select } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { banner, emptyState, modal, popover } from '../atoms/overlays.js';
import { createInventorySource } from './inventory-source.js';
import { createInventoryView } from './inventory-view.js';
import { createPhotoSource } from './photo-source.js';
import { createPhotoView } from './photo-view.js';
import { createIntakeSource } from './intake-source.js';
import { createIntakeView } from './intake-view.js';
import { createQueueView } from './queue-view.js';

/** Merchant's Square composition. All reusable panel/control implementations are Base. */
export function createMerchantWorkspace({ auth, reader, repository, photoRepository, workflowClient, drafts, eventsFactory, commercial = false, initialWorkspaceId = null, initialPurchaseId = null, shopifyConnected = false, panelSettings = panelSettingsRepository({namespace:'merchant-panel-settings-v1'}), now = Date.now }) {
  const rawWorkflow=workflowClient,cache=rawWorkflow?createReadCache({client:rawWorkflow,onDenied:()=>{clear();message.replaceChildren(banner('Your access changed. Sign in again.'));}}):null;if(cache)workflowClient=cache;
  const handoff=createItemHandoff();
  let session = null, selectedWorkspace = null, request, generation = 0, expiration, disposed = false, creating = false;
  const root = element('main', { className: 'merchant-workspace', 'data-signed-out': '', 'data-panel-bars': '', 'aria-label': 'Merchant’s Square workspace' });
  const accountPanel = element('base-panel', { id: 'merchant-account', title: 'Account & workspace', resizable: true,
    style: { '--x': '20px', '--y': '20px', '--w': '320px', '--h': '440px' } });
  const inventoryPanel = element('base-panel', { id: 'merchant-inventory', title: 'Inventory', resizable: true,
    style: { '--x': '360px', '--y': '20px', '--w': '800px', '--h': '650px' } });
  const navigation = element('base-panel', { id: 'merchant-navigation', title: 'Merchant’s Square', placement: 'bar',
    style: { '--bar-preferred-width': '720px', '--w': '500px', '--h': '180px' } });
  const intakePanel = element('base-panel', { id: 'merchant-intake', title: 'Cameras', resizable: true, hidden: true,
    style: { '--x': '40px', '--y': '30px', '--w': '540px', '--h': '280px' } });
  const queuePanel = element('base-panel', { id: 'merchant-queue', title: 'Queue', resizable: true, hidden: true,
    style: { '--x': '80px', '--y': '40px', '--w': '820px', '--h': '720px' } });
  const inputPanel=element('base-panel',{id:'merchant-input',title:'Input inventory',resizable:true,hidden:true,style:{'--x':'620px','--y':'30px','--w':'480px','--h':'650px'}});
  const viewerPanel=element('base-panel',{id:'merchant-item-viewer',title:'Item viewer',resizable:true,hidden:true,style:{'--x':'20px','--y':'40px','--w':'550px','--h':'720px'}});
  const formHost=element('section'),reviewHost=element('section'),viewerEmpty=element('p',{className:'merchant-viewer-empty'},'Hover an item for information. Click an item to view or edit it.'),viewerFeedback=element('div',{'aria-live':'polite'}),viewerBody=element('div',{className:'merchant-item-viewer'}),viewerCurrent=element('div'),inventoryHost=element('div',{hidden:true}),hoverInfo=element('section',{'aria-label':'Hovered item information',className:'merchant-item-hover',hidden:true});
  const intakeCost=commercial&&workflowClient?createResearchCost({client:workflowClient}):null,reviewCost=commercial&&workflowClient?createResearchCost({client:workflowClient}):null;
  if(intakeCost)inputPanel.append(intakeCost.node);inputPanel.append(formHost);viewerCurrent.append(viewerEmpty,viewerFeedback,reviewHost,inventoryHost);viewerBody.append(viewerCurrent,hoverInfo);const viewerName=element('strong',{'aria-label':'Current item'}),viewerMode=element('small'),viewerIdentity=stack([viewerName,viewerMode],{direction:'row',className:'merchant-viewer-identity',hidden:true});viewerPanel.append(viewerIdentity,viewerBody);
  let previewRequest,previewResource,previewGeneration=0,previewTimer,switchDialog,selectionRequest=0,previewOrigin=null;
  function clearHover(){clearTimeout(previewTimer);previewOrigin=null;previewGeneration++;previewRequest?.abort();previewResource?.dispose?.();previewResource=null;hoverInfo.replaceChildren();hoverInfo.hidden=true;}
  function resetContext(){selectionRequest++;switchDialog?.dispose();switchDialog=null;clearHover();itemContext.clear();viewerIdentity.hidden=true;viewerName.textContent='';viewerEmpty.hidden=false;toolsMenu?.hide();}
  const currentEditor=()=>itemContext.current?.kind==='inventory'?inventoryEditor:queueView;
  const itemContext=createItemContext({onSelect:(value,meta)=>{
    clearHover();viewerEmpty.hidden=true;viewerIdentity.hidden=false;viewerName.textContent=value.item?.listing_title||value.item?.title||'Loading item…';viewerMode.textContent=value.kind==='inventory'?'Inventory':value.kind==='identify'?'Identification':'Review';viewerFeedback.replaceChildren();reviewHost.hidden=value.kind==='inventory';inventoryHost.hidden=value.kind!=='inventory';
    open(viewerPanel,{focus:meta.reason==='activate'});
    const task=value.kind==='inventory'?inventoryEditor.inspect(value.item):queueView.showItem(value.id,{kind:value.kind});
    Promise.resolve(task).then(()=>{if(meta.isCurrent()){const item=value.kind==='inventory'?value.item:queueView.currentItem;viewerName.textContent=item?.id===value.id?(item.listing_title||item.title||'Untitled item'):'Item information unavailable';}}).catch(error=>{if(meta.isCurrent())viewerFeedback.replaceChildren(banner(error.message,{tone:'danger'}));});
  }});
  async function inspectContext(value,{reason='activate'}={}){
    if(!session||!selectedWorkspace)return false;
    if(reason!=='activate')return previewContext(value);
    clearHover();if(switchDialog||currentEditor()?.isBusy)return false;
    const previous=itemContext.current;
    if(previous&&(previous.id!==value.id||previous.kind!==value.kind)&&currentEditor()?.isDirty){
      const own=++selectionRequest,editor=currentEditor();
      const choice=await new Promise(resolve=>{
        const status=element('output',{role:'status'});
        const save=button('Save changes and switch',{onClick:async()=>{save.disabled=true;keep.disabled=stay.disabled=true;try{if(await editor.saveEdits()){decision.close('switch');}else{status.textContent='Changes could not be saved. Your draft is kept; check the item feedback.';}}catch(error){status.textContent=error.message;}finally{save.disabled=keep.disabled=stay.disabled=false;}}});
        const keep=button('Keep draft and switch',{onClick:()=>decision.close('switch')}),stay=button('Stay on this item',{onClick:()=>decision.close('stay')});
        const decision=modal({title:'Save changes to the current item?',content:stack([element('p',{},'Your current edits are cached for this session. Save them before switching, keep the draft for later, or stay here.'),status]),footer:[save,keep,stay],onClose:result=>{decision.dispose();if(switchDialog===decision)switchDialog=null;resolve(result);}});switchDialog=decision;decision.show();
      });
      if(own!==selectionRequest||choice!=='switch'||!session||!selectedWorkspace)return false;
    }
    const same=previous?.id===value.id&&previous.kind===value.kind;
    const selected=itemContext.select(value,{reason});if(selected&&same){open(viewerPanel);const task=value.kind==='inventory'?inventoryEditor.inspect(value.item):queueView.showItem(value.id,{kind:value.kind});Promise.resolve(task).catch(error=>viewerFeedback.replaceChildren(banner(error.message,{tone:'danger'})));}return selected;
  }
  async function previewContext(value){
    if(switchDialog)return false;clearTimeout(previewTimer);
    if(itemContext.current?.id===value.id&&itemContext.current.kind===value.kind){clearHover();open(viewerPanel,{focus:false});return true;}
    clearHover();previewOrigin=value.kind==='inventory'?'inventory':'queue';const own=previewGeneration,workspaceId=selectedWorkspace,accessToken=session.accessToken;previewRequest=new AbortController();const signal=previewRequest.signal;
    open(viewerPanel,{focus:false});hoverInfo.hidden=false;hoverInfo.replaceChildren(element('p',{role:'status'},'Loading item information…'));
    try{
      const data=value.kind==='inventory'?{item:value.item}:await workflowClient.call(`/items/${value.id}`,{workspaceId,accessToken,signal});
      if(signal.aborted||own!==previewGeneration||workspaceId!==selectedWorkspace)return false;
      if(!data?.item||data.item.id!==value.id||data.item.workspace_id&&data.item.workspace_id!==workspaceId)throw Error('Unexpected item information');
      const item=data.item;previewResource=itemThumbnail(item,loadThumbnail);
      hoverInfo.replaceChildren(stack([element('strong',{},item.listing_title||item.title||'Item information'),button('Close preview',{onClick:clearHover})],{direction:'row'}),previewResource,keyValue('Status',item.status||'Unknown'),keyValue('Price',item.approved_price_minor==null&&item.suggested_price_minor==null?'Unknown':`$${((item.approved_price_minor??item.suggested_price_minor)/100).toFixed(2)}`),element('p',{},item.description||item.research_summary||''),keyValue('Measured grams',item.inspection_results?.weight_g??item.weight_grams??'Unknown'),button('Open item',{onClick:()=>inspectContext(value,{reason:'activate'})}));
    }catch(error){if(!signal.aborted&&own===previewGeneration)hoverInfo.replaceChildren(banner(error.message,{tone:'warning'}));}
    return true;
  }
  function leaveInspection(origin){if(disposed||typeof origin==='string'&&origin!==previewOrigin)return;clearTimeout(previewTimer);previewTimer=setTimeout(clearHover,160);}
  viewerPanel.addEventListener('pointerenter',()=>clearTimeout(previewTimer));viewerPanel.addEventListener('pointerleave',leaveInspection);
  viewerPanel.addEventListener('keydown',event=>{if(event.key==='Escape'&&!hoverInfo.hidden){event.stopPropagation();clearHover();}});
  const showsPanel=element('base-panel',{id:'merchant-shows',title:'Shows',resizable:true,hidden:true,
    style:{'--x':'50px','--y':'30px','--w':'1120px','--h':'760px'}});
  const studioPanel=element('base-panel',{id:'merchant-investigation-studio',title:'Studio · Production',resizable:true,hidden:true,style:{'--x':'320px','--y':'50px','--w':'1000px','--h':'760px'}});
  const investigationPanel=element('base-panel',{id:'merchant-investigations',title:'Investigations',resizable:true,hidden:true,placement:'left',style:{'--x':'0px','--y':'45px','--w':'330px','--h':'720px','--flyout-width':'330px'}});
  const hostPanel=element('base-panel',{id:'merchant-host-information',title:'Host information',resizable:true,hidden:true,placement:'right',style:{'--x':'900px','--y':'45px','--w':'360px','--h':'710px','--flyout-width':'360px'}});
  let investigationSource,investigationsView,studioView,hostView;
  const openInvestigations=()=>open(investigationPanel);
  const openHost=()=>open(hostPanel);
  const connectionsPanel=element('base-panel',{id:'merchant-connections',title:'API & connectors',resizable:true,hidden:true,style:{'--x':'70px','--y':'40px','--w':'620px','--h':'650px'}});
  const settingsPanel=element('base-panel',{id:'merchant-panel-settings',title:'Panel settings',icon:'settings',hidden:true,style:{'--x':'60px','--y':'70px','--w':'340px','--h':'200px'}});
  const connections=workflowClient?createConnectionsView({client:workflowClient,onChanged:()=>source.refresh()}):null;
  if(connections)connectionsPanel.append(connections);
  const tokensPanel=element('base-panel',{id:'merchant-tokens',title:'Tokens & activity',resizable:true,hidden:true,style:{'--x':'70px','--y':'60px','--w':'440px','--h':'560px'}});
  const tokensView=workflowClient?createTokensView({client:workflowClient}):null;if(tokensView)tokensPanel.append(tokensView);
  const functionsPanel=element('base-panel',{id:'merchant-user-functions',title:'User functions',hidden:true,style:{'--x':'100px','--y':'70px','--w':'440px','--h':'520px'}});
  const functionView=userFunctionArea();functionsPanel.append(functionView);
  function updateFunctions(){
    if(!session||!selectedWorkspace||!intake?.state.draft){functionView.clear();return;}
    const itemId=intake.state.draft.id,workspaceId=selectedWorkspace;
    functionView.setActions([{id:'send-to-ai',label:'Send current input to AI',disabled:intake.state.phase!=='ready'||intake.state.draft.frozen,run:async()=>{if(workspaceId!==selectedWorkspace||itemId!==intake.state.draft?.id)throw Error('The current input changed');await intake.send();if(itemId===intake.state.draft?.id)throw Error(intake.state.message||'Check the input before sending to AI');}}]);
  }
  const businessPanels = [navigation, inventoryPanel, intakePanel, inputPanel, viewerPanel, queuePanel, showsPanel, studioPanel, investigationPanel, hostPanel, connectionsPanel,settingsPanel,functionsPanel,tokensPanel];
  const panelVisibility = new Map(businessPanels.map(panel => [panel, panel.hidden]));
  let workspaceVisible = false;
  function showWorkspace(visible) {
    root.toggleAttribute('data-signed-out', !visible);
    if (visible === workspaceVisible) return;
    for (const panel of businessPanels) {
      if (!visible) panelVisibility.set(panel, panel.hidden);
      panel.hidden = visible ? panelVisibility.get(panel) : true;
    }
    workspaceVisible = visible;
  }
  // Hide before mounting, so signed-out visitors never see workspace chrome flash.
  for (const panel of businessPanels) panel.hidden = true;
  function open(panel,{focus=true}={}) { const previousFocus=document.activeElement;if (!session && panel !== accountPanel) return; panel.hidden = false; if (panel.hasAttribute('minimized')) panel.restore(); if (panel.hasAttribute('edge') && !panel.hasAttribute('open')) panel.toggle(); panel.raise(); if(focus)panel.focusTitle();else if(previousFocus?.isConnected&&document.activeElement!==previousFocus)previousFocus.focus({preventScroll:true}); }
  let activeList='merchant-inventory';
  const toolButton=button('Tools',{'aria-label':'Workspace tools'});
  const toolActions=element('div',{className:'merchant-tool-actions'}),toolLayoutNotice=element('output',{role:'status'});
  const toolsMenu=popover(toolButton,toolActions,{label:'Workspace tools'});toolsMenu.node.classList.add('merchant-tools-menu');
  const tool=(label,run)=>button(label,{onClick:()=>{toolsMenu.hide();run();}});
  function compactWorkspace(){
    if(!panels||!selectedWorkspace)return;
    try{
      const dimensions={width:root.clientWidth,height:root.clientHeight,top:parseFloat(root.style.getPropertyValue('--panel-bar-height'))||40};
      const layout=merchantCompactLayout(panels.snapshot(),dimensions,{activeList,protectedIds:panels.panels.filter(panel=>panel.hasAttribute('pinned')).map(panel=>panel.id)});
      panels.applyLayout(layout);open(root.querySelector(`#${activeList}`));layoutNotice.textContent=toolLayoutNotice.textContent='Compact workspace applied. Item data and drafts are retained.';
    }catch(error){layoutNotice.textContent=toolLayoutNotice.textContent=error.message;toolsMenu.show();}
  }
  const layoutNotice=element('output',{role:'status'});
  toolActions.append(tool('Account',()=>open(accountPanel)),...(workflowClient?[tool('Cameras',()=>open(intakePanel)),tool('Input inventory',()=>open(inputPanel)),tool('Item viewer',()=>{clearHover();open(viewerPanel);}),tool('Tokens & activity',()=>{open(tokensPanel);tokensView?.refresh();}),tool('Compact workspace',compactWorkspace)]:[]),tool('Panel settings',()=>open(settingsPanel)),tool('User functions',()=>open(functionsPanel)),...(connections?[tool('API & connectors',()=>{open(connectionsPanel);connections.refresh();})]:[]));
  toolActions.append(toolLayoutNotice);
  navigation.append(stack([
    element('strong',{},'Merchant’s Square'),
    ...(workflowClient?[button('Add inventory',{onClick:()=>{open(intakePanel,{focus:false});open(inputPanel);}}),button('Queue',{onClick:()=>{activeList='merchant-queue';open(queuePanel);queueView?.showPending();}})]:[]),
    button('Inventory',{onClick:()=>{activeList='merchant-inventory';open(inventoryPanel);}}),
    ...(workflowClient?[button('Shows',{onClick:()=>{activeList='merchant-shows';open(showsPanel);whatnotShows?.loadAvailable();}}),button('Studio',{onClick:()=>{activeList='merchant-investigation-studio';open(studioPanel);}}),button('Investigations',{onClick:()=>open(investigationPanel)})]:[]),toolButton,
  ],{direction:'row',className:'merchant-nav'}),toolsMenu.node);


  const email = input({ type: 'email', name: 'email', required: true, autocomplete: 'username' });
  const password = input({ type: 'password', name: 'password', required: true, autocomplete: 'current-password' });
  const submit = button('Sign in', { type: 'submit', variant: 'primary' });
  const switchMode = button('Create account', { variant: 'quiet', onClick: () => {
    if (submit.disabled) return;
    creating = !creating; password.value = '';
    password.autocomplete = creating ? 'new-password' : 'current-password';
    submit.textContent = creating ? 'Create account' : 'Sign in';
    switchMode.textContent = creating ? 'Back to sign in' : 'Create account';
    form.setAttribute('aria-label', creating ? 'Create account' : 'Sign in');
    message.replaceChildren();
  } });
  const cancel = button('Cancel', { hidden: true, onClick: () => {
    const accountCreation = creating; auth.cancel?.();clear();
    message.replaceChildren(...(accountCreation ? [banner('Stopped waiting. Check your email before trying again; the account request may already have completed.')] : []));
  } });
  const form = element('form', { 'aria-label': 'Sign in' }, [field('Email', email), field('Password', password),
    stack([submit, cancel, switchMode], { direction: 'row', style: { flexWrap: 'wrap' } }), element('p', { className: 'merchant-muted' }, auth.persistent?'Sign-in stays on this device for up to 30 days. Use Sign out on shared devices.':'Email and password only. Reloading this page requires sign-in again.')]);
  const recoveryHost=element('section',{hidden:true});let recoveryView;
  if(auth.requestRecovery)form.append(button('Forgot password?',{variant:'quiet',onClick:()=>{
    if(submit.disabled)return;password.value='';recoveryView?.dispose();
    recoveryView=createRecoveryView({auth,onClose:()=>{recoveryHost.hidden=true;recoveryHost.replaceChildren();form.hidden=false;}});
    form.hidden=true;recoveryHost.hidden=false;recoveryHost.replaceChildren(recoveryView);
  }}));
  const message = element('div', { 'aria-live': 'polite' });
  const identity = element('p');
  const workspaceArea = element('div');
  const signOut = button('Sign out', { onClick: () => leave() });
  const accountWallet=workflowClient?button('My tokens',{onClick:()=>{if(!session)return;tokensView.connect({accessToken:session.accessToken,...(selectedWorkspace?{workspaceId:selectedWorkspace}:{})});open(tokensPanel);tokensView.refresh();}}):null;
  const connected = stack([identity, signOut,...(accountWallet?[accountWallet]:[]), workspaceArea], { hidden: true });
  accountPanel.append(stack([form,recoveryHost, connected, message]));

  let inventory, photoView, inventoryEditor;
  let intake, intakeView, queueView, showsSource, showsView, whatnotShows;
  if (workflowClient) {
    queueView = createQueueView({ client: workflowClient, photoRepository, loadThumbnail, researchCost:reviewCost, detailHost:reviewHost,detailFeedback:viewerFeedback,onInspect:(id,meta)=>inspectContext({id,kind:meta.kind},meta),onInspectEnd:()=>leaveInspection('queue'), onChanged: change => change?.item?source.replace(change.item):source.refresh(), onReturn: data => { open(inputPanel); intakeView.returnItem(data); } });
    intake = createIntakeSource({ client: workflowClient, drafts, beforeResearch:id=>intakeCost?intakeCost.confirm(id):Promise.resolve(true),onChange: state => {intakeView?.update(state);if(state.draft&&state.phase==='ready')intakeCost?.inspect(state.draft.existingItem?state.draft.id:null);updateFunctions();}, onSent: id => {
      intakeCost?.refresh();source.refreshLocal?.(); queueView.refresh(); queueView.openItem(id,{defer:true});
    } });
    intakeView = createIntakeView({ source: intake,formHost, loadSavedPhoto: photoRepository ? ({ itemId, photoId, signal }) => {
      if (!session || !selectedWorkspace) throw new Error('Sign in to load item photos.');
      return photoRepository.get({ itemId, photoId, signal, workspaceId: selectedWorkspace, accessToken: session.accessToken });
    } : undefined }); intakePanel.append(intakeView); queuePanel.append(queueView);
  }
  const photos = photoRepository ? createPhotoSource({ repository: photoRepository, onChange: state => photoView?.update(state) }) : null;
  if (photos) photoView = createPhotoView({ source: photos });
  function updateInventory(state) {
    inventory?.update(state);showsSource?.setInventory(state);const selectedItem=state.items.find(item=>item.id===itemContext.current?.id);if(selectedItem)viewerName.textContent=selectedItem.listing_title||selectedItem.title||'Untitled item';
    inventoryPanel.summary = { label: 'Inventory', items: state.phase === 'ready' ? [{ id: 'loaded', label: 'Items loaded', value: state.items.length }] : [],
      status: { label: ({ ready: 'Loaded', disconnected: 'Select workspace', loading: 'Loading', error: 'Unable to load' })[state.phase], tone: state.phase === 'error' ? 'danger' : 'neutral' } };
  }
  const source = workflowClient ? createCatalogSource({client:workflowClient,onChange:updateInventory}) : createInventorySource({repository,onChange:updateInventory});
  let eventTimer,eventStatus='unavailable',eventGeneration=0;const changedIds=new Set();
  const eventUpdates=eventsFactory?.({onStatus:value=>{eventStatus=value;},onChange:change=>{
    if(!session||!selectedWorkspace)return;
    if(change.type==='reconnected'){cache?.invalidate();source.refreshLocal?.();queueView?.refresh();return;}
    if(change.operation!=='DELETE'&&cache?.versionOf(change.id)>=change.version)return;
    changedIds.add(change.id);clearTimeout(eventTimer);eventTimer=setTimeout(applyEvents,500);
  }});
  async function applyEvents(){
    if(!session||!selectedWorkspace||!changedIds.size||document.hidden||![inventoryPanel,queuePanel,showsPanel].some(panel=>!panel.hidden&&!panel.hasAttribute('minimized')&&(!panel.hasAttribute('edge')||panel.hasAttribute('open'))))return;
    const own=eventGeneration,ids=[...changedIds].slice(0,50);ids.forEach(id=>changedIds.delete(id));
    cache?.invalidate(key=>key.includes('?')||ids.some(id=>key===`/items/${id}`));
    try{const result=await workflowClient.call('/items/changes',{workspaceId:selectedWorkspace,accessToken:session.accessToken,method:'POST',body:{ids}});if(own!==eventGeneration)return;
      if(!Array.isArray(result.items)||result.items.some(item=>item.workspace_id!==selectedWorkspace||!ids.includes(item.id)))throw Error('Invalid changed inventory response');
      for(const item of result.items){cache?.mergeItem(item);source.replace(item);queueView?.applyItem(item);}
      for(const id of result.missing||[]){if(ids.includes(id)){source.remove?.(id);queueView?.removeItem(id);}}
    }catch(error){if(own===eventGeneration&&[401,403].includes(error.status)){clear();message.replaceChildren(banner('Your access changed. Sign in again.'));}}
    if(changedIds.size&&own===eventGeneration)eventTimer=setTimeout(applyEvents,500);
  }
  const stopCachedUpdates=cache?.subscribe(change=>{if(change.type==='item'){source.replace(change.item);queueView?.applyItem(change.item);}});
  const researchFallback=setInterval(()=>{if(eventStatus==='connected'||document.hidden)return;for(const item of source.state.items)if(['queued','identifying','researching','preparing_listing'].includes(item.status)&&/^[a-f0-9-]{36}$/i.test(item.localId||item.id))changedIds.add(item.localId||item.id);for(const id of queueView?.activeResearchIds()||[])changedIds.add(id);if(changedIds.size)applyEvents();},30000);

  const stockRefresh=workflowClient?createCatalogRefresh({source,
    isVisible:()=>!document.hidden&&[inventoryPanel,showsPanel].some(panel=>!panel.hidden&&!panel.hasAttribute('minimized')&&(!panel.hasAttribute('edge')||panel.hasAttribute('open'))),
    isPaused:()=>inventoryEditor?.isDirty||inventory?.previewOpen?.()||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName),
  }):null;
  const inspectPhoto=itemId=>{
    if(!itemId||!session||!selectedWorkspace)photos?.disconnect();
    else photos?.connect({itemId,workspaceId:selectedWorkspace,accessToken:session.accessToken});
  };
  if(workflowClient)inventoryEditor=createItemViewer({client:workflowClient,onSaved:item=>source.replace(item),onStoreSaved:(variant,currency)=>source.replaceStore(variant,currency),onRepaired:()=>source.refresh(),onReview:id=>inspectContext({id,kind:'review'},{reason:'activate'}),onInspect:inspectPhoto});
  async function loadThumbnail(item,signal){
    if(item.main_image_url)try{const url=new URL(item.main_image_url);if(url.protocol==='https:'&&!url.username&&!url.password)return {url:url.href};}catch{}
    if(!photoRepository||!session||!selectedWorkspace||item.storeOnly)return null;
    const accessToken=session.accessToken,workspaceId=selectedWorkspace;
    const result=await photoRepository.list({itemId:item.id,workspaceId,accessToken,signal});const photo=result.photos.find(p=>p.uploadStatus==='uploaded'&&!p.removedAt);if(!photo)return null;
    const blob=await photoRepository.get({itemId:item.id,photoId:photo.id,variant:photo.aiPath?'ai':'original',workspaceId,accessToken,signal});signal.throwIfAborted();const url=URL.createObjectURL(blob);return {url,release:()=>URL.revokeObjectURL(url)};
  };
  inventory = workflowClient ? createCatalogView({source,editor:inventoryEditor,photoView,client:workflowClient,onInspect:(item,meta)=>inspectContext({id:item.id,kind:'inventory',item},meta),onInspectEnd:()=>leaveInspection('inventory'),onDragStart:(event,id)=>handoff.start(event,id),onDragEnd:()=>handoff.end(),showTargets:()=>showsView?.targets()||[],onAddToShow:(id,target)=>{showsView.addItem(id,target);open(showsPanel);},loadThumbnail}) : createInventoryView({source,photoView,onInspect:inspectPhoto}); inventoryPanel.append(inventory);if(inventoryEditor){inventoryHost.append(inventoryEditor);if(photoView)inventoryHost.append(photoView);}
  if(workflowClient){
    investigationSource=createInvestigationSource({client:workflowClient,onChange:()=>{investigationsView?.update();studioView?.update();hostView?.update();}});
    investigationsView=createInvestigationsView({source:investigationSource,onSelected:()=>{}});
    studioView=createStudioControl({source:investigationSource,client:workflowClient,onOpenInvestigations:openInvestigations,onOpenHost:openHost});
    hostView=createHostInformation({source:investigationSource});
    const makePinAction=panel=>{
      const control=button('Pin open',{onClick:()=>{
        const pinned=panel.toggleAttribute('pinned');
        if(pinned){panel.hidden=false;panel.setAttribute('open','');}
        control.textContent=pinned?'Unpin':'Pin open';
      }});
      return control;
    };
    investigationPanel.append(makePinAction(investigationPanel),investigationsView.node);
    studioPanel.append(studioView.node);
    hostPanel.append(makePinAction(hostPanel),hostView.node);
    showsSource=createShowsSource({client:workflowClient,sharedInventory:true,refreshInventory:()=>source.refresh(),isVisible:()=>!showsPanel.hidden,onChange:state=>{showsView?.update(state);inventory?.refreshTargets?.();}});
    showsView=createShowsView({source:showsSource,loadThumbnail,onOpenInventory:()=>open(inventoryPanel),resolveDrop:event=>handoff.resolve(event),onInspect:item=>inspectContext({id:item.id,kind:'inventory',item},{reason:'activate'})});
    whatnotShows=createWhatnotShowsView({client:workflowClient,onPlan:show=>showsView.openWhatnotShow(show)});
    showsPanel.append(whatnotShows,showsView);
  }
  updateInventory(source.state);
  root.append(navigation, accountPanel, inventoryPanel,settingsPanel,functionsPanel, ...(workflowClient ? [intakePanel,inputPanel,viewerPanel, queuePanel, showsPanel, studioPanel, investigationPanel, hostPanel, connectionsPanel,tokensPanel] : []));
  const scopeObserver = new MutationObserver(() => {
    if(changedIds.size){clearTimeout(eventTimer);eventTimer=setTimeout(applyEvents,500);}
    inventory?.setVisible?.(!inventoryPanel.hidden&&!inventoryPanel.hasAttribute('minimized')&&(!inventoryPanel.hasAttribute('edge')||inventoryPanel.hasAttribute('open'))); 
    if (intakePanel.hidden || intakePanel.hasAttribute('minimized') || intakePanel.hasAttribute('edge') && !intakePanel.hasAttribute('open')) intakeView?.stopInputs();
    if(connectionsPanel.hidden||connectionsPanel.hasAttribute('minimized')||connectionsPanel.hasAttribute('edge')&&!connectionsPanel.hasAttribute('open'))connections?.clearSecrets();
    showsView?.setVisible(!showsPanel.hidden&&!showsPanel.hasAttribute('minimized')&&(!showsPanel.hasAttribute('edge')||showsPanel.hasAttribute('open')));
    if(viewerPanel.hidden||viewerPanel.hasAttribute('minimized')||viewerPanel.hasAttribute('edge')&&!viewerPanel.hasAttribute('open'))clearHover();
    queueView?.setVisible(!queuePanel.hidden && !queuePanel.hasAttribute('minimized') && (!queuePanel.hasAttribute('edge') || queuePanel.hasAttribute('open')));
  });
  if (workflowClient) for (const panel of [inventoryPanel, intakePanel, inputPanel, viewerPanel, queuePanel, showsPanel, connectionsPanel]) scopeObserver.observe(panel, { attributes: true, attributeFilter: ['hidden', 'minimized', 'edge', 'open'] });
  const visibility = new AbortController();
  document.addEventListener('visibilitychange', () => { if (document.hidden) intakeView?.stopInputs();else if(session&&selectedWorkspace){if(changedIds.size)applyEvents();source.revalidate?.();queueView?.revalidate();} }, { signal: visibility.signal });
  let panels,layoutSettings;
  // Called after mounting so measured owner size and panel bounds are real.
  let settingsView;
  root.mount = () => {
    if (panels || disposed) return;
    inventoryPanel.style.setProperty('--w', `${Math.max(360, Math.min(1000, root.clientWidth - 390))}px`);
    panels = new PanelWorkspace(root, { stackBelow: 800 });
    settingsView=workspaceSettings(panels,root);settingsPanel.append(button('Compact workspace',{onClick:compactWorkspace}),layoutNotice,settingsView);
    layoutSettings=bindPanelSettings({root,workspace:panels,repository:panelSettings,defaults:workflowClient?merchantCompactDefaults({width:root.clientWidth,height:root.clientHeight,top:parseFloat(root.style.getPropertyValue('--panel-bar-height'))||40}):{},onError:text=>message.replaceChildren(banner(text,{tone:'warning'}))});
    if(auth.restore)restoreSignIn();
  };
  function clear() {
    recoveryView?.dispose();recoveryView=null;recoveryHost.replaceChildren();recoveryHost.hidden=true;
    resetContext();eventGeneration++;clearTimeout(eventTimer);changedIds.clear();eventUpdates?.disconnect();
    layoutSettings?.disconnect();cache?.clear();functionView.clear();
    generation++; request?.abort(); clearTimeout(expiration); session = null; selectedWorkspace = null; handoff.clear();connections?.disconnect();tokensView?.disconnect();intakeCost?.clear();reviewCost?.clear();
    showWorkspace(false);panelVisibility.set(tokensPanel,true);tokensPanel.hidden=true;
    accountPanel.hidden = false;
    if (accountPanel.hasAttribute('minimized')) accountPanel.restore();
    if (accountPanel.hasAttribute('edge')) accountPanel.setAttribute('open', '');
    source.disconnect(); photos?.disconnect(); password.value = ''; email.value = ''; identity.textContent = '';
    whatnotShows?.disconnect(); showsSource?.disconnect(); showsView?.disconnect();investigationSource?.disconnect();studioView?.disconnect();hostView?.disconnect();investigationsView?.disconnect(); inventoryEditor?.disconnect(); inventory?.disconnect?.(); intake?.disconnect(); queueView?.disconnect(); intakeView?.stopInputs();
    workspaceArea.replaceChildren(); connected.hidden = true; form.hidden = false;
    email.disabled = password.disabled = submit.disabled = switchMode.disabled = false; cancel.hidden = true;
  }
  async function leave() {
    const token = session?.accessToken; clear(); message.replaceChildren();
    const current = generation;
    if (token) {
      try { await auth.signOut({ accessToken: token }); }
      catch { if (!disposed && current === generation) message.replaceChildren(banner('Signed out on this page. The service could not confirm session revocation.', { tone: 'warning' })); }
    }
  }
  async function workspaces(current) {
    workspaceArea.replaceChildren(element('p', { role: 'status' }, 'Loading your workspaces…'));
    try {
      const rows = await reader.read('workspaces', { select: 'id,name', order: 'name.asc,id.asc', limit: 101 }, { accessToken: session.accessToken, signal: request.signal });
      if (disposed || current !== generation) return;
      if (rows.length > 100 || rows.some(row => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.id) || typeof row.name !== 'string')) throw new Error('Invalid workspaces');
      if (!rows.length) {
        const name=input({required:true,maxLength:120,name:'workspace-name',autocomplete:'organization'}),create=button('Create my business workspace',{type:'submit'});
        const setup=element('form',{'aria-label':'Create business workspace'},[field('Business name',name),create]);
        setup.addEventListener('submit',async event=>{event.preventDefault();if(create.disabled||!setup.reportValidity())return;create.disabled=true;
          try{await workflowClient.call('/workspaces',{accessToken:session.accessToken,method:'POST',body:{name:name.value},signal:request.signal});if(current===generation)await workspaces(current);}
          catch(error){if(current===generation){message.replaceChildren(banner(error.message,{tone:'danger'}));create.disabled=false;}}
        });
        workspaceArea.replaceChildren(emptyState({title:'Create your business workspace',description:'Your inventory and service connections belong to this private workspace.'}),...(workflowClient?[setup]:[])); return;
      }
      const picker = select([{ value: '', label: 'Choose a workspace' }, ...rows.map(row => ({ value: row.id, label: row.name }))], {
        label: 'Business workspace', value: '', onChange: () => choose(picker.value),
      });
      const choose = id => {
        resetContext();eventGeneration++;clearTimeout(eventTimer);changedIds.clear();eventUpdates?.disconnect();
    layoutSettings?.disconnect();cache?.clear();functionView.clear();
        source.disconnect(); photos?.disconnect();
        whatnotShows?.disconnect(); showsSource?.disconnect(); showsView?.disconnect();investigationSource?.disconnect();studioView?.disconnect();hostView?.disconnect();investigationsView?.disconnect(); inventoryEditor?.disconnect(); inventory?.disconnect?.(); intake?.disconnect(); queueView?.disconnect(); intakeView?.stopInputs();
        selectedWorkspace = null;handoff.clear();connections?.disconnect();
        if (session && session.expiresAt > now() && rows.some(row => row.id === id)) {
          selectedWorkspace = id;
          cache?.connect({userId:session.user.id,workspaceId:id});eventUpdates?.connect({workspaceId:id,accessToken:session.accessToken});
          layoutSettings?.connect({userId:session.user.id,workspaceId:id});updateFunctions();
          source.connect({ workspaceId: id, accessToken: session.accessToken });
          const scope = { workspaceId: id, userId: session.user.id, accessToken: session.accessToken };handoff.connect(scope);itemContext.connect(scope);
          intakeCost?.connect(scope);reviewCost?.connect(scope);tokensView?.connect(scope);if(!tokensPanel.hidden)tokensView?.refresh();connections?.connect(scope);whatnotShows?.connect(scope);showsSource?.connect(scope);studioView?.connect(scope);hostView?.connect(scope);void investigationSource?.connect(scope);showsSource?.setInventory(source.state); showsView?.setVisible(!showsPanel.hidden&&!showsPanel.hasAttribute('minimized')); inventoryEditor?.connect(scope); inventory?.connect?.(scope); intake?.connect(scope); queueView?.connect(scope);
          accountPanel.hidden=true;panels?.layout();
          if(initialPurchaseId&&tokensView){const id=initialPurchaseId;initialPurchaseId=null;open(tokensPanel);tokensView.reconcile(id);}
          if(shopifyConnected&&connections){shopifyConnected=false;open(connectionsPanel);connections.refresh();}
        }
      };
      workspaceArea.replaceChildren(field('Business workspace', picker), element('p', { className: 'merchant-muted' }, 'Only workspaces assigned to this account are listed.'));
      if(initialWorkspaceId&&rows.some(row=>row.id===initialWorkspaceId)){const id=initialWorkspaceId;initialWorkspaceId=null;picker.value=id;choose(id);return;}
      if (rows.length === 1) { picker.value = rows[0].id; choose(rows[0].id); }
    } catch {
      if (!disposed && current === generation) workspaceArea.replaceChildren(banner('Workspaces could not be loaded.', { tone: 'danger' }), button('Retry', { onClick: () => workspaces(current) }));
    }
  }
  function scheduleExpiration(){
    clearTimeout(expiration);const lifetime=session.expiresAt-now();if(lifetime<=0)throw Error('Expired session');
    expiration=setTimeout(async()=>{const current=generation;
      if(auth.restore)try{const next=await auth.restore({signal:request.signal});if(current!==generation||disposed)return;if(!next||next.user.id!==session.user.id)throw Error('Expired session');session=next;eventUpdates?.renew(next.accessToken);scheduleExpiration();return;}catch{}
      if(current===generation&&!disposed){clear();message.replaceChildren(banner('Your session expired. Sign in again.'));}
    },Math.min(Math.max(auth.restore?1000:0,lifetime-(auth.restore?60000:0)),2147483647));
  }
  async function acceptSignIn(result,current){
    session=result;form.hidden=true;connected.hidden=false;identity.textContent=result.user.email;message.replaceChildren();cancel.hidden=true;scheduleExpiration();showWorkspace(true);await workspaces(current);
  }
  async function restoreSignIn(){
    const current=++generation;request?.abort();request=new AbortController();email.disabled=password.disabled=submit.disabled=switchMode.disabled=true;cancel.hidden=false;
    message.replaceChildren(element('p',{role:'status'},'Restoring secure sign-in…'));
    try{const result=await auth.restore({signal:request.signal});if(disposed||current!==generation)return;if(result)await acceptSignIn(result,current);else{clear();message.replaceChildren();}}
    catch{if(current===generation&&!disposed){clear();message.replaceChildren(banner('Saved sign-in could not be confirmed.'),button('Retry saved sign-in',{onClick:restoreSignIn}));}}
  }
  const stopSignOutSync=auth.subscribeSignedOut?.(text=>{if(!disposed){clear();message.replaceChildren(banner(text||'Your session ended.'));}});
  form.addEventListener('submit', async event => {
    event.preventDefault(); if (submit.disabled || !form.reportValidity() || disposed) return;
    generation++; const current = generation; request?.abort(); request = new AbortController();
    const credentials = { email: email.value, password: password.value, signal: request.signal };
    password.value = ''; email.disabled = password.disabled = submit.disabled = switchMode.disabled = true; cancel.hidden = false;
    message.replaceChildren(element('p', { role: 'status' }, creating ? 'Creating account…' : 'Signing in…'));
    try {
      if (creating) {
        const result = await auth.signUp(credentials);
        if (disposed || current !== generation) return;
        clear(); creating = false; password.autocomplete = 'current-password';
        submit.textContent = 'Sign in'; switchMode.textContent = 'Create account'; form.setAttribute('aria-label', 'Sign in');
        message.replaceChildren(banner(result.needsConfirmation
          ? 'Check your email for a confirmation link if this address can be registered. After confirming, return here to sign in.'
          : 'You can now sign in with your email and password.'));
        return;
      }
      const result = await auth.signIn(credentials);
      if (disposed || current !== generation) return;
      await acceptSignIn(result,current);
    } catch (error) {
      if (disposed || current !== generation) return;
      const accountCreation = creating;
      clear(); message.replaceChildren(banner(error.code === 'network_error' ? accountCreation ? 'The account request could not be confirmed. Check your email before trying again.' : 'Could not reach the service. Check your connection.' : error.code === 'rate_limited' ? 'Too many attempts. Wait before trying again.' : accountCreation ? 'Account creation could not be completed. Check the email address and password requirements, or sign in if you already have an account.' : 'Sign-in failed. Check your credentials and account confirmation.', { tone: 'danger' }));
    } finally { credentials.password = ''; }
  });
  root.dispose = () => { if (disposed) return; clear(); disposed = true; scopeObserver.disconnect();toolsMenu.dispose();clearTimeout(previewTimer);clearInterval(researchFallback);stopCachedUpdates?.();eventUpdates?.dispose(); stockRefresh?.dispose();visibility.abort();stopSignOutSync?.();
    connections?.dispose();whatnotShows?.dispose();showsSource?.dispose(); showsView?.dispose();investigationsView?.dispose();investigationSource?.dispose();studioView?.dispose();hostView?.dispose(); inventoryEditor?.dispose(); inventory?.dispose?.(); source.dispose(); photos?.dispose(); photoView?.dispose(); intake?.dispose(); intakeView?.dispose(); queueView?.dispose(); functionView.dispose();settingsView?.dispose();layoutSettings?.dispose();tokensView?.dispose();cache?.dispose();panels?.dispose(); root.replaceChildren(); };
  return root;
}
