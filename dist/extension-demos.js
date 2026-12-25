import {createAssetBrowser} from './tools/assets/asset-browser.js';
import {createSpriteEditor} from './tools/assets/sprite-editor.js';
import {createSpriteDraft} from './tools/assets/sprite-draft.js';
import {newSprite} from './core/sprites.js';
import { taskProgress } from './atoms/task-progress.js';
import { createPublicShare } from './components/public-share.js';
import { createConditionalCalculation, createConditionalSubscriptions } from './components/conditional-calculation.js';
import { CONDITIONAL_SUBSCRIPTION_EXAMPLES, createSyntheticSubscriptionHost } from './presets/conditional-subscription-examples.js';
import { CONDITIONAL_CALCULATION_EXAMPLES } from './presets/conditional-calculation-examples.js';
import { createCollectionManager } from './components/collection-manager.js';
import { createCollectionActionPreview } from './components/collection-builder.js';
import { COLLECTION_ACTION_EXAMPLES, createSyntheticCollectionAction } from './presets/collection-action-examples.js';
import { COLLECTION_BUILDER_EXAMPLES } from './presets/collection-builder-examples.js';
import { PUBLIC_SHARE_EXAMPLES } from './presets/public-share-examples.js';
import { createImageInspector } from './components/image-inspector.js';
import { createRecordDetails } from './components/record-details.js';
import { RECORD_EXAMPLES } from './presets/record-examples.js';
import {userFunctionArea} from './components/user-functions.js';
import {panelHeaderTabs} from './components/panel-header-tabs.js';
import {tabs} from './atoms/layout.js';
import {panelGroupControls} from './components/panel-groups.js';
import {collectionSearch} from './atoms/collection-search.js';
import {itemCollection} from './components/item-collection.js';
import { createTokenPacks } from './components/token-packs.js';
import { EXAMPLE_MONETIZATION_CATALOG } from './presets/monetization.js';
import { createProfileEditor } from './components/profile-editor.js';
import { createCommunicationMethods } from './components/communication-methods.js';
import { connectorDefinition, connectorTools } from './core/connectors.js';
import { PanelWorkspace } from './components/workspace.js';
import {workspaceSettings} from './components/workspace-settings.js';
import './components/panels.js';
import { element, text, link } from './atoms/ui.js';
import { button, input, select, field, toggle } from './atoms/inputs.js';
import { stack } from './atoms/layout.js';
import { devicePicker, captureStatus } from './atoms/peripherals.js';
import './atoms/ink.js';
import { informationRow } from './atoms/information-row.js';
import { InputInfoSettings } from './core/input-information.js';
import { Notebook } from './core/notes.js';
import { createNoteView } from './components/note-view.js';
import { createNoteBoard } from './components/note-board.js';
import { attachInputInformation } from './components/input-information.js';
import { inputInformationSettings } from './components/input-settings.js';

