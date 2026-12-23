import {mountDrawTools} from './tools/draw/draw-tools.js';
import {createDrawWorkspace} from './tools/draw/draw-workspace.js';
import {createSpriteDraft} from './tools/assets/sprite-draft.js';
import {newSprite} from './core/sprites.js';
import {EXTENSIONS} from './extensions.js';
import {extensionDemo} from './extension-demos.js';
import { createPublicShare } from './components/public-share.js';
import { createConditionalCalculation, createConditionalSubscriptions } from './components/conditional-calculation.js';
import { CONDITIONAL_SUBSCRIPTION_EXAMPLES, createSyntheticSubscriptionHost } from './presets/conditional-subscription-examples.js';
import { CONDITIONAL_CALCULATION_EXAMPLES } from './presets/conditional-calculation-examples.js';
import { PUBLIC_SHARE_EXAMPLES } from './presets/public-share-examples.js';
import { createRelatedRecords } from './components/related-records.js';
import { RELATED_RECORD_EXAMPLES } from './presets/related-record-examples.js';
import { createRecordComparison } from './components/record-comparison.js';
import { RECORD_COMPARISON_EXAMPLES } from './presets/record-comparison-examples.js';
import { createCollectionBuilder, createCollectionActionPreview } from './components/collection-builder.js';
import { COLLECTION_ACTION_EXAMPLES, createSyntheticCollectionAction } from './presets/collection-action-examples.js';
import { createCollectionManager } from './components/collection-manager.js';
import { COLLECTION_BUILDER_EXAMPLES } from './presets/collection-builder-examples.js';
import { createListMatcher } from './components/list-matcher.js';
import { createImageInspector } from './components/image-inspector.js';
import { createRecordDetails } from './components/record-details.js';
import { RECORD_EXAMPLES } from './presets/record-examples.js';
import { CHECKLIST } from './checklist.js';
import { demoFor } from './library-demos.js';
import { element } from './atoms/ui.js';
import { tabs } from './atoms/layout.js';
import { combobox, input, field } from './atoms/inputs.js';
import { popover, modal } from './atoms/overlays.js';
import { ThemeProvider } from './platform/foundation.js';
import { dataDescriptor } from './core/descriptor.js';
import { renderChart } from './charts/render.js';
import { chartShell } from './charts/shell.js';
import { rasterize, canvasBlob, canvasPDF, encodeView, decodeView } from './platform/export.js';
import { CanvasWorkspace } from './components/canvas.js';
import { SAMPLE } from './library-data.js';
const fixture = document.querySelector('#test-fixture'), results = [], assert = (condition, message) => { if (!condition) throw new Error(message); }, frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
async function test(name, run) { try { await run(); results.push({ name, passed: true }); } catch (error) { results.push({ name, passed: false, error: error.message }); } finally { fixture.replaceChildren(); } const result = results.at(-1); document.querySelector('#test-results').append(element('li', { style: { color: result.passed ? 'var(--success)' : 'var(--danger)' } }, `${result.passed ? 'PASS' : 'FAIL'} ${name}${result.error ? `: ${result.error}` : ''}`)); }
await test('Three sprite canvases remain mounted with independent drafts and explicit source-bound Save',async()=>{
  const root=element('div',{style:{position:'relative',width:'1000px',height:'650px'}});fixture.append(root);
  const hosts=Array.from({length:6},(_,i)=>element('base-panel',{id:'draw-fixture-'+i,style:{'--w':'200px','--h':'226px'}}));root.append(...hosts);
  const documents=new Map(['a','b','c'].map(id=>['asset-'+id,newSprite('Sprite '+id,16,16)]));let writes=0;
  const repository={list:async()=>[],document:async reference=>({document:documents.get(reference.assetId),loaded:{revision:1}}),saveDocument:async(document,{reference})=>{writes++;documents.set(reference.assetId,document);return {reference:{assetId:reference.assetId,versionId:'saved-1'},storageRevision:2};}};
  const made=[];
  const tools=mountDrawTools({canvasPanel:hosts[0],toolsPanel:hosts[1],colorPanel:hosts[2],layersPanel:hosts[3],animationPanel:hosts[4],assetsPanel:hosts[5],repository,createCanvasPanel:({index})=>{const p=index?element('base-panel',{id:'draw-fixture-canvas-'+index,style:{'--x':(index*220)+'px','--w':'200px','--h':'226px'}}):hosts[0];if(index)root.append(p);made.push(p);return p;}});
  try{
    await tools.openReference({assetId:'asset-a',versionId:null});const first=made[0].querySelector('canvas');
    await tools.openReference({assetId:'asset-b',versionId:null});await tools.openReference({assetId:'asset-c',versionId:null});
    assert(tools.canvases.length===3&&made.every(p=>p.querySelector('canvas')?.isConnected),'Opening another sprite replaced a canvas');
    assert(made[0].querySelector('canvas')===first&&writes===0,'Opening sprites replaced content or wrote artwork');
    const chooser=hosts[1].querySelector('[aria-label="Open artwork drafts"]'),headerButton=(label,panel)=>panel.querySelector('[aria-label="'+label+'"]');
    const choose=id=>{chooser.value=id+'@original';chooser.dispatchEvent(new Event('change'));};
    choose('asset-a');[...hosts[1].querySelectorAll('button')].find(b=>b.textContent==='Apply tool').click();
    choose('asset-b');assert(headerButton('Undo',made[1]).disabled,'Sprite A edits leaked into B');
    choose('asset-a');assert(!headerButton('Undo',made[0]).disabled,'Switching canvas lost A draft');
    headerButton('Save',made[0]).click();await frame();await frame();
    assert(writes===1&&documents.get('asset-a').frames[0].pixels[0]===0xff3366ff&&documents.get('asset-b').frames[0].pixels.every(p=>p===0),'Save targeted another sprite');
    assert(tools.canvases.find(row=>row.panelId===made[0].id).reference.versionId==='saved-1','Saved canvas reference stayed on the old version');
    made[0].close();assert(first.isConnected&&made[1].querySelector('canvas').isConnected,'Close deleted a canvas or another draft');
  }finally{tools.dispose();root.remove();}
});
await test('Draw fills its surface, projects pointer coordinates and preserves document size on resize',async()=>{
  const session=createSpriteDraft({document:newSprite('Surface fixture',16,8)}),view=createDrawWorkspace({session});
  const stage=element('div',{style:{width:'600px',height:'360px'}}),tools=element('div',{},view.sections.tools);
  stage.append(view.sections.canvas);fixture.append(stage,tools);await frame();await frame();
  try{
    const canvas=stage.querySelector('canvas'),rect=canvas.getBoundingClientRect();
    assert(Math.abs(rect.width-600)<2&&Math.abs(rect.height-360)<2,'Canvas did not fill its body');
    assert(!stage.querySelector('button,input,select'),'Canvas controls still occupy the drawing body');
    assert(view.header.querySelector('[aria-label="Fit artwork"]')&&view.header.querySelector('[aria-label="Save"]')&&view.header.querySelector('[aria-label="Undo"]'),'Canvas header lacks Undo/Save/zoom');
    assert(!tools.querySelector('[aria-label="Save"],[aria-label="Undo"]')&&[...tools.querySelectorAll('button')].every(b=>b.dataset.tool),'Tools panel holds non-tool buttons');
    tools.querySelector('[data-tool=line]').click();
    const point={clientX:rect.left+2.5*37.5,clientY:rect.top+30+3.5*37.5,button:0,bubbles:true,pointerId:7};
    canvas.dispatchEvent(new PointerEvent('pointerdown',point));canvas.dispatchEvent(new PointerEvent('pointerup',point));
    const pixels=session.snapshot.document.frames[0].pixels;
    assert(pixels[3*16+2]===0xff3366ff,'Fitted pointer did not select the intended document pixel');
    const revision=session.snapshot.revision;
    canvas.dispatchEvent(new PointerEvent('pointerdown',{...point,clientY:rect.top+4}));
    assert(session.snapshot.revision===revision,'Letterbox margin edited the artwork');
    stage.style.width='400px';stage.style.height='200px';await frame();await frame();
    const resized=canvas.getBoundingClientRect();
    assert(Math.abs(resized.width-400)<2&&Math.abs(resized.height-200)<2,'Canvas did not follow panel resize');
    assert(session.snapshot.document.width===16&&session.snapshot.document.height===8&&session.snapshot.revision===revision,'Passive fitting changed document pixels or history');
  }finally{view.dispose();session.dispose();}
});
await test('Draw tool buttons run the ported pixel functions: brush size, shapes, select/copy/paste, fill, layers and frames',async()=>{
  const session=createSpriteDraft({document:newSprite('Tools fixture',16,16)}),view=createDrawWorkspace({session});
  const stage=element('div',{style:{width:'320px',height:'320px'}}),panels=element('div',{},[view.header,view.sections.tools,view.sections.color,view.sections.layers,view.sections.animation,view.sections.canvases,view.sections.selection,view.sections.preview]);
  stage.append(view.sections.canvas);fixture.append(stage,panels);await frame();await frame();
  const canvas=stage.querySelector('canvas'),rect=canvas.getBoundingClientRect(),cell=rect.width/16;
  const at=(x,y,extra={})=>({clientX:rect.left+(x+.5)*cell,clientY:rect.top+(y+.5)*cell,button:0,bubbles:true,pointerId:3,...extra});
  const drag=(a,b,extra)=>{canvas.dispatchEvent(new PointerEvent('pointerdown',at(...a,extra)));canvas.dispatchEvent(new PointerEvent('pointermove',at(...b,extra)));canvas.dispatchEvent(new PointerEvent('pointerup',at(...b,extra)));};
  const px=()=>session.snapshot.document.frames.find(f=>f.id===session.snapshot.document.frames[0].id).pixels;
  const btn=label=>[...panels.querySelectorAll('button')].find(b=>b.textContent===label||b.getAttribute('aria-label')===label);
  try{
    assert(['draw','erase','fill','select','rect','circle','line','tri','text','pattern','wand','pick'].every(t=>panels.querySelector('[data-tool='+t+']')),'A ported tool has no button');
    assert(['Move earlier','Move later','Configure','Use selection as part','Add part','Remove part','Set keyframe','Apply tool'].every(btn),'A Draw control is created but not mounted in any panel');
    const size=panels.querySelector('[aria-label="Brush size"]');size.value='3';size.dispatchEvent(new Event('input'));
    drag([5,5],[5,5]);assert(px()[4*16+4]===0xff3366ff&&px()[6*16+6]===0xff3366ff&&px()[3*16+3]===0,'Brush size did not stamp a 3×3 square');
    size.value='1';size.dispatchEvent(new Event('input'));
    panels.querySelector('[data-tool=rect]').click();drag([0,10],[3,13]);assert(px()[10*16]===0xff3366ff&&px()[13*16+3]===0xff3366ff&&px()[11*16+1]===0,'Rectangle drag did not draw an outline');
    panels.querySelector('[data-tool=select]').click();drag([4,4],[6,6]);
    const key=(k,extra={})=>canvas.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,...extra}));
    assert(panels.querySelector('[aria-label="Selected pixels"]').style.display==='block','Selection panel did not show the selected pixels');
    key('c',{ctrlKey:true});
    canvas.dispatchEvent(new PointerEvent('pointerdown',at(10,0)));assert(px()[0*16+10]===0xff3366ff&&px()[2*16+12]===0xff3366ff,'Paste did not place copied pixels');
    key('Delete');assert(px()[5*16+5]===0,'Delete did not clear the selection');
    key('Escape');panels.querySelector('[data-tool=fill]').click();canvas.dispatchEvent(new PointerEvent('pointerdown',at(1,11)));
    assert(px()[11*16+1]===0xff3366ff&&px()[15*16+15]===0,'Fill escaped the rectangle outline');
    btn('Add layer').click();assert(session.snapshot.document.layers?.length===2,'Add layer did not create a layer');
    panels.querySelector('[data-tool=draw]').click();drag([15,15],[15,15]);
    const doc=session.snapshot.document;assert(doc.frames[0].layers[1][255]===0xff3366ff&&doc.frames[0].layers[0][255]===0,'Drawing did not target the active layer');
    const activeRow=panels.querySelector('.draw-layer-row.active');activeRow.click();assert(activeRow.isConnected,'Clicking the active layer replaced its row, which breaks double-click rename');
    panels.querySelector('[aria-label^="Show Layer 2"]').click();assert(session.snapshot.document.frames[0].pixels[255]===0,'Hiding a layer did not hide its pixels');
    btn('Add frame').click();assert(session.snapshot.document.frames.length===2&&panels.querySelectorAll('[aria-label="Frames"] button').length===2,'Frame strip did not show the new frame');
    btn('Undo').click();assert(session.snapshot.document.frames.length===1,'Undo did not remove the added frame');
  }finally{view.dispose();session.dispose();}
});
await test('Existing stepper and divider keep native behavior with atom skins',async()=>{
  const entry=CHECKLIST.find(item=>item.id==='ui-inputs-6'),demo=demoFor(entry);
  try{
    fixture.append(demo.node);
    const control=fixture.querySelector('[data-ui=stepper] input');
    assert(control.dataset.atom==='input','Stepper input missed native skin');
    assert([...fixture.querySelectorAll('[data-ui=stepper] button')].every(node=>node.dataset.atom==='button'),'Stepper buttons missed native skin');
    let inputs=0;control.addEventListener('input',()=>inputs++);
    fixture.querySelector('[aria-label="Increase Quantity"]').click();
    assert(control.value==='4'&&inputs===1,'Native stepper events or value changed');
    fixture.querySelector('[aria-label="Increase Bounded quantity"]').click();
    assert(fixture.querySelector('[aria-label="Bounded quantity"]').value==='0','Stepper crossed its native bound');
    const structure=demoFor(CHECKLIST.find(item=>item.id==='ui-structure-5'));
    try{fixture.append(structure.node);assert(fixture.querySelector('hr').dataset.atom==='divider','Divider missed native skin');}finally{structure.dispose();}
  }finally{demo.dispose();}
});
await test('Session subscriptions compose native consent controls across three unrelated domains',async()=>{
 const {createConditionalSubscriptionDemo}=await import('./extension-demos.js');
 for(const example of CONDITIONAL_SUBSCRIPTION_EXAMPLES){const demo=createConditionalSubscriptionDemo(example);fixture.append(demo.node);try{
  const subscribe=[...demo.node.querySelectorAll('button')].find(node=>node.textContent==='Subscribe');assert(subscribe.disabled&&demo.view.snapshot().subscriptions.length===0,'Mount implicitly subscribed');subscribe.click();await frame();assert(demo.host.calls.length===0,'No consent dispatched');
  demo.node.querySelector('input[type=checkbox]').click();subscribe.click();await frame();if(example.id!=='environment')demo.host.publish(example.id==='equipment'?{available:'2',required:'1'}:{reviewed:false});await frame();
  assert(demo.host.calls.length===1,'Shared source/evaluator did not notify');assert(demo.view.snapshot().subscriptions[0].delivery.status===example.response,'Host outcome coerced');const record=demo.view.querySelector('[data-subscription-id]'),identity=record;
  demo.host.publish(demo.host.source.snapshot.values,{revision:demo.host.source.snapshot.revision});await frame();assert(demo.host.calls.length===1,'Identical revision repeated delivery');assert(demo.view.querySelector('[data-subscription-id]')===identity,'State update remounted controls');
  [...record.querySelectorAll('button')].find(node=>node.textContent==='Disable').click();await frame();assert(demo.view.snapshot().subscriptions[0].state==='disabled','Disable failed');
  [...record.querySelectorAll('button')].find(node=>node.textContent==='Unsubscribe').click();await frame();assert(demo.view.snapshot().subscriptions.length===0,'Unsubscribe retained source attachment');
 }finally{demo.dispose();}}
});
await test('Subscription cancellation retains dispatch uncertainty and late callbacks cannot replace native content',async()=>{
 const example=CONDITIONAL_SUBSCRIPTION_EXAMPLES[1],host=createSyntheticSubscriptionHost(example);let release;
 host.adapters.deliver=(request,{onDispatched})=>{onDispatched({requestId:request.requestId,receipt:'synthetic-handoff'});return new Promise(resolve=>release=resolve);};const view=createConditionalSubscriptions({owner:host.owner},host.adapters);fixture.append(view);
 try{await view.subscribe(example.config);await frame();view.disable(example.id);const cancelled=view.snapshot().subscriptions[0];assert(cancelled.delivery.status==='unknown'&&cancelled.delivery.dispatch==='confirmed','Cancel claimed reversal');view.unsubscribe(example.id);await view.subscribe({...example.config,trigger:{...example.config.trigger,initial:'baseline'}});const node=view.querySelector('[data-subscription-id]');release({});await frame();assert(view.querySelector('[data-subscription-id]')===node&&view.snapshot().subscriptions[0].delivery===null,'Late result modified replacement');view.dispose();assert(!view.childNodes.length,'Disposed view retained content');}finally{view.dispose();}
});
await test('Subscription views retain independent receipts and owned toast cleanup',async()=>{
 const example=CONDITIONAL_SUBSCRIPTION_EXAMPLES[0],left=createSyntheticSubscriptionHost(example),right=createSyntheticSubscriptionHost(example),a=createConditionalSubscriptions({owner:left.owner},left.adapters),b=createConditionalSubscriptions({owner:right.owner},right.adapters);fixture.append(a,b);
 try{await a.subscribe(example.config);await b.subscribe(example.config);left.publish({available:'2',required:'1'});await frame();assert(a.snapshot().requestCount===1&&b.snapshot().requestCount===0,'Instances leaked source/request state');assert(a.querySelector('[data-ui=toast]'),'Owned feedback missing');a.dispose();assert(!a.childNodes.length&&b.snapshot().subscriptions.length===1,'Feedback disposal altered another instance');}finally{a.dispose();b.dispose();}
});
await test('Existing collection-builder extension demo independently selects synthetic actions and disposes their views',async()=>{
 const {extensionDemo}=await import('./extension-demos.js'),demo=extensionDemo({id:'collection-builder'});fixture.append(demo.node);
 try{const managers=demo.node.querySelectorAll('[data-collection-manager]'),views=demo.node.querySelectorAll('[data-collection-action]');assert(managers.length===2&&views.length===3,'Original sessions or synthetic domains missing');const select=managers[1].querySelector('select');select.value='workshops';select.dispatchEvent(new Event('change',{bubbles:true}));assert(views[0].hidden&&views[0].inert&&!views[2].hidden,'Selection forced or rerouted action views');const preview=await views[2].review();assert(preview.rows[0].id==='workshops-1','Wrong configured domain');}finally{demo.dispose();}assert(!demo.node.querySelector('[data-collection-action]')?.childNodes.length,'Disposed action content retained');
});
await test('Action preview reuses real session builders across three domains without changing boolean Apply or draft History',async()=>{
 for(const example of COLLECTION_ACTION_EXAMPLES){
  const manager=createCollectionManager(example.config,{collections:[{id:'a',name:'A',config:example.config},{id:'b',name:'B',config:example.config}]}),read=()=>{const row=manager.snapshot().collections.find(row=>row.id==='a'),s=row.state;return {scopeId:'synthetic',collectionId:row.id,revision:s.revision,sourceRevision:s.sourceRevision,entries:s.draft.entries,inputValid:s.inputValid,canApply:s.draft.canApply&&!s.stale};};
  const host=createSyntheticCollectionAction(example,read),view=createCollectionActionPreview(host.action,host.adapters);fixture.append(manager,view);
  const control=manager.querySelector('input[type=number]'),before=JSON.stringify(manager.snapshot().collections[0].state);
  try{
   const p=await view.review();manager.select('b');await view.confirm(p.previewId);
   assert(view.snapshot().collectionId==='a','Collection switch rerouted action');assert(JSON.stringify(manager.snapshot().collections[0].state)===before,'Execution changed builder draft/applied state');
   assert(manager.querySelector('input[type=number]')===control,'Action remounted controls');
   if(example.id!=='documents'){const successes=view.snapshot().result.cumulativeRows.filter(row=>row.status==='succeeded').map(row=>row.id);const retryIds=view.snapshot().result.cumulativeRows.filter(row=>row.retryable).map(row=>row.id);if(retryIds.length)await view.confirm((await view.retry(retryIds)).previewId);if(example.id==='workshops'){assert(view.snapshot().result.cumulativeRows[1].status==='unknown','Unrelated retry lost uncertainty');await view.reconcile();assert(view.snapshot().result.cumulativeRows[1].status==='succeeded','Earlier unknown attempt became unreachable');}assert(successes.every(id=>host.calls.get(id)===1),'Retry repeated a success');}
   manager.select('a');const builder=manager.querySelector('[data-collection-builder]'),apply=[...builder.querySelectorAll('button')].find(n=>n.textContent==='Apply collection');apply.click();await frame();assert(!manager.snapshot().collections[0].state.pending,'Boolean Apply remained pending');
  }finally{view.dispose();manager.dispose();}
 }
});
await test('Action reviews invalidate on live draft edits and preserve unavailable references and mounted controls',async()=>{
 const example=COLLECTION_ACTION_EXAMPLES[0],builder=createCollectionBuilder(example.config),read=()=>{const s=builder.snapshot();return {scopeId:'synthetic',collectionId:null,revision:s.revision,sourceRevision:s.sourceRevision,entries:s.draft.entries,inputValid:s.inputValid,canApply:s.draft.canApply&&!s.stale};},host=createSyntheticCollectionAction(example,read),view=createCollectionActionPreview(host.action,host.adapters);
 const controller=new AbortController();builder.addEventListener('collection-state',()=>view.refresh(),{signal:controller.signal});fixture.append(builder,view);
 try{
  const p=await view.review(),control=builder.querySelector('input[type=number]');control.value='2';control.dispatchEvent(new Event('input'));assert(view.snapshot().phase==='stale','Edited preview stayed current');let rejected=false;try{await view.confirm(p.previewId);}catch{rejected=true;}assert(rejected&&host.calls.size===0,'Stale review dispatched');
  builder.refreshSource({items:example.config.items.slice(1),sourceRevision:'source-2'});assert(builder.snapshot().draft.unavailableIds[0]==='equipment-1','Source reference disappeared');assert(builder.querySelector('input[type=number]')===control,'Source update remounted quantity');
  rejected=false;try{await view.review();}catch{rejected=true;}assert(rejected,'Unavailable source allowed review');
 }finally{controller.abort();view.dispose();builder.dispose();}
});
await test('Action cancellation/disposal fence real DOM and never call cancellation rollback',async()=>{
 const example=COLLECTION_ACTION_EXAMPLES[0],builder=createCollectionBuilder(example.config),read=()=>{const s=builder.snapshot();return {scopeId:'synthetic',collectionId:null,revision:s.revision,sourceRevision:s.sourceRevision,entries:s.draft.entries,inputValid:s.inputValid,canApply:s.draft.canApply};},host=createSyntheticCollectionAction(example,read);
 let release,dispatches=0;host.adapters.onApply=()=>{dispatches++;return new Promise(resolve=>release=resolve);};const view=createCollectionActionPreview(host.action,host.adapters);fixture.append(builder,view);
 try{
  const pending=view.confirm((await view.review()).previewId);await frame();assert(view.querySelector('button').disabled,'Pending controls remained enabled');view.cancel();let rejected=false;try{await pending;}catch{rejected=true;}assert(rejected&&dispatches===1,'Cancel repeated/reversed dispatch');assert(view.snapshot().result.cumulativeRows.every(row=>row.status==='unknown'&&!row.retryable),'Cancelled dispatch became retryable');
  view.dispose();release({});await frame();assert(!view.childNodes.length,'Late result restored disposed content');
 }finally{view.dispose();builder.dispose();}
});
for (const entry of CHECKLIST) await test(`${entry.layerNumber} / ${entry.name}`, async () => { const demo = demoFor(entry); try { fixture.append(demo.node); await frame(); assert(demo.node.isConnected, 'Example did not mount'); for (const node of demo.node.querySelectorAll('svg *')) for (const attribute of ['x', 'y', 'cx', 'cy', 'r', 'width', 'height', 'd', 'points']) { const value = node.getAttribute(attribute); assert(!value || !/NaN|Infinity|undefined/.test(value), `Invalid SVG ${attribute}: ${value}`); } } finally { demo.dispose(); } });
await test('Conditional calculation composes three domains with explicit Calculate and honest state changes',()=>{
 for(const [index,example]of CONDITIONAL_CALCULATION_EXAMPLES.entries()){
  const view=createConditionalCalculation(example.config,{values:example.values});fixture.append(view);
  try{
   const button=[...view.querySelectorAll('button')].find(node=>node.textContent==='Calculate');assert(view.snapshot().result===null,'Manual view calculated implicitly');button.click();
   assert(view.snapshot().result.outputs[0].value===['60.00','280.000','86.0'][index],'Wrong shared evaluator result');
   const control=view.querySelector('input[type=number]'),identity=control;control.value='';control.dispatchEvent(new Event('input'));assert(view.snapshot().result===null,'Edited result remained current');button.click();assert(view.snapshot().result.status==='unknown','Missing input became zero');
   control.value='1e3';control.dispatchEvent(new Event('input'));button.click();assert(view.snapshot().result.status==='invalid','Exponent notation silently coerced');
   assert(view.querySelector('input[type=number]')===identity,'Calculation remounted source control');
  }finally{view.dispose();view.remove();}
 }
});
await test('Conditional automatic mode is composition-owned, instance-local and disposed without late changes',()=>{
 const example=CONDITIONAL_CALCULATION_EXAMPLES[0],a=createConditionalCalculation(example.config,{values:example.values}),b=createConditionalCalculation(example.config,{values:example.values,automatic:true});fixture.append(a,b);
 try{
  for(const patch of [{amount:0},{amount:'not-a-number'},{eligible:'false'},{mode:'unconfigured'},{unknown:'1'}]){let rejected=false;try{createConditionalCalculation(example.config,{values:{...example.values,...patch}});}catch{rejected=true;}assert(rejected,'Initial values silently changed type or identity');}
  const scalar={unit:null,currency:null},own=createConditionalCalculation({version:1,id:'own',label:'Own keys',rounding:{places:2,mode:'halfEven',stage:'output'},inputs:[{id:'constructor',label:'Constructor',type:'decimal',dimension:scalar,min:'0',max:'10',maxPlaces:2}],definitions:[],eligibility:[],outputs:[{id:'result',label:'Result',type:'decimal',dimension:scalar,expression:{ref:'constructor'}}]});
  fixture.append(own);try{own.querySelector('button[type=submit]').click();assert(own.snapshot().result.status==='unknown','Missing named input read an inherited property');}finally{own.dispose();own.remove();}
  assert(a.snapshot().result===null&&b.snapshot().result.status==='valid','Interaction modes were coupled');
  const auto=a.querySelector('[aria-label="Automatic recalculation"]');auto.checked=true;auto.dispatchEvent(new Event('change'));assert(a.snapshot().result.outputs[0].value==='60.00','Enabling automatic did not calculate');
  const amount=a.querySelector('input[type=number]');amount.value='20';amount.dispatchEvent(new Event('input'));assert(a.snapshot().result.outputs[0].value==='14.00'&&b.snapshot().result.outputs[0].value==='60.00','Automatic results leaked across instances');
  a.querySelector('select[aria-label="Source eligibility"]').value='false';a.querySelector('select[aria-label="Source eligibility"]').dispatchEvent(new Event('change'));assert(a.snapshot().result.status==='ineligible','Eligibility was hidden');
  const form=a.querySelector('form');a.dispose();a.dispose();form.dispatchEvent(new Event('submit',{cancelable:true}));assert(!a.childNodes.length,'Disposed form recreated content');let rejected=false;try{a.snapshot();}catch{rejected=true;}assert(rejected,'Disposed snapshot remained readable');
 }finally{a.dispose();b.dispose();}
});
await test('Conditional calculation controls/results retain mounted identity through user-owned housing',async()=>{
 const example=CONDITIONAL_CALCULATION_EXAMPLES[1],view=createConditionalCalculation(example.config,{values:example.values,automatic:true}),panel=element('base-panel',{title:'User calculation'},view);fixture.append(panel);await frame();
 try{
  const control=view.querySelector('input[type=number]');control.value='100';control.dispatchEvent(new Event('input'));panel.minimize();panel.restore();panel.dock('right');panel.close();panel.toggle();panel.dock('floating');await frame();
  assert(view.querySelector('input[type=number]')===control&&view.snapshot().result.outputs[0].value==='112.000','Housing rebuilt controls or lost calculation');
 }finally{view.dispose();}
});
await test('Field preserves native label, description, validity and form value', () => { const control = input({ name: 'project', required: true }), form = element('form', {}, field('Project', control, { hint: 'Required name' })); fixture.append(form); assert(control.labels[0].textContent === 'Project', 'Missing native label'); assert(document.getElementById(control.getAttribute('aria-describedby')), 'Missing description'); assert(!control.checkValidity(), 'Required constraint lost'); control.value = 'Original'; assert(new FormData(form).get('project') === 'Original', 'Form value lost'); });
await test('Combobox filters, arrows select and Enter commits without moving focus', () => { const root = combobox(['North', 'South', 'West']); fixture.append(root); const control = root.querySelector('input'); control.focus(); control.value = 'We'; control.dispatchEvent(new Event('input')); control.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); assert(control.getAttribute('aria-activedescendant'), 'No active option'); control.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); assert(control.value === 'West', 'Wrong committed value'); assert(document.activeElement === control, 'Focus moved out'); assert(control.getAttribute('aria-expanded') === 'false', 'List stayed open'); });
await test('Tabs support roving focus and preserve mounted input identity', () => { const note = input(), root = tabs([{ id: 'a', label: 'First', content: note }, { id: 'b', label: 'Second', content: 'Two' }]); fixture.append(root); const buttons = root.querySelectorAll('[role=tab]'); buttons[0].focus(); buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); assert(buttons[1].getAttribute('aria-selected') === 'true', 'Arrow did not select'); root.select('a'); assert(root.querySelector('input') === note, 'Input remounted'); });
await test('Nested theme and custom accent update inherited tokens', () => { const host = element('div'), child = element('span'); host.append(child); fixture.append(host); const provider = new ThemeProvider(host, { theme: 'light' }); try { assert(getComputedStyle(child).getPropertyValue('--surface').trim() === '#fff', 'Scoped light theme missing'); provider.update({ theme: 'midnight', accent: '#ff8800' }); assert(getComputedStyle(child).getPropertyValue('--accent').trim() === '#ff8800', 'Scoped accent missing'); assert(host.dataset.theme === 'midnight', 'Theme not updated'); assert(host.dataset.reducedMotion === String(matchMedia('(prefers-reduced-motion: reduce)').matches), 'System motion preference missing'); } finally { provider.dispose(); } });
await test('Popover opens in top layer, clamps horizontally and disposes DOM', async () => { const trigger = element('button', {}, 'Open'), overlay = popover(trigger, 'Portable content'); fixture.append(trigger); try { overlay.show(); await frame(); assert(overlay.node.matches(':popover-open'), 'Popover not open'); const rect = overlay.node.getBoundingClientRect(); assert(rect.left >= 0 && rect.right <= innerWidth + 1, 'Popover outside viewport'); overlay.hide(); assert(!overlay.node.matches(':popover-open'), 'Popover failed to hide'); } finally { overlay.dispose(); } assert(!document.getElementById(overlay.node.id), 'Popover leaked'); });
await test('Modal uses native modality and restores trigger focus', async () => { const trigger = element('button', {}, 'Open'), control = input(), dialog = modal({ title: 'Test dialog', content: control }); fixture.append(trigger); trigger.focus(); try { dialog.show(); await frame(); assert(dialog.node.open && dialog.node.matches(':modal'), 'Not a native modal'); assert(dialog.node.contains(document.activeElement), 'Focus outside modal'); dialog.close(); await frame(); assert(document.activeElement === trigger, 'Focus not restored'); } finally { dialog.dispose(); } });
await test('All chart variants yield finite original SVG marks, including GeoJSON and OHLC', () => {
  const variants = ['line', 'area', 'bar', 'grouped-bar', 'stacked-bar', 'donut', 'pie', 'scatter', 'bubble', 'heatmap', 'funnel', 'radar', 'treemap'];
  for (const type of variants) { const chart = renderChart(SAMPLE, { type }); fixture.append(chart); assert(chart instanceof SVGSVGElement, `Missing ${type} SVG`); assert(chart.querySelector('[data-mark]'), `Missing ${type} marks`); assert(!chart.outerHTML.includes('NaN'), `Invalid ${type} geometry`); chart.dispose(); chart.remove(); }
  for (const [type, descriptor] of [['geo', { rows: [{ name: 'A', latitude: 0, longitude: 0, value: 5 }], geo: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'Sample polygon' }, geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 0]]] } }] } }], ['candlestick', { rows: [{ day: 'Mon', open: 4, high: 8, low: 2, close: 6 }], x: 'day', y: ['open'] }], ['sankey', { rows: [], links: [{ source: 'A', target: 'B', value: 8 }] }]]) { const chart = renderChart(descriptor, { type }); fixture.append(chart); assert(chart instanceof SVGSVGElement && !chart.outerHTML.includes('NaN'), `Invalid ${type}`); chart.dispose(); }
});
await test('Graph/table switching retains sorting, legend and brush state', () => { const shell = chartShell(SAMPLE); fixture.append(shell); try { const button = label => [...shell.querySelectorAll('button')].find(node => node.textContent === label); button('Completed').click(); button('Show table').click(); [...shell.querySelectorAll('th button')].find(node => node.textContent.includes('Completed')).click(); const snapshot = shell.snapshot(); button('Show graph').click(); button('Show table').click(); assert(shell.snapshot().table.sort === snapshot.table.sort, 'Table sort lost'); assert(shell.snapshot().hiddenSeries.includes('completed'), 'Legend state lost'); const controls = shell.querySelectorAll('details input[type=range]'); controls[0].value = 1; controls[0].dispatchEvent(new Event('input')); assert(shell.snapshot().brush[0] === 1, 'Brush state not stored'); } finally { shell.dispose(); } });
await test('PNG and PDF encode actual themed chart pixels; share payload round trips', async () => { const chart = renderChart(SAMPLE); fixture.append(chart); try { const canvas = await rasterize(chart), png = await canvasBlob(canvas), pdf = await canvasPDF(canvas); assert(png.type === 'image/png' && png.size > 100, 'PNG failed'); assert((await pdf.text()).startsWith('%PDF-1.4') && pdf.size > 100, 'PDF failed'); const payload = { descriptor: dataDescriptor(SAMPLE), state: { type: 'line', view: 'graph' }, label: 'Unicode ✓' }; const decoded = decodeView(encodeView(payload)); assert(decoded.label === payload.label && decoded.descriptor.rows.length === 5, 'Share payload corrupted'); } finally { chart.dispose(); } });
await test('Panel resize/minimize/restore/dock retain the same input and enforce pinning', async () => { const owner = element('div', { 'data-reduced-motion': 'true', style: { position: 'relative', width: '800px', height: '500px' } }), note = input({ value: 'Keep me' }), panel = element('base-panel', { resizable: true, title: 'Test panel', style: { '--x': '30px', '--y': '30px', '--w': '300px', '--h': '240px' } }, note); owner.append(panel); fixture.append(owner); await frame(); panel.resize(380, 280); await frame(); assert(panel.offsetWidth === 380, 'Resize failed'); panel.setAttribute('pinned', ''); panel.resize(420, 300); assert(panel.offsetWidth === 380, 'Pinned panel resized'); panel.removeAttribute('pinned'); panel.minimize(); panel.restore(); panel.dock('left'); panel.close(); panel.toggle(); panel.dock('floating'); assert(panel.querySelector('input') === note && note.value === 'Keep me', 'Input continuity lost'); });
await test('Canvas icon minimization stays in its viewport and saved layouts retain full geometry',async()=>{
 const viewport=element('div'),world=element('div'),panel=element('base-panel',{id:'canvas-minimize',title:'Canvas tool',style:{'--x':'30px','--y':'40px','--w':'300px','--h':'240px'}},input({value:'Canvas draft'}));world.append(panel);viewport.append(world);fixture.append(viewport);const canvas=new CanvasWorkspace(viewport,world);
 try{viewport.scrollIntoView({block:'center'});await frame();panel.minimize();await frame();await frame();const icon=panel.getBoundingClientRect(),bounds=viewport.getBoundingClientRect();assert(icon.width===44&&icon.bottom<=bounds.bottom,'Canvas icon escaped viewport');
 const saved=canvas.snapshot();assert(saved.panels[0].x===30&&saved.panels[0].y===40,'Shelf replaced saved full geometry');panel.restore();panel.move(100,100);canvas.apply(saved);await frame();panel.restore();await frame();assert(panel.style.getPropertyValue('--x')==='30px'&&panel.style.getPropertyValue('--y')==='40px','Saved minimized layout cannot restore geometry');assert(panel.querySelector('input').value==='Canvas draft','Canvas draft lost');
 }finally{canvas.dispose();viewport.remove();}
});
await test('Canvas selection, zoom, layout history and local repository remain owner-scoped', async () => { const viewport = element('div'), world = element('div'), panel = element('base-panel', { id: 'canvas-check', title: 'Owner', style: { '--x': '30px', '--y': '30px' } }, 'Content'); world.append(panel); viewport.append(world); fixture.append(viewport); const saved = new Map(), repository = { names: () => [...saved.keys()], save: (name, snapshot) => saved.set(name, structuredClone(snapshot)), load: name => structuredClone(saved.get(name)) }; const canvas = new CanvasWorkspace(viewport, world, { repository }); try { await frame(); canvas.selected.add(panel); canvas.updateSelection(); assert(panel.hasAttribute('selected'), 'Selection missing'); canvas.zoom(.5); assert(world.dataset.canvasScale === '.5' || world.dataset.canvasScale === '0.5', 'Zoom missing'); const snapshot = canvas.snapshot(); canvas.apply({ ...snapshot, view: { x: 22, y: 33, scale: .8 } }); assert(world.style.transform.includes('22px'), 'View restore failed'); assert(viewport.querySelector('svg'), 'Minimap missing'); const toolbar = canvas.toolbar(); fixture.prepend(toolbar); toolbar.querySelector('input[aria-label="Layout name"]').value = 'Sample'; [...toolbar.querySelectorAll('button')].find(node => node.textContent === 'Save').click(); assert(saved.has('Sample'), 'Layout save failed'); } finally { canvas.dispose(); } assert(!viewport.querySelector('svg'), 'Canvas overlays leaked'); });
await test('Public sharing composes explicit public records with independent controls and no automatic device I/O',async()=>{
 let shares=0,copies=0;
 const device={share:async()=>{shares++;},clipboard:{writeText:async()=>{copies++;}}};
 for(const {id,label,...source}of PUBLIC_SHARE_EXAMPLES){
  const view=createPublicShare(source,{device});fixture.append(view);
  try{
   assert(!shares&&!copies,'Mount called a device API');assert(view.querySelector('[data-share-url]').readOnly,'Manual URL is editable');
   const snapshot=view.snapshot();snapshot.destinations.length=0;assert(view.snapshot().destinations.length===source.destinations.length,'Snapshot mutated configuration');
   view.open=true;await frame();view.querySelector('[data-share-copy]').click();await Promise.resolve();await Promise.resolve();
   assert(view.textContent.includes('Public link copied')&&copies===1,'Copy success hidden');
   view.querySelector('[data-share-native]').click();await Promise.resolve();await Promise.resolve();assert(shares===1&&view.textContent.includes('handed to your device'),'Native success hidden');
   view.querySelector('[data-share-url]').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert(!view.open&&document.activeElement===view.querySelector('summary'),'Escape/focus lost');
  }finally{view.dispose();shares=0;copies=0;}
 }
});
await test('Public sharing preserves cancel/failure and fences late device replies after disposal',async()=>{
 let resolve;const source={url:'https://example.org/public',destinations:['facebook','pinterest']};
 const view=createPublicShare(source,{device:{share:()=>new Promise(yes=>resolve=yes)}});fixture.append(view);
 view.open=true;await frame();assert(!view.querySelector('[data-share-destination]:not([hidden])'),'Unconfigured providers enabled');
 view.querySelector('[data-share-copy]').click();await Promise.resolve();await Promise.resolve();assert(view.querySelector('[data-share-status]').textContent.includes('Select and copy'),'Manual fallback missing');
 view.querySelector('[data-share-native]').click();view.dispose();resolve();await Promise.resolve();await Promise.resolve();assert(!view.childNodes.length,'Late native result restored disposed controls');
 const cancel=createPublicShare({url:source.url},{device:{share:async()=>{throw new DOMException('Cancel','AbortError');}}});fixture.append(cancel);
 try{cancel.open=true;await frame();cancel.querySelector('[data-share-native]').click();await Promise.resolve();await Promise.resolve();assert(cancel.textContent.includes('Sharing cancelled'),'Cancel misreported');}finally{cancel.dispose();}
});
await test('Related records preserve supplied order, exact identity, diagnostics and copied event selection', () => {
 for(const source of Object.values(RELATED_RECORD_EXAMPLES)){
  const view=createRelatedRecords(source),other=createRelatedRecords({...source,sourceId:null});fixture.append(view,other);
  try{
   assert(view.snapshot().result.state==='partial'&&view.snapshot().result.rows.length===2,'Projection lost diagnostics/targets');
   let event;view.addEventListener('related-record-open',e=>event=e.detail);
   view.querySelector('[data-item-id] .collection-title').click();
   assert(event.targetId===source.records[1].id&&view.snapshot().selectedTargetId===event.targetId,'Open did not select exact target');
   event.target.label='Changed';const snapshot=view.snapshot();snapshot.result.rows[0].label='Changed';
   assert(view.snapshot().result.rows[0].label===source.records[1].label,'Public copies leaked mutation');
   assert(other.snapshot().sourceId===null,'Instances leaked selection');
   view.selectSource(source.records[2].id);assert(view.snapshot().result.state==='empty'&&view.snapshot().selectedTargetId===null,'Source change retained stale target');
   assert(view.querySelector('[data-related-summary]').textContent.includes('No related records'),'Empty state missing');
  }finally{view.dispose();other.dispose();}
 }
});
await test('Related host activation rejects honestly, retries and fences aborted late work',async()=>{
 let resolve,reject,context,guard;
 const view=createRelatedRecords(RELATED_RECORD_EXAMPLES.card,{onOpen:(value,options)=>{context=value;guard=options;return new Promise((yes,no)=>{resolve=yes;reject=no;});}});fixture.append(view);
 const open=()=>view.querySelector('[data-item-id] .collection-title').click();
 try{
  open();assert(view.snapshot().pending&&context.targetId==='card-2','Adapter not pending');
  reject(new Error('Host refused'));await Promise.resolve();await Promise.resolve();
  assert(!view.snapshot().pending&&view.textContent.includes('Host refused')&&view.snapshot().selectedTargetId===null,'Host failure hidden');
  open();const old=guard;view.selectSource('card-2');assert(old.signal.aborted&&!old.isCurrent(),'Source change did not revoke adapter');
  resolve();await Promise.resolve();assert(view.snapshot().sourceId==='card-2'&&view.snapshot().selectedTargetId===null,'Late activation changed new source');
  open();resolve();await Promise.resolve();await Promise.resolve();assert(view.snapshot().selectedTargetId==='card-1','Retry failed');
  open();const last=guard;view.dispose();assert(last.signal.aborted&&!last.isCurrent()&&!view.childNodes.length,'Disposal leaked pending work');
  resolve();await Promise.resolve();assert(!view.childNodes.length,'Late work restored disposed DOM');
 }finally{view.dispose();}
});
await test('Related reentrant host abort cannot overwrite newer source selection',async()=>{
 let signal;
 const view=createRelatedRecords(RELATED_RECORD_EXAMPLES.card,{onOpen:(_,guard)=>{signal=guard.signal;signal.addEventListener('abort',()=>view.selectSource('card-3'),{once:true});return new Promise(()=>{});}});fixture.append(view);
 try{
  view.querySelector('[data-item-id] .collection-title').click();view.selectSource('card-2');
  assert(signal.aborted&&view.snapshot().sourceId==='card-3'&&!view.snapshot().pending,'Reentrant abort overwrote latest selection');
 }finally{view.dispose();}
});
await test('Supplied record recipe reuses the same displays across unrelated domains', () => {
  for (const example of RECORD_EXAMPLES) {
    const node = createRecordDetails(example.record); fixture.append(node);
    try {
      assert(node.querySelectorAll('[data-ui=key-value]').length > 8, 'Missing supplied fields');
      assert(node.textContent.includes('Unknown'), 'Missing data invented');
      assert(node.textContent.includes('-20%'), 'Fractional comparison formatted incorrectly');
      assert(node.querySelector('svg [data-mark=line]'), 'Dated history missing');
      assert(node.querySelectorAll('svg [data-mark=line]').length === 2, 'Missing sample joined across gap');
      assert(node.textContent.includes('America/New_York'), 'Event timezone hidden');
      assert(!node.querySelector('[data-ui=rating]'), 'Assessment became a star rating');
    } finally { node.dispose(); node.remove(); }
  }
});
await test('Record recipe preserves missing/zero/incompatible reference states and exact dated samples', () => {
  const source = structuredClone(RECORD_EXAMPLES[0].record); source.comparison.reference.value = 0;
  let node = createRecordDetails(source); fixture.append(node);
  assert(node.textContent.includes('non-positive reference'), 'Zero denominator manufactured a ratio'); node.dispose(); node.remove();
  source.comparison.reference.value = 30; source.comparison.reference.currency = 'EUR'; node = createRecordDetails(source); fixture.append(node);
  assert(node.textContent.includes('Comparison unavailable'), 'Different currencies compared'); node.dispose(); node.remove();
  source.comparison.reference.currency = 'USD'; source.comparison.observed.value = null; node = createRecordDetails(source); fixture.append(node);
  assert(node.textContent.includes('Comparison unavailable'), 'Missing value coerced to zero');
  node.querySelector('details').open = true;
  assert(node.querySelector('table').textContent.includes('2026-11-03T12:00:00Z'), 'Original timestamp lost');
  node.dispose();
});
await test('Collection completion composes existing progress and lists in both modes', () => {
  for (const [index, example] of RECORD_EXAMPLES.entries()) {
    const node = createRecordDetails(example.record); fixture.append(node);
    try {
      const section=node.querySelector('[data-record-completion]'), progress=section.querySelector('progress');
      if(index===2) assert(!progress&&section.textContent.includes('No target defined'),'Empty target became a percentage');
      else { assert(progress.value===[2,4][index]&&progress.max===[3,5][index],'Wrong capped completion'); assert(section.querySelectorAll('details').length===5,'Missing/unrelated/surplus diagnostics absent'); }
    } finally {node.dispose();node.remove();}
  }
});
await test('Image inspector reuses native controls for empty and unavailable source references', () => {
  const inspector=createImageInspector({view:'compare',images:[{id:'a',label:'Original missing',url:null},{id:'b',label:'Other missing',url:null}]});fixture.append(inspector);
  try {assert(inspector.querySelectorAll('[data-image-viewport]').length===2,'Missing independent panes');assert(!inspector.querySelector('img'),'Missing references requested another source');assert(inspector.querySelector('[aria-label="Image 1 zoom percent"]').disabled,'Unavailable image can zoom');const state=inspector.snapshot();state.selectedIds[0]='mutated';assert(inspector.snapshot().selectedIds[0]==='a','Snapshot mutated source state');}finally{inspector.dispose();}
  assert(!inspector.querySelector('img'),'Inspector leaked its image nodes');
});
await test('List review excludes ambiguous suggestions and clears stale drafts/disposed state', () => {
  const matcher = createListMatcher(RECORD_EXAMPLES[0].record.matching); fixture.append(matcher);
  try {
    assert(matcher.snapshot().ambiguous.length===1 && matcher.snapshot().totals[0].quantity===2,'Ambiguity inflated totals');
    const editor=matcher.querySelector('textarea');editor.value='3\tcard-2';editor.dispatchEvent(new Event('input'));
    assert(matcher.snapshot()===null && !matcher.querySelector('[data-matching-results]').textContent,'Draft retained stale results');
    matcher.querySelector('button').click();assert(matcher.snapshot().ready && matcher.snapshot().totals[0].quantity===3,'Explicit ID did not resolve');
    const copy=matcher.snapshot();copy.totals[0].quantity=99;assert(matcher.snapshot().totals[0].quantity===3,'Snapshot leaks state');
    matcher.dispose();matcher.dispose();assert(!matcher.childNodes.length,'Disposed review retained content');
    let rejected=false;try{matcher.snapshot();}catch{rejected=true;}assert(rejected,'Disposed snapshot remained usable');
  } finally {matcher.dispose();}
});
await test('Collection draft reuses catalog, exact IDs, History, native quantity/order controls and explicit Apply', async()=>{
 const builder=createCollectionBuilder(COLLECTION_BUILDER_EXAMPLES.card);fixture.append(builder);
 const button=label=>[...builder.querySelectorAll('button')].find(node=>node.textContent===label),add=id=>builder.querySelector(`[aria-label="Add ${id}"]`).click();
 try{
  add('card-2');add('card-1');assert(builder.snapshot().draft.entries[0].quantity===2&&builder.snapshot().applied.length===1,'Add mutated source or failed duplicate aggregation');
  builder.querySelector('[aria-label="Move card-2 up"]').click();assert(builder.snapshot().draft.entries[0].id==='card-2','Order controls failed');
  const quantity=builder.querySelector('[aria-label="Quantity card-2"]');quantity.focus();quantity.value='3';quantity.dispatchEvent(new Event('input'));
  assert(document.activeElement===quantity&&builder.snapshot().draft.units===5,'Quantity edit replaced focus or totals');
  button('Undo').click();assert(builder.snapshot().draft.units===3,'Undo failed');button('Redo').click();assert(builder.snapshot().draft.units===5,'Redo failed');
  quantity.value='0';quantity.dispatchEvent(new Event('input'));assert(!builder.snapshot().inputValid&&button('Apply collection').disabled,'Invalid input can apply');quantity.value='3';quantity.dispatchEvent(new Event('input'));
  button('Apply collection').click();await frame();assert(!builder.snapshot().dirty&&builder.snapshot().applied[0].id==='card-2','Explicit Apply failed');
  const copy=builder.snapshot();copy.applied[0].quantity=99;assert(builder.snapshot().applied[0].quantity===3,'Snapshot leaked mutable state');
  quantity.value='7';quantity.dispatchEvent(new Event('input'));assert(!builder.snapshot().draft.canApply&&button('Apply collection').disabled&&builder.snapshot().draft.units===9,'Constraints discarded or accepted invalid draft');
  quantity.value='0';quantity.dispatchEvent(new Event('input'));builder.querySelector('[aria-label="Remove card-2"]').click();assert(builder.snapshot().draft.units===2&&builder.snapshot().inputValid&&builder.snapshot().applied.length===2,'Explicit Remove could not delete an invalid row or changed the applied snapshot');
 }finally{builder.dispose();}
});
await test('Collection drag tickets stay scoped and unknown totals/advisories remain separate',async()=>{
 const a=createCollectionBuilder(COLLECTION_BUILDER_EXAMPLES.equipment),b=createCollectionBuilder(COLLECTION_BUILDER_EXAMPLES.jewelry);fixture.append(a,b);
 try{
  const transfer=new DataTransfer(),row=a.querySelector('[data-item-id="equipment-2"]');row.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:transfer}));
  b.querySelector('[data-builder-draft]').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));assert(b.snapshot().draft.units===1,'Foreign drag ticket was accepted');
  a.querySelector('[data-builder-draft]').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));assert(a.snapshot().draft.units===2,'Scoped catalog drop failed');
  assert(a.snapshot().draft.totals.filter(total=>total.key==='cost').length===2,'Currencies were combined');
  b.querySelector('[aria-label="Add jewelry-2"]').click();assert(b.snapshot().draft.totals.find(total=>total.key==='cost').value===null&&b.snapshot().draft.canApply,'Unknown cost became zero or advisory blocked editing');
  const orderTransfer=new DataTransfer(),selected=a.querySelector('[data-builder-item="equipment-2"]');selected.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:orderTransfer}));a.querySelector('[data-builder-item="equipment-1"]').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:orderTransfer}));assert(a.snapshot().draft.entries[0].id==='equipment-2','Draft drop did not reorder');
 }finally{a.dispose();b.dispose();}
});
await test('Collection host Apply rejection, revision fencing and disposal preserve recoverable drafts',async()=>{
 let resolve,requestSignal;const builder=createCollectionBuilder(COLLECTION_BUILDER_EXAMPLES.card,{onApply:(_snapshot,{signal})=>{requestSignal=signal;return new Promise(done=>resolve=done);}});fixture.append(builder);
 const apply=()=>[...builder.querySelectorAll('button')].find(button=>button.textContent==='Apply collection').click();
 try{
  builder.querySelector('[aria-label="Add card-2"]').click();apply();assert(builder.snapshot().pending,'Host Apply was not pending');resolve(false);await frame();assert(builder.snapshot().dirty&&builder.snapshot().applied.length===1,'Rejected Apply lost draft');
  apply();builder.update({...COLLECTION_BUILDER_EXAMPLES.card,sourceRevision:'changed',entries:[{id:'card-3',quantity:3}]});assert(requestSignal.aborted,'Source change did not abort pending host work');resolve(true);await frame();assert(builder.snapshot().stale&&builder.snapshot().draft.units===2&&builder.snapshot().applied[0].id==='card-3','Stale completion overwrote new source');
  const review=[...builder.querySelectorAll('button')].find(node=>node.textContent==='Review source changes');review.click();assert(review.hidden&&builder.snapshot().stale,'Catalog review bypassed existing full configuration stale fence');
  [...builder.querySelectorAll('button')].find(button=>button.textContent==='Reset draft').click();assert(!builder.snapshot().stale&&builder.snapshot().draft.entries[0].id==='card-3','Explicit reset failed to load latest source');
  let rejected=false;try{builder.update({...COLLECTION_BUILDER_EXAMPLES.card,items:[]});}catch{rejected=true;}assert(rejected&&!builder.snapshot().stale,'Invalid source update partially applied');
  apply();builder.dispose();assert(requestSignal.aborted&&!builder.childNodes.length,'Dispose retained controls or pending work');resolve(true);await frame();let disposed=false;try{builder.snapshot();}catch{disposed=true;}assert(disposed,'Disposed snapshot remained readable');
 }finally{builder.dispose();}
});
await test('Session collections retain independent mounted drafts, invalid controls and History across explicit selection',()=>{
 const source=COLLECTION_BUILDER_EXAMPLES.equipment,manager=createCollectionManager(source,{collections:[{id:'first',name:'Same name',config:source},{id:'second',name:'Same name',config:source}]});fixture.append(manager);
 const builder=id=>manager.querySelectorAll('[data-collection-builder]')[id],a=builder(0),b=builder(1),q=a.querySelector('[aria-label="Quantity equipment-1"]');
 try{
  q.value='3';q.dispatchEvent(new Event('input'));manager.select('second');assert(a.hidden&&a.inert&&!b.hidden,'Selection did not isolate builders');
  b.querySelector('[aria-label="Add equipment-2"]').click();manager.select('first');assert(a.querySelector('[aria-label="Quantity equipment-1"]')===q&&q.value==='3','Switch rebuilt draft');
  [...a.querySelectorAll('button')].find(node=>node.textContent==='Undo').click();assert(a.snapshot().draft.units===1,'Independent history lost');
  [...a.querySelectorAll('button')].find(node=>node.textContent==='Redo').click();assert(a.snapshot().draft.units===3,'Redo lost');
  q.value='0';q.dispatchEvent(new Event('input'));manager.select('second');manager.select('first');assert(q.value==='0'&&!a.snapshot().inputValid,'Invalid draft discarded on switch');
  manager.rename('first','Renamed');assert(manager.snapshot().collections[0].id==='first'&&q.value==='0','Rename changed identity/draft');
  const snapshot=manager.snapshot();snapshot.collections[0].config.items[0].label='Changed';assert(manager.snapshot().collections[0].config.items[0].label!=='Changed','Configuration snapshot leaked');
  const created=manager.create('New');assert(manager.snapshot().selectedId===created&&manager.snapshot().collections[2].state.draft.entries.length===0,'Create failed to use independent empty draft');
  manager.removeCollection(created);assert(manager.snapshot().collections.length===2,'Clean removal failed');
 }finally{manager.dispose();}
});
await test('Session removal requires confirmation for invalid/dirty drafts and never changes source records',async()=>{
 const source=COLLECTION_BUILDER_EXAMPLES.jewelry,before=JSON.stringify(source),manager=createCollectionManager(source,{collections:[{id:'j',name:'Jewelry',config:source}]});fixture.append(manager);
 try{
  const builder=manager.querySelector('[data-collection-builder]'),q=builder.querySelector('input[type=number]');q.value='0';q.dispatchEvent(new Event('input'));
  const remove=[...manager.querySelectorAll('button')].find(node=>node.textContent==='Remove collection'),create=[...manager.querySelectorAll('button')].find(node=>node.textContent==='Create collection');
  remove.focus();manager.removeCollection('j');assert(manager.querySelector('dialog').matches(':modal'),'Discard confirmation missing');
  [...manager.querySelector('dialog').querySelectorAll('button')].find(node=>node.textContent==='Keep collection').click();await frame();assert(manager.snapshot().collections.length===1&&q.value==='0','Cancel discarded draft');
  assert(document.activeElement===remove&&!remove.disabled,'Cancellation did not restore Remove focus');
  manager.removeCollection('j');[...manager.querySelector('dialog').querySelectorAll('button')].find(node=>node.textContent==='Discard collection').click();await frame();assert(manager.snapshot().collections.length===0&&JSON.stringify(source)===before,'Removal touched source');
  assert(document.activeElement===create&&!create.disabled&&remove.disabled,'Last confirmed removal did not focus enabled Create');
 }finally{manager.dispose();}
});
await test('Session removal preserves Remove focus with remaining collections and Create focus after clean last removal',async()=>{
 const source=COLLECTION_BUILDER_EXAMPLES.equipment,manager=createCollectionManager(source,{collections:[{id:'a',name:'A',config:source},{id:'b',name:'B',config:source}]});fixture.append(manager);
 const remove=[...manager.querySelectorAll('button')].find(node=>node.textContent==='Remove collection'),create=[...manager.querySelectorAll('button')].find(node=>node.textContent==='Create collection');
 try{
  const q=manager.querySelector('input[type=number]');q.value='2';q.dispatchEvent(new Event('input'));remove.focus();remove.click();
  [...manager.querySelector('dialog').querySelectorAll('button')].find(node=>node.textContent==='Discard collection').click();await frame();
  assert(manager.snapshot().selectedId==='b'&&document.activeElement===remove&&!remove.disabled,'Removal with remaining collections lost Remove focus');
  remove.click();await frame();assert(manager.snapshot().collections.length===0&&document.activeElement===create&&!create.disabled,'Clean last removal did not focus Create');
 }finally{manager.dispose();}
});
await test('Session capacity permits the 50th collection and rejects a 51st through both Create and Duplicate atomically',()=>{
 const source={items:[],entries:[]},collections=Array.from({length:49},(_,i)=>({id:`capacity-${i}`,name:`Collection ${i}`,config:source}));
 const manager=createCollectionManager(source,{collections});fixture.append(manager);
 try{
  const id=manager.create('Collection 50');assert(manager.snapshot().collections.length===50&&manager.snapshot().selectedId===id,'50th collection was not accepted');
  const before=JSON.stringify(manager.snapshot()),nodes=[...manager.querySelectorAll('[data-collection-builder]')];
  for(const action of [()=>manager.create('Collection 51'),()=>manager.duplicate('capacity-0','Duplicate 51')]){
   let error;try{action();}catch(caught){error=caught;}assert(error instanceof RangeError,'Capacity overflow was not rejected');
   assert(JSON.stringify(manager.snapshot())===before&&nodes.every((node,index)=>manager.querySelectorAll('[data-collection-builder]')[index]===node),'Rejected capacity overflow mutated collection state or mounted builders');
  }
  let rejected=false;try{createCollectionManager(source,{collections:Array.from({length:51},(_,i)=>({id:`seed-${i}`,name:`Seed ${i}`,config:source}))});}catch{rejected=true;}assert(rejected,'51 initial collections were accepted');
 }finally{manager.dispose();}
});
await test('Session duplication copies current valid draft/configuration into a fresh identity and independent History',async()=>{
 const source=COLLECTION_BUILDER_EXAMPLES.jewelry,manager=createCollectionManager(source,{collections:[{id:'original',name:'Jewelry',config:source}]});fixture.append(manager);
 const a=manager.querySelector('[data-collection-builder]'),q=a.querySelector('input[type=number]');
 try{
  q.value='3';q.dispatchEvent(new Event('input'));const id=manager.duplicate('original','Copy'),b=manager.querySelectorAll('[data-collection-builder]')[1];
  assert(id!=='original'&&b.snapshot().draft.units===3&&!b.snapshot().dirty,'Duplicate did not copy valid draft into independent identity');
  assert([...b.querySelectorAll('button')].find(node=>node.textContent==='Undo').disabled,'Duplicate inherited original History');
  b.querySelector('input[type=number]').value='2';b.querySelector('input[type=number]').dispatchEvent(new Event('input'));assert(a.snapshot().draft.units===3&&b.snapshot().draft.units===2,'Duplicate shared draft state');
  assert(JSON.stringify(a.configuration().constraints)===JSON.stringify(b.configuration().constraints),'Duplicate lost configuration');
  manager.select('original');q.value='0';q.dispatchEvent(new Event('input'));let rejected=false;try{manager.duplicate('original');}catch{rejected=true;}assert(rejected&&[...manager.querySelectorAll('button')].find(node=>node.textContent==='Duplicate collection').disabled,'Invalid draft allowed duplication');
 }finally{manager.dispose();}
});
await test('Session host Apply preserves rejected drafts and carries exact independent collection identity',async()=>{
 let context,resolve;const source=COLLECTION_BUILDER_EXAMPLES.equipment,manager=createCollectionManager(source,{collections:[{id:'a',name:'A',config:source},{id:'b',name:'B',config:source}],onApply:(_snapshot,next)=>{context=next;return new Promise(done=>resolve=done);}});fixture.append(manager);
 const a=manager.querySelector('[data-collection-builder]'),apply=()=>[...a.querySelectorAll('button')].find(node=>node.textContent==='Apply collection').click();
 try{
  a.querySelector('[aria-label="Add equipment-2"]').click();apply();let rejected=false;try{manager.duplicate('a');}catch{rejected=true;}assert(rejected,'Pending Apply allowed duplication');manager.select('b');assert(context.collectionId==='a'&&a.snapshot().pending,'Switch rebound host Apply');resolve(false);await frame();assert(a.snapshot().dirty&&a.snapshot().applied.length===1,'Failed host Apply lost draft');
  manager.select('a');apply();manager.dispose();assert(context.signal.aborted,'Disposal did not abort host Apply');resolve(true);await frame();assert(!manager.childNodes.length,'Late host result restored disposed UI');
 }finally{manager.dispose();}
});
await test('Session source refresh retains controls, references, configuration and history with unavailable diagnostics',()=>{
 const source=COLLECTION_BUILDER_EXAMPLES.equipment,manager=createCollectionManager(source,{collections:[{id:'a',name:'A',config:source}]});fixture.append(manager);
 try{
  const builder=manager.querySelector('[data-collection-builder]'),q=builder.querySelector('input[type=number]');q.value='2';q.dispatchEvent(new Event('input'));q.value='0';q.dispatchEvent(new Event('input'));
  manager.refreshSource('a',{items:source.items.filter(item=>item.id!=='equipment-1'),sourceRevision:'new'});
  assert(builder.querySelector('input[type=number]')===q&&q.value==='0'&&builder.textContent.includes('Source record unavailable'),'Refresh discarded invalid control or hid unavailable state');
  assert(builder.snapshot().draft.entries[0].id==='equipment-1'&&builder.snapshot().draft.unavailableIds[0]==='equipment-1'&&builder.snapshot().stale,'Refresh substituted/dropped identity or omitted source review');
  assert(!builder.snapshot().draft.canApply,'Unavailable source allowed Apply');
  [...builder.querySelectorAll('button')].find(node=>node.textContent==='Undo').click();assert(builder.snapshot().draft.units===1,'Refresh discarded History');
  const before=JSON.stringify(manager.snapshot());let rejected=false;try{manager.refreshSource('a',{items:[source.items[0],source.items[0]],sourceRevision:'bad'});}catch{rejected=true;}assert(rejected&&JSON.stringify(manager.snapshot())===before,'Invalid source partially mutated collection');
  manager.refreshSource('a',{items:source.items,sourceRevision:'restored'});assert(!builder.snapshot().draft.unavailableIds.length,'Returning exact source remained unavailable');
 }finally{manager.dispose();}
});
await test('Session collections retain mounted content and user panel geometry through housing lifecycle',async()=>{
 const source=COLLECTION_BUILDER_EXAMPLES.equipment,manager=createCollectionManager(source,{collections:[{id:'a',name:'Parts',config:source}]});
 const panel=element('base-panel',{title:'User composition',style:{'--x':'25px','--y':'35px','--w':'320px','--h':'400px'}},manager);fixture.append(panel);await frame();
 try{
  const geometry=panel.getAttribute('style');manager.rename('a','My parts');const id=manager.create('Other');manager.select('a');manager.removeCollection(id);
  assert(panel.getAttribute('style')===geometry,'Session management overwrote user arrangement');
  const q=manager.querySelector('input[type=number]');q.value='3';q.dispatchEvent(new Event('input'));panel.minimize();panel.restore();panel.dock('left');panel.close();panel.toggle();panel.dock('floating');await frame();
  assert(panel.querySelector('[data-collection-manager]')===manager&&manager.querySelector('input[type=number]')===q&&q.value==='3','Housing remounted session draft');
 }finally{manager.dispose();}
});
await test('Session pending removal aborts the exact host request and rejects invalid initial identities',async()=>{
 const source=COLLECTION_BUILDER_EXAMPLES.equipment;let signal,resolve;
 const manager=createCollectionManager(source,{collections:[{id:'a',name:'Parts',config:source}],onApply:(_snapshot,context)=>{signal=context.signal;return new Promise(done=>resolve=done);}});fixture.append(manager);
 try{
  const builder=manager.querySelector('[data-collection-builder]');[...builder.querySelectorAll('button')].find(node=>node.textContent==='Apply collection').click();
  manager.removeCollection('a');[...manager.querySelector('dialog').querySelectorAll('button')].find(node=>node.textContent==='Discard collection').click();await frame();
  assert(signal.aborted&&manager.snapshot().collections.length===0,'Pending removal retained host work');resolve(true);await frame();assert(manager.snapshot().collections.length===0,'Late Apply restored removed collection');
  let rejected=false;try{createCollectionManager(source,{collections:[{id:'same',name:'A',config:source},{id:'same',name:'B',config:source}]});}catch{rejected=true;}assert(rejected,'Duplicate identities mounted');
  manager.dispose();rejected=false;try{manager.create('Late');}catch{rejected=true;}assert(rejected,'Disposed manager remained usable');
 }finally{manager.dispose();}
});
await test('Accepted collection events expose completed state and permit an immediate authoritative refresh',async()=>{
 const source=COLLECTION_BUILDER_EXAMPLES.card,builder=createCollectionBuilder(source,{onApply:async()=>true});fixture.append(builder);let accepted=false;
 try{
  builder.addEventListener('collection-apply',event=>{accepted=!builder.snapshot().pending;builder.update({...source,sourceRevision:'accepted-version',entries:event.detail.snapshot.entries});});
  builder.querySelector('[aria-label="Add card-2"]').click();[...builder.querySelectorAll('button')].find(button=>button.textContent==='Apply collection').click();await frame();
  assert(accepted&&!builder.snapshot().stale&&!builder.snapshot().dirty&&builder.snapshot().sourceRevision==='accepted-version'&&builder.snapshot().applied.length===2,'Accepted host refresh was mistaken for a concurrent source conflict');
 }finally{builder.dispose();}
});
await test('Mapped comparison retains missing/incompatible rows, permits self-selection and resets explicitly',()=>{
 const view=createRecordComparison(RECORD_COMPARISON_EXAMPLES.card);fixture.append(view);
 try{
  assert(view.querySelectorAll('tbody tr').length===8,'Configured mappings were not rendered');assert(view.querySelector('option').textContent.includes('card-compare-1'),'Source IDs are not visible for disambiguation');
  const filter=view.querySelector('input[type=checkbox]');filter.checked=true;filter.dispatchEvent(new Event('change'));
  assert(view.querySelectorAll('tbody tr').length===4&&view.snapshot().includedFieldIds.includes('verified')&&view.snapshot().includedFieldIds.includes('weight'),'Differences-only hid unknown/incompatible fields');
  const right=view.querySelector('[aria-label="Right comparison record"]');right.value='card-compare-1';right.dispatchEvent(new Event('change'));
  assert(view.snapshot().result.counts.equal===7&&view.querySelectorAll('tbody tr').length===1&&view.snapshot().includedFieldIds[0]==='verified','Self-comparison invented equality for missing values');
  [...view.querySelectorAll('button')].find(button=>button.textContent==='Reset comparison').click();assert(view.snapshot().selectedIds[1]==='card-compare-2'&&!view.snapshot().differencesOnly,'Reset did not restore configuration');
  const snapshot=view.snapshot();snapshot.selectedIds[0]='changed';assert(view.snapshot().selectedIds[0]==='card-compare-1','Snapshot leaked selection state');
 }finally{view.dispose();}
});
await test('Mapped comparison reuses image inspection without remounting on field filters or substituting a missing side',()=>{
 const source=structuredClone(RECORD_COMPARISON_EXAMPLES.card);source.images=[{id:'left-original',label:'Left unavailable',url:null},{id:'right-original',label:'Right unavailable',url:null}];source.records[0].imageIds=['left-original'];source.records[1].imageIds=['right-original'];
 const view=createRecordComparison(source);fixture.append(view);
 try{
  const inspector=view.querySelector('[data-image-inspector]');assert(inspector.snapshot().view==='compare'&&inspector.snapshot().selectedIds[1]==='right-original','Source image mapping changed');
  const filter=view.querySelector('input[type=checkbox]');filter.checked=true;filter.dispatchEvent(new Event('change'));assert(view.querySelector('[data-image-inspector]')===inspector,'Field filtering remounted images');
  view.dispose();assert(!inspector.childNodes.length,'Comparison disposal leaked image ownership');
  source.records[0].imageIds=[];const single=createRecordComparison(source);fixture.append(single);try{assert(single.snapshot().inspection.view==='single'&&single.querySelector('[data-comparison-images]').textContent.includes('Only the right record'),'Missing side substituted another original');}finally{single.dispose();}
 }finally{view.dispose();}
});
await test('Mapped comparison preserves exact displayed text, source projection and disposed-state boundaries',()=>{
 const source=structuredClone(RECORD_COMPARISON_EXAMPLES.jewelry),before=JSON.stringify(source),view=createRecordComparison(source);fixture.append(view);
 try{
  assert(view.querySelector('[data-comparison-fields]').textContent.includes('"" (text)'),'Empty text became unknown');
  assert([...view.querySelectorAll('td')].every(cell=>cell.style.whiteSpace==='pre-wrap'),'Exact whitespace display lost');
  const search=view.querySelector('input[type=search]');search.value='incompatible';search.dispatchEvent(new Event('input'));assert(view.querySelectorAll('tbody tr').length===1&&view.snapshot().tableState.query==='incompatible','Existing table filtering failed');
  assert(JSON.stringify(source)===before,'Read-only controls changed supplied data');view.dispose();view.dispose();let rejected=false;try{view.snapshot();}catch{rejected=true;}assert(rejected&&!view.childNodes.length,'Disposed comparison retained readable state/DOM');
 }finally{view.dispose();}
});
await test('Sprite editor catalog composes two independent draft/history sources without storage',async()=>{
 const demo=extensionDemo(EXTENSIONS.find(e=>e.id==='sprite-editor'));fixture.append(demo.node);
 try{const views=[...demo.node.querySelectorAll('[aria-label="Sprite editor"]')];assert(views.length===2,'Two domains missing');const apply=[...views[0].querySelectorAll('button')].find(b=>b.textContent==='Apply pixel tool');apply.click();const alpha=v=>v.querySelector('canvas[aria-label="Pixel artwork"]').getContext('2d').getImageData(0,0,1,1).data[3];assert(alpha(views[0])===255&&alpha(views[1])===0,'Draft source leaked between domains');assert([...views[0].querySelectorAll('button')].find(b=>b.textContent==='Save asset version').disabled,'Catalog fabricated persistent Save');}finally{demo.dispose();}
});
await test('Artwork catalog preview remains separate from Library and opens no repository',async()=>{
 const demo=extensionDemo(EXTENSIONS.find(e=>e.id==='asset-browser'));fixture.append(demo.node);
 try{assert(demo.node.querySelector('[aria-label="Assets"]'),'Actual asset browser missing');assert([...demo.node.querySelectorAll('button')].filter(b=>b.textContent!=='Refresh assets').every(b=>b.disabled),'Catalog exposed unbound writes');}finally{demo.dispose();}
});
const failures = results.filter(result => !result.passed); document.querySelector('#test-summary').value = `${results.length - failures.length} / ${results.length} passed`; document.documentElement.dataset.testsComplete = 'true'; document.documentElement.dataset.testsFailed = String(failures.length); document.title = `${failures.length ? 'FAIL' : 'PASS'} ${results.length - failures.length}/${results.length} / Base library checks`;