/** One native fixture composition across supplied domains; no external delivery. */
export function createConditionalSubscriptionDemo(example=CONDITIONAL_SUBSCRIPTION_EXAMPLES[0]){
 const host=createSyntheticSubscriptionHost(example),view=createConditionalSubscriptions({owner:host.owner},host.adapters),controller=new AbortController(),controls=new Map();let disposed=false,pending=false;
 const node=element('section',{'data-subscription-demo':example.id,style:{minWidth:'0'}}),notice=element('p',{role:'status'}),consent=toggle('I consent to this session subscription and its configured repeats.'),checkbox=consent.querySelector('input');
 const subscribe=button('Subscribe'),publish=button('Publish current source'),repeat=button('Repeat identical revision');
 function refresh(){if(!disposed)subscribe.disabled=!checkbox.checked||pending||view.snapshot().subscriptions.some(row=>row.id===example.config.id);}
 function values(){return Object.fromEntries(example.inputs.map(item=>{const control=controls.get(item.id);return [item.id,control.value===''?null:item.type==='boolean'?control.value==='true':control.validity.badInput?'invalid-native-number':control.value];}));}
 function update(){host.publish(values());notice.textContent='Synthetic source event published; no background monitoring.';}
 const on=(target,event,fn)=>target.addEventListener(event,fn,{signal:controller.signal});
 for(const item of example.inputs){
  const control=item.type==='boolean'?select([{value:'',label:'Unknown'},{value:'true',label:'True'},{value:'false',label:'False'}],{value:String(example.values[item.id]),label:item.label}):input({type:'number',step:0.01,value:example.values[item.id],'aria-label':item.label});
  controls.set(item.id,control);on(control,item.type==='boolean'?'change':'input',update);node.append(field(item.label,control));
 }
 on(checkbox,'change',refresh);on(subscribe,'click',async()=>{if(!checkbox.checked||pending)return;pending=true;refresh();try{await view.subscribe(example.config);notice.textContent='Subscribed after explicit consent and synthetic host authorization.';}catch{notice.textContent='Subscription rejected.';}finally{pending=false;refresh();}});
 on(publish,'click',update);on(repeat,'click',()=>{host.publish(values(),{revision:host.source.snapshot.revision});notice.textContent='Repeated revision; no duplicate notification request.';});
 on(view,'click',()=>queueMicrotask(refresh));
 node.prepend(element('h4',{},example.label),element('p',{},`Synthetic data and responses only. ${example.config.trigger.mode}; initial ${example.config.trigger.initial}; gap ${example.config.trigger.minimumSequenceGap}; max ${example.config.trigger.maxPerEpisode} per episode. Owner/source/destination: session / ${example.id} / synthetic-local.`));
 node.append(consent,stack([subscribe,publish,repeat],{direction:'row',style:{flexWrap:'wrap'}}),notice,view);refresh();
 return {node,view,host,dispose(){if(disposed)return;disposed=true;controller.abort();view.dispose();controls.clear();}};
}
export function extensionDemo(entry) {
  if(entry.id==='asset-browser'){
    const view=createAssetBrowser({repository:{list:async()=>[]},readOnly:true});
    return {node:stack([text('Catalog preview: no repository is opened and asset writes are disabled. Open Assets in the main workspace for actual browser storage; Library remains the capability catalog.'),view]),dispose:()=>view.dispose()};
  }
  if(entry.id==='sprite-editor'){
    const sessions=['World tile','Interface cursor'].map(name=>createSpriteDraft({document:newSprite(name,8,8)})),views=sessions.map(session=>createSpriteEditor({session}));
    return {node:stack([text('Two independent memory-only editing examples. No save adapter is attached; JSON/PNG export works. Open Assets in the main workspace for durable versions.'),...views]),dispose(){views.forEach(v=>v.dispose());sessions.forEach(s=>s.dispose());}};
  }

  if(entry.id==='conditional-calculation'){
    const selector=element('select',{'aria-label':'Conditional calculation example'},CONDITIONAL_CALCULATION_EXAMPLES.map(example=>element('option',{value:example.id},example.label)));
    let view=createConditionalCalculation(CONDITIONAL_CALCULATION_EXAMPLES[0].config,{values:CONDITIONAL_CALCULATION_EXAMPLES[0].values});const host=element('div',{},view);
    selector.onchange=()=>{view.dispose();const example=CONDITIONAL_CALCULATION_EXAMPLES.find(example=>example.id===selector.value);view=createConditionalCalculation(example.config,{values:example.values});host.replaceChildren(view);};
    const subscriptionSelector=element('select',{'aria-label':'Subscription example'},CONDITIONAL_SUBSCRIPTION_EXAMPLES.map(example=>element('option',{value:example.id},example.label)));
    let demo=createConditionalSubscriptionDemo();const subscriptionHost=element('div',{},demo.node);
    subscriptionSelector.onchange=()=>{demo.dispose();demo=createConditionalSubscriptionDemo(CONDITIONAL_SUBSCRIPTION_EXAMPLES.find(example=>example.id===subscriptionSelector.value));subscriptionHost.replaceChildren(demo.node);};
    return {node:stack([text('Fictional estimates. One pure evaluator; controls select explicit Calculate or automatic recalculation.'),selector,host,text('Optional session-only condition subscriptions; synthetic local responses, no external delivery.'),subscriptionSelector,subscriptionHost]),dispose:()=>{selector.onchange=subscriptionSelector.onchange=null;demo.dispose();view.dispose();}};
  }
  if(entry.id==='collection-builder'){
    const manager=createCollectionManager(COLLECTION_BUILDER_EXAMPLES.equipment,{collections:Object.entries(COLLECTION_BUILDER_EXAMPLES).map(([id,config])=>({id,name:config.label,config}))});
    const synthetic=createCollectionManager(COLLECTION_ACTION_EXAMPLES[0].config,{collections:COLLECTION_ACTION_EXAMPLES.map(example=>({id:example.id,name:example.label,config:example.config}))});
    const views=new Map(),content=element('div');
    for(const example of COLLECTION_ACTION_EXAMPLES){
      const host=createSyntheticCollectionAction(example,()=>{const row=synthetic.snapshot().collections.find(row=>row.id===example.id);if(!row)throw Error('Collection removed');const state=row.state;return {scopeId:'synthetic-demo',collectionId:row.id,revision:state.revision,sourceRevision:state.sourceRevision,entries:state.draft.entries,inputValid:state.inputValid,canApply:state.draft.canApply&&!state.stale};});
      const view=createCollectionActionPreview(host.action,host.adapters);views.set(example.id,view);content.append(view);
    }
    const controller=new AbortController();
    const refresh=()=>{const snapshot=synthetic.snapshot();for(const [id,view]of views){if(!snapshot.collections.some(row=>row.id===id)){view.dispose();view.remove();views.delete(id);continue;}view.hidden=id!==snapshot.selectedId;view.inert=view.hidden;view.refresh();}};
    synthetic.addEventListener('collection-state',refresh,{signal:controller.signal});synthetic.addEventListener('change',refresh,{signal:controller.signal});synthetic.addEventListener('click',refresh,{signal:controller.signal});refresh();
    return {node:stack([manager,text('Synthetic action fixtures — memory only; no provider writes.'),synthetic,content]),dispose:()=>{controller.abort();for(const view of views.values())view.dispose();views.clear();synthetic.dispose();manager.dispose();}};
  }
  if(entry.id==='public-item-sharing'){
    const selector=element('select',{'aria-label':'Public sharing example'},PUBLIC_SHARE_EXAMPLES.map(example=>element('option',{value:example.id},example.label)));
    const config=example=>{const {id,label,...source}=example;return source;};
    let view=createPublicShare(config(PUBLIC_SHARE_EXAMPLES[0]));const host=element('div',{},view);
    const catalog=itemCollection({label:'Public sharing actions',fields:[{key:'label',label:'Public item',type:'text'}],rows:PUBLIC_SHARE_EXAMPLES.map(({id,label})=>({id,label})),renderActions:id=>createPublicShare(config(PUBLIC_SHARE_EXAMPLES.find(example=>example.id===id)))});
    selector.onchange=()=>{view.dispose();view=createPublicShare(config(PUBLIC_SHARE_EXAMPLES.find(example=>example.id===selector.value)));host.replaceChildren(view);};
    return {node:stack([text('Fictional public URLs. Destination links leave this example only when clicked.'),selector,host,catalog]),dispose:()=>{selector.onchange=null;view.dispose();catalog.dispose();}};
  }
  if(entry.id==='panel-owned-flyouts'){
    const draft=element('textarea',{'aria-label':'Collection draft',value:'Choose a supplied collection; source data stays with its owner.'});
    const parent=element('base-panel',{title:'Collection builder',style:{'--x':'12px','--y':'30px','--w':'220px','--h':'180px'}},draft);
    const related=element('base-panel',{title:'Supplied related records'},text('Relationships and recommendations are supplied by the host.'));
    const detail=element('base-panel',{title:'Record comparison'},text('Mapped record details use the same housing.'));
    const stage=element('div',{tabIndex:-1,style:{position:'relative',height:'560px',width:'100%',overflow:'hidden'}},[parent,related,detail]);
    const workspace=new PanelWorkspace(stage,{stackBelow:0});
    workspace.attachFlyout(related,parent,{edge:'bottom',depth:120,span:'full'});workspace.attachFlyout(detail,related,{edge:'bottom',depth:100,span:{unit:'ratio',value:.8},align:'center'});
    const edges=element('select',{'aria-label':'Owned flyout edge'},['left','right','top','bottom'].map(edge=>element('option',{value:edge,selected:edge==='bottom'},edge)));
    const direction=element('select',{'aria-label':'Owned flyout direction'},['outward','inward'].map(value=>element('option',{value},value)));
    const configure=()=>workspace.attachFlyout(related,parent,{edge:edges.value,direction:direction.value,depth:120,span:'full'});edges.onchange=direction.onchange=configure;
    return {node:stack([text('Generic housing: open the attached tabs. Drag/resize the owner; drafts remain mounted. Tight edges retain a reachable tab.'),edges,direction,stage]),dispose:()=>{edges.onchange=direction.onchange=null;workspace.dispose();}};
  }

  if(entry.id==='image-inspector') {
    let inspector=createImageInspector({images:[],view:'compare'});
    const host=element('div',{},inspector),selector=element('select',{'aria-label':'Image inspection example'},RECORD_EXAMPLES.map(example=>element('option',{value:example.id},example.title)));
    const load=button('Load fixture references',{onClick:()=>{inspector.dispose();inspector=createImageInspector(RECORD_EXAMPLES.find(example=>example.id===selector.value).inspection);host.replaceChildren(inspector);}});
    return {node:stack([text('Empty by default. Fixture URLs are fulfilled only by browser tests; use your own public HTTPS images in the installer.'),selector,load,host,link('Configure images / preview / export','embed/index.html')]),dispose:()=>inspector.dispose()};
  }

  if (['reference-comparison', 'collection-completion', 'list-matching', 'collection-builder', 'record-comparison', 'related-records'].includes(entry.id)) {
    const selector = element('select', {'aria-label':'Supplied record example'}, RECORD_EXAMPLES.map(example => element('option', {value:example.id}, example.title)));
    let view = createRecordDetails(RECORD_EXAMPLES[0].record);
    const host = element('div', {}, view);
    selector.onchange = () => { view.dispose(); view = createRecordDetails(RECORD_EXAMPLES.find(example => example.id === selector.value).record); host.replaceChildren(view); };
    return {node:stack([text('Fictional data: one recipe, independent domains.'), selector, host, link('Preview / export using addon', 'embed/index.html')]), dispose:() => { selector.onchange = null; view.dispose(); }};
  }
  if (['note-structure', 'note-view', 'note-board'].includes(entry.id)) {
    const notebook = new Notebook(), first = notebook.capture('text', { text: 'Select a thought and open its in-depth box.' }), second = notebook.capture('text', { text: 'Connect another note, or combine both into a sheet.' });
    notebook.box(first, { kind: 'text', start: 9, end: 16, revisionId: null }, { label: 'A thought' });
    if (entry.id === 'note-structure') {
      const output = element('pre', { style: { whiteSpace: 'pre-wrap', maxHeight: '250px', overflow: 'auto' } });
      const unsubscribe = notebook.subscribe(book => output.textContent = JSON.stringify(book.structure, null, 2));
      return { node: stack([button('Connect example notes', { onClick: () => { if (!notebook.snapshot.structure.links.length) notebook.connectNotes(first, second); } }), output]), dispose: unsubscribe };
    }
    const node = entry.id === 'note-view' ? createNoteView({ notebook, entryId: first }) : createNoteBoard({ notebook });
    return { node, dispose: () => node.dispose() };
  }
  if(entry.id==='user-functions'){
    const area=userFunctionArea();return {node:area,dispose:()=>area.dispose()};
  }
  if(entry.id==='panel-header-tabs'){
    const owner=element('div',{style:{position:'relative',width:'100%',height:'320px'}}),panel=element('base-panel',{id:'header-tabs-example',title:'Context viewer',style:{'--x':'4px','--y':'8px','--w':'480px','--h':'280px'}}),draft=element('input',{'aria-label':'Example context draft',value:'Keep this draft while switching'});
    const views=tabs([{id:'overview',label:'Overview',content:stack([text('A general context viewer can show the current item, note or selection.'),draft])},{id:'details',label:'Details',content:text('The host supplies context. Changing a tab never commits the draft.')}]);
    panel.append(views);owner.append(panel);const binding=panelHeaderTabs(panel,views),workspace=new PanelWorkspace(owner);
    return {node:owner,dispose:()=>{binding.dispose();workspace.dispose();panel.remove();}};
  }
  if(entry.id==='panel-groups'){
    const first=element('base-panel',{id:'example-editor',title:'Text editor',style:{'--x':'4px','--y':'20px','--w':'160px','--h':'150px'}},element('input',{value:'Preserved draft','aria-label':'Grouped draft'})),second=element('base-panel',{id:'example-display',title:'Display',style:{'--x':'170px','--y':'20px','--w':'160px','--h':'150px'}},'Any tool can join a group.');
    const owner=element('div',{style:{position:'relative',width:'100%',height:'420px',overflow:'hidden'}},[first,second]),workspace=new PanelWorkspace(owner,{stackBelow:0});workspace.setGroups([{id:'example-group',label:'Unrelated tools',members:[first.id,second.id],presentation:'tabs'}]);const controls=panelGroupControls(workspace,owner),picker=controls.querySelector('[aria-label="Panel group"]');picker.value='example-group';picker.dispatchEvent(new Event('change'));return {node:stack([controls,owner]),dispose:()=>{controls.dispose();workspace.dispose();first.remove();second.remove();}};
  }
  if(['collection-query','collection-search','item-collection'].includes(entry.id)){
    const fields=[{key:'title',label:'Item'},{key:'category',label:'Category'},{key:'price',label:'Price'}],rows=[{id:'a',title:'Silver ring',category:'Jewelry',price:25},{id:'b',title:'Blue vase',category:'Ceramics',price:40},{id:'c',title:'Gold earrings',category:'Jewelry',price:60}];
    const output=element('output',{},'Try Jewelry or Item:ring, then Enter.');
    const node=entry.id==='item-collection'?itemCollection({fields,rows,label:'Example items',footerCount:true,sortControl:true,initialSort:{key:'price',direction:'desc'},onActivate:id=>output.textContent='Opened '+id,renderCard:id=>element('strong',{},rows.find(r=>r.id===id).title),onInspect:id=>output.textContent='Inspecting '+rows.find(r=>r.id===id).title,onInspectEnd:()=>output.textContent='Inspection ended',renderPreview:id=>stack([element('strong',{},rows.find(r=>r.id===id).title),element('p',{},'Host-supplied preview content. Hover a row or focus its action to inspect it.')])}):collectionSearch({fields,rows,label:'Search example records',onChange:terms=>output.textContent=JSON.stringify(terms)});
    return {node:stack([node,output]),dispose:()=>node.dispose()};
  }
  if (entry.id === 'token-packs') { const node = createTokenPacks({ catalog: EXAMPLE_MONETIZATION_CATALOG, enabled: true }); return { node, dispose: node.dispose }; }
  if (entry.id === 'session-profile') { const node = createProfileEditor({ value: { name: 'Example profile' } }); return { node, dispose: node.dispose }; }
  if (entry.id === 'communication-methods') { const node = createCommunicationMethods(); return { node, dispose: node.dispose }; }
  if (entry.id === 'service-connectors') {
    const definition = connectorDefinition({ id: 'example', title: 'Definition fixture — no account connection', operations: [{
      id: 'list_items', title: 'List items', description: 'Read a bounded page from a host-authorized service', effect: 'read',
      inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 10 } }, required: ['limit'], additionalProperties: false },
      outputSchema: { type: 'object', properties: { items: { type: 'array' } }, required: ['items'], additionalProperties: false },
    }] });
    const output = element('pre', { style: { maxHeight: '200px', overflow: 'auto', whiteSpace: 'pre-wrap' } }, JSON.stringify(definition, null, 2));
    return { node: stack([text('Definition fixture only. No login, account data or network requests. A trusted host enables execution.'), button('Show AI tool metadata', { onClick: () => output.textContent = JSON.stringify(connectorTools(definition, ['list_items']), null, 2) }), output]), dispose() {} };
  }
  if(entry.id==='panel-responsive'){
    const output=element('output',{},'Resize or dock the panel; the same input and item controls remain mounted.');
    const draft=element('input',{'aria-label':'Adaptive panel draft',value:'Keep this unsaved draft','data-atom':'input'});
    const records=itemCollection({label:'Responsive example',rows:[{id:'sample',title:'Example object',price:25}],fields:[{key:'title',label:'Item'},{key:'price',label:'Price'}],renderPreview:()=>element('p',{},'Details are supplied on inspection.')});
    const panel=element('base-panel',{id:'adaptive-tool',title:'Adaptive tool',style:{'--x':'10px','--y':'20px','--w':'460px','--h':'330px'}},stack([draft,records]));
    const owner=element('div',{style:{position:'relative',width:'100%',height:'440px',overflow:'hidden'}},panel),workspace=new PanelWorkspace(owner,{stackBelow:0});
    panel.addEventListener('panel-layout',event=>{output.textContent=`${event.detail.placement}: ${event.detail.width} × ${event.detail.height} · ${event.detail.size}`;});
    let saved;const controls=stack([button('Save example layout',{onClick:()=>{saved=workspace.snapshot();output.textContent='Example geometry saved in memory.';}}),button('Restore example layout',{onClick:()=>{if(saved)workspace.applyLayout(saved);}})],{direction:'row'});
    const settings=workspaceSettings(workspace,owner);
    return {node:stack([settings,controls,owner,output]),dispose:()=>{settings.dispose();workspace.dispose();records.dispose();panel.remove();}};
  }
  if (entry.id === 'panel-bars') {
    const input = element('input', { value: 'This draft stays with the panel', 'aria-label': 'Movable panel draft', 'data-atom': 'input' });
    const panel = element('base-panel', { title: 'Reusable tool', placement: 'bar', style: { '--bar-preferred-width': '280px', '--w': '300px', '--h': '160px' } }, input);
    const endPanel = element('base-panel', { title: 'Example end position', placement: 'bar', 'bar-align': 'end', style: { '--bar-preferred-width': '90px', '--w': '260px', '--h': '120px' } }, text('Example'));
    const owner = element('div', { 'data-panel-bars': '', style: { position: 'relative', height: '260px', width: '100%' } }, [panel, endPanel]);
    const workspace = new PanelWorkspace(owner, { stackBelow: 0 });
    const node = stack([text('Drag the grip out of the bar and back. Use the location menu or ArrowDown on the bar grip to float.'), owner]);
    return { node, dispose: () => workspace.dispose() };
  }
  if (entry.id === 'information-row') { const output = element('output', {}, 'Double-click the value or choose Edit'); return { node: stack([informationRow({ label: 'Example information', value: 'Editable value', editable: true, onEdit: () => output.value = 'Edit requested; the source owner chooses how to apply it.' }), output]), dispose() {} }; }
  if (entry.id === 'input-information') { const input = element('input', { value: 'Inspect or edit this field', 'aria-label': 'Information example' }), root = stack([input]); const binding = attachInputInformation(input, { key: 'information-example', label: 'Example field', settings: new InputInfoSettings({ multimodal: false }) }); return { node: root, dispose: () => binding.dispose() }; }
  if (entry.id === 'input-settings') { const root = inputInformationSettings(new InputInfoSettings()); return { node: root, dispose: root.dispose }; }
  if (entry.id === 'ink-pad') { const pad = element('base-ink-pad'); const output = element('output', {}, '0 strokes'); pad.addEventListener('ink-change', event => output.value = `${event.detail.strokes.length} strokes retained in this draft`); return { node: stack([pad, button('Undo', { onClick: () => pad.undo() }), output]), dispose() {} }; }
  if (entry.id === 'device-picker') return { node: devicePicker({ kind: 'audioinput', devices: [{ kind: 'audioinput', deviceId: 'example', label: 'Example device (fixture)' }] }), dispose() {} };
  if (entry.id === 'capture-status') { const status = captureStatus(), states = ['idle', 'requesting', 'recording', 'preview', 'processing']; let i = 0; return { node: stack([status, button('Next example state', { onClick: () => status.update({ state: states[++i % states.length], detail: 'UI fixture; no hardware active' }) })]), dispose() {} }; }
  if (entry.id === 'task-progress') {
    const DEMO_TASKS = ['initialize workspace', 'compile shaders', 'build draw configuration', 'generate palette atoms', 'register canvas bindings', 'sync layer state'];
    let taskIdx = 0, progress = 0, elapsed = 0, disposed = false;
    const bar = taskProgress({ label: DEMO_TASKS[0], stepCurrent: 1, stepTotal: DEMO_TASKS.length, elapsed: 0, progress: 0, state: 'active' });
    const demoWrap = element('div', { style: { background: '#080c16', padding: '24px 16px', borderRadius: '10px' } }, [bar]);
    let timer = setInterval(() => {
      if (disposed) return;
      elapsed += 0.3;
      progress += 0.5 + Math.random() * 1.0;
      if (progress >= 100) {
        if (taskIdx >= DEMO_TASKS.length - 1) {
          bar.update({ progress: 100, state: 'done', elapsed });
          setTimeout(() => { if (!disposed) { taskIdx = 0; progress = 0; elapsed = 0; bar.update({ label: DEMO_TASKS[0], stepCurrent: 1, progress: 0, state: 'active', elapsed: 0 }); } }, 2500);
          progress = 0; taskIdx = 0;
          return;
        }
        taskIdx++; progress = 0;
      }
      bar.update({ label: DEMO_TASKS[taskIdx], stepCurrent: taskIdx + 1, progress, elapsed });
    }, 30);
    return { node: stack([text('Frost task progress — dark surface demo. The bar is the item; all data inside.'), demoWrap]), dispose() { if (disposed) return; disposed = true; clearInterval(timer); bar.dispose(); } };
  }
  if (entry.id === 'task-queue') {
    let disposed = false, queue = null;
    const notice = element('p', { role: 'status' }, 'Loading task queue…');
    const host = element('div', {}, notice);
    const demoWrap = element('div', { style: { background: '#080c16', padding: '20px 16px', borderRadius: '10px' } }, [host]);
    const node = stack([text('Task queue — fractal expanding bars. Click a process to see its steps. Completed tasks drop to the bin.'), demoWrap]);

    import('./components/task-queue.js').then(({ createTaskQueue, flyoutTabIndicator }) => {
      if (disposed) return;
      const tab = flyoutTabIndicator();
      queue = createTaskQueue({ flyoutTab: tab });
      let elapsed = 0, demoId = 0;

      const DEMO_PROCESSES = [
        { label: 'Build draw configuration', steps: ['Parse tool definitions', 'Generate palette atoms', 'Register canvas bindings', 'Wire event handlers', 'Verify atom catalog'] },
        { label: 'Compile shader pipeline', steps: ['Load vertex sources', 'Compile fragment shaders', 'Link programs', 'Validate uniforms'] },
        { label: 'Sync workspace state', steps: ['Snapshot panels', 'Serialize layout', 'Write to storage', 'Confirm integrity'] },
      ];

      let processIdx = 0;
      function startProcess() {
        if (disposed || processIdx >= DEMO_PROCESSES.length) {
          if (processIdx >= DEMO_PROCESSES.length) {
            setTimeout(() => { if (!disposed) { processIdx = 0; queue.clear(); startProcess(); } }, 2500);
          }
          return;
        }
        const proc = DEMO_PROCESSES[processIdx];
        const pid = 'p' + (++demoId);
        queue.add({ id: pid, label: proc.label, state: 'active', progress: 0, stepTotal: proc.steps.length, stepCurrent: 0 });
        let stepIdx = 0, stepProgress = 0;
        const stepTimer = setInterval(() => {
          if (disposed) { clearInterval(stepTimer); return; }
          if (stepIdx >= proc.steps.length) {
            clearInterval(stepTimer);
            queue.update(pid, { state: 'done', progress: 100 });
            processIdx++;
            setTimeout(() => startProcess(), 1200);
            return;
          }
          const sid = pid + '-s' + stepIdx;
          if (!document.querySelector(`[data-tq-id="${sid}"]`)) {
            queue.add({ id: sid, label: proc.steps[stepIdx], parent: pid, state: 'active', progress: 0 });
          }
          stepProgress += 2 + Math.random() * 4;
          elapsed += 0.1;
          if (stepProgress >= 100) {
            queue.update(sid, { state: 'done', progress: 100 });
            stepIdx++;
            stepProgress = 0;
          } else {
            queue.update(sid, { progress: stepProgress, elapsed });
          }
        }, 60);
      }

      host.replaceChildren(
        element('div', { style: { marginBottom: '10px' } }, [
          element('span', { style: { color: 'rgba(79,195,247,0.5)', fontSize: '10px', letterSpacing: '1.5px', textTransform: 'uppercase' } }, 'flyout tab indicator'),
          tab,
        ]),
        queue.node,
      );
      startProcess();
    }).catch(err => { if (!disposed) notice.textContent = 'Task queue unavailable: ' + err.message; });

    return { node, dispose() { if (disposed) return; disposed = true; queue?.dispose(); } };
  }
  if (entry.id === 'music-studio') {
    // Catalog discovery is not a request to import or instantiate the studio.
    // Keep the existing synchronous {node, dispose} demo contract for every host.
    const notice=element('p',{role:'status'},'Open the session-only studio example to try its controls.');
    let studio=null,disposed=false,pending=false;
    const open=button('Open Music studio example',{onClick:async()=>{
      if(disposed||pending||studio)return;
      pending=true;open.disabled=true;node.setAttribute('aria-busy','true');
      notice.textContent='Loading Music studio…';
      try{
        const {createStudio}=await import('./tools/music/studio.js');
        if(disposed)return;
        studio=createStudio();
        node.replaceChildren(...Object.values(studio.sections));
      }catch(error){
        if(!disposed)notice.textContent='Music studio unavailable: '+error.message+'. Reload to retry.';
      }finally{
        pending=false;
        if(!disposed)node.removeAttribute('aria-busy');
      }
    }});
    const node=stack([notice,open]);
    return {node,dispose(){if(disposed)return;disposed=true;studio?.dispose();}};
  }
  return { node: stack([text(entry.description), link(entry.id === 'note-widget' ? 'Open the note program →' : entry.demoPage ? 'Try information & input →' : 'Try in the input lab →', entry.demoPage || (entry.id === 'note-widget' ? 'notes.html' : 'peripherals.html'))]), dispose() {} };
}
