import {element} from './atoms/ui.js';
import {button,input,select} from './atoms/inputs.js';
import {tooltip} from './atoms/overlays.js';
import {CHECKLIST_LAYERS,CHECKLIST} from './checklist.js';
import {EXTENSIONS} from './extensions.js';
import {capabilityCatalog,filterCapabilities} from './capability-catalog.js';
import {demoFor} from './library-demos.js';
import {extensionDemo} from './extension-demos.js';
import {AtomCapabilityRegistry} from './core/atom-capabilities.js';
import {createScopedContext} from './core/data.js';
import {FeatureHost} from './components/feature-host.js';

/**
 * Workspace-native library and feature staging surface.
 * Reuses the existing 194-entry library, demo factories and PanelBase host.
 * Does not create a second workspace, arrangement engine or independent page.
 */
export function mountFeatureWorkspace({workspace,libraryPanel,capabilityPanel,featuresPanel,configurationSource,onPanelsChanged=()=>{}}){
 const entries=capabilityCatalog();
 const originals=new Map(CHECKLIST.map(item=>[item.id,item]));
 const extended=new Map(EXTENSIONS.map(item=>['extension-'+item.id,item]));
 const root=element('section',{className:'feature-workspace'});
 const capabilityRoot=element('section',{className:'feature-workspace feature-capability-inspector'});
 const featureRoot=element('section',{className:'feature-workspace feature-host-controls'});
 const search=input({type:'search',placeholder:'Search atoms, features or source…','aria-label':'Search PanelBase library'});
 const layer=select([{value:'all',label:'All layers'},...CHECKLIST_LAYERS.map(item=>({value:item.id,label:item.label})),{value:'extensions',label:'Extensions'}],{label:'Library layer'});
 const tally=element('small',{},String(entries.length)+' components');
 const list=element('div',{className:'feature-workspace-list',role:'list'});
 const detail=element('section',{className:'feature-workspace-detail','aria-label':'Selected library component'});
 const preview=element('div',{className:'feature-workspace-preview'});
 const feedback=element('output',{className:'feature-workspace-feedback',role:'status','aria-live':'polite'});
 let current=null,demo=null,disposed=false,instance=null;
 const tooltips=[];
 const contextLife=new AbortController();
 const contextLabel=element('p',{role:'status','data-feature-source-context':''});
 const registry=new AtomCapabilityRegistry({
  allowWrites:true,
  // Local demonstration only; a remote caller needs authenticated host policy.
  authorize:({principal,instanceId,operation})=>principal==='panelbase-local'&&
    instanceId.startsWith('features/counter_example/')&&
    ['read_state','increment','open','close'].includes(operation)
 });
 const host=new FeatureHost({
  root:workspace,registry,
  grantPermissions:({feature,permissions})=>['example.counter','example.scoped-record'].includes(feature.id)&&permissions.length===0
 });
 const operation=(id,title,effect)=>({
  id,title,description:title+' the local counter feature',effect,
  inputSchema:{type:'object',properties:{},additionalProperties:false},
  outputSchema:{type:'object',properties:{count:{type:'integer'}},required:['count'],additionalProperties:false}
 });
 const uninstall=host.install({
  id:'example.counter',version:'1.0.0',title:'Counter example',entry:'./counter.js',
  permissions:[],view:{preferred:'floating',minimumWidth:310,minimumHeight:210},
  operations:[operation('read_state','Read count','read'),operation('increment','Increment count','write')]
 },({settings})=>{
  let count=Number.isInteger(settings.start)?settings.start:0;
  const value=element('output',{role:'status'},String(count));
  const node=element('section',{className:'feature-workspace-counter'},[
   element('strong',{},'Trusted feature example'),
   element('p',{},'This is a real independent feature inside an ordinary PanelBase panel.'),
   element('p',{},['Count: ',value]),
   button('Increment in feature',{onClick:()=>{value.textContent=String(++count);}})
  ]);
  const state=()=>({count});
  const valid=o=>Number.isInteger(o.count);
  const empty=o=>Object.keys(o).length===0;
  return {node,dispose(){node.replaceChildren();},actions:{
   read_state:{execute:state,validateInput:empty,validateOutput:valid},
   increment:{execute:()=>{value.textContent=String(++count);return state();},validateInput:empty,validateOutput:valid}
  }};
 });

 // Explicit, session-only synthetic source owners. No live game or commerce data.
 const fixtureSources=[
  ['viewer','World viewer (synthetic)','game','project-a'],
  ['hierarchy','Hierarchy (synthetic)','game','project-a'],
  ['inspector','Inspector (synthetic)','game','project-b'],
  ['inventory','Inventory (synthetic)','inventory','sample'],
  ['finance','Finance (synthetic)','finance','sample']
 ];
 const sources=new Map();
 for(const [, ,sourceId,scopeId] of fixtureSources){
  const key=sourceId+'/'+scopeId;
  if(!sources.has(key)){
   const context=createScopedContext({sourceId,scopeId});
   const records=new Map([['same',{text:'Sample '+key,revision:1}],['other',{text:'Other '+key,revision:1}]]);
   const selectRecord=recordId=>{
    const record=records.get(recordId);
    if(!record)throw Error('Record unavailable');
    context.publish({recordId,revision:record.revision});
   };
   selectRecord('same');
   sources.set(key,{context,selectRecord,read:recordId=>records.get(recordId)?.text});
  }
 }
 // Existing configuration references select a default only at explicit launch.
 // These are synthetic adapters, not replacements for the real source owners.
 const defaultSources=new Map([
  ['base-demo',['demo','base-demo']],
  ['kit-catalog',['demo','kit-catalog']],
  ['local-features',['demo','local-features']],
  ['game-project',['game','project-a']]
 ]);
 for(const [sourceId,scopeId] of defaultSources.values()){
  const key=sourceId+'/'+scopeId;
  if(sources.has(key))continue;
  const context=createScopedContext({sourceId,scopeId});
  const records=new Map([['same','Sample '+key],['other','Other '+key]]);
  const selectRecord=recordId=>{
   if(!records.has(recordId))throw Error('Record unavailable');
   context.publish({recordId,revision:1});
  };
  selectRecord('same');
  sources.set(key,{context,selectRecord,read:recordId=>records.get(recordId)});
 }
 let defaultCount=0;
 const defaultIds=new Set();
 const launchDefault=button('Open current configuration sample',{onClick:async()=>{
  if(disposed)return;
  try{
   const configuration=configurationSource?.snapshot;
   const pair=defaultSources.get(configuration?.sourceId);
   if(!pair)throw Error('No synthetic adapter for the selected configuration');
   const sourceKey=pair.join('/');
   const source=sources.get(sourceKey);
   const id='ctx_default_'+(++defaultCount);
   await host.mount('example.scoped-record',{id,settings:{title:'Configuration sample: '+configuration.id,sourceKey},context:source.context});
   defaultIds.add(id);
   say('Opened '+sourceKey+'; existing panels retain their own bindings.');
   onPanelsChanged();
  }catch(error){say('Unable to open configuration sample: '+error.message);}
 }});
 const removeDefaults=button('Remove configuration samples',{onClick:()=>{
  for(const id of defaultIds)host.unmount(id);
  defaultIds.clear();onPanelsChanged();
 }});
 const uninstallFixture=host.install({
  id:'example.scoped-record',version:'1.0.0',title:'Scoped record example',entry:'./feature-workspace.js',
  permissions:[],view:{preferred:'floating',minimumWidth:310,minimumHeight:210},operations:[{id:'read_selection',title:'Read selection',description:'Read synthetic selected record',effect:'read',inputSchema:{type:'object',properties:{},additionalProperties:false},outputSchema:{type:'object',properties:{recordId:{type:'string'}},required:['recordId'],additionalProperties:false}}]
 },({panel,settings,context})=>{
  const source=sources.get(settings.sourceKey);
  if(!source||context.snapshot.sourceId+'/'+context.snapshot.scopeId!==settings.sourceKey)throw Error('Source mismatch');
  panel.setAttribute('title',settings.title);
  const status=element('output',{role:'status'});
  const draft=input({type:'text','aria-label':'Independent session draft',placeholder:'Type a draft'});
  const node=element('section',{},[
   status,button('Select same',{onClick:()=>source.selectRecord('same')}),
   button('Select other',{onClick:()=>source.selectRecord('other')}),
   element('p',{},'Panel-local draft (not saved to source)'),draft
  ]);
  context.subscribe(value=>{status.textContent=value.sourceId+' / '+value.scopeId+' / '+value.recordId+' · '+source.read(value.recordId);});
  return {node,actions:{read_selection:{validateInput:value=>Object.keys(value).length===0,execute:()=>({recordId:context.snapshot.recordId}),validateOutput:value=>typeof value.recordId==='string'}},dispose(){node.replaceChildren();}};
 });
 const fixtureIds=[];
 let fixtureBusy=false;
 const fixtureMount=button('Open synthetic context panels',{onClick:async()=>{
  if(fixtureBusy||fixtureIds.length)return;
  fixtureBusy=true;
  try{
   for(const [id,title,sourceId,scopeId] of fixtureSources){
    const sourceKey=sourceId+'/'+scopeId;
    const instance=await host.mount('example.scoped-record',{id:'ctx_'+id,settings:{title,sourceKey},context:sources.get(sourceKey).context});
    fixtureIds.push(instance.id);
   }
   say('Synthetic contexts mounted. Switch configuration or select records; independent drafts stay mounted.');
  }catch(error){
   for(const id of fixtureIds.splice(0))host.unmount(id);
   say('Context demonstration failed: '+error.message);
  }finally{fixtureBusy=false;onPanelsChanged();}
 }});
 const fixtureRemove=button('Remove synthetic context panels',{onClick:()=>{
  if(fixtureBusy)return;
  for(const id of fixtureIds.splice(0))host.unmount(id);
  onPanelsChanged();
 }});
 function say(value){feedback.textContent=typeof value==='string'?value:JSON.stringify(value,null,2);}
 async function call(instanceId,action){
  if(!instance)return say('Mount the counter feature first.');
  try{say(await registry.invoke({instanceId,operation:action,input:{}},'panelbase-local'));}
  catch(error){say('Operation unavailable: '+error.message);}
 }
 const featureActions=element('div',{className:'feature-workspace-actions'});
 const mountButton=button('Mount example',{onClick:async()=>{
  if(instance)return say('Counter is already mounted.');
  try{
   instance=await host.mount('example.counter',{id:'counter_example',settings:{start:3}});
   onPanelsChanged();
   say('Counter feature added to this workspace. Move it, dock it or group it with PanelBase.');
  }catch(error){say('Unable to mount: '+error.message);}
 }});
 const unmountButton=button('Remove example',{onClick:()=>{
  if(!instance)return say('No feature instance to remove.');
  host.unmount('counter_example');instance=null;onPanelsChanged();say('Feature unmounted; its actions are unregistered.');
 }});
 const actionButton=(name,action,area='actions',help='')=>{
  const b=button(name,{onClick:()=>call('features/counter_example/'+area,action)});
  if(help)tooltips.push(tooltip(b,help));
  return b;
 };
 featureActions.append(mountButton,unmountButton,
  button('Discover actions',{onClick:async()=>{
   try{say(await registry.list('panelbase-local'));}catch(error){say('Discovery unavailable: '+error.message);}
  }}),
  actionButton('Read','read_state','actions','Read the current counter value without changing it.'),
  actionButton('Increment','increment','actions','Invoke the same state update as the feature button.'),
  actionButton('Open','open','panel','Show the mounted feature panel.'),
  actionButton('Close','close','panel','Close the mounted feature panel without unmounting.')
 );
 const featureSection=element('section',{className:'feature-workspace-installed'},[
  element('h3',{},'Hosted features'),
  element('p',{},'Install trusted feature implementations into this workspace. Their actions use the shared capability registry.'),
  featureActions,fixtureMount,fixtureRemove,launchDefault,removeDefaults,feedback
 ]);
 const previewTitle=element('h3',{},'Select an atom');
 const source=element('small');
 const status=element('p',{},'Library entries are reusable components, not automatically executable feature packages.');
 const capabilityName=element('h3',{},'Select an atom in the Library');
 const capabilitySource=element('p');
 const capabilityStatus=element('p',{},'No selected component.');
 capabilityRoot.append(element('p',{},'Select an atom in the Library to inspect its capability metadata. These types are not automatically active instances.'),capabilityName,capabilitySource,capabilityStatus);
 const inspect=element('div',{className:'feature-workspace-inspect'},[previewTitle,source,status,preview]);
 detail.append(inspect);
 function show(item){
  current=item;
  demo?.dispose?.();demo=null;preview.replaceChildren();
  previewTitle.textContent=item?.name||'Select an atom';
  source.textContent=item?item.layerName+' · '+item.group+' · '+item.source:'';
  status.textContent='Implemented PanelBase component · Not an installed feature or MCP tool';
  capabilityName.textContent=item?.name||'Select an atom in the Library';
  capabilitySource.textContent=item?item.layerName+' / '+item.group+' / '+item.source:'';
  capabilityStatus.textContent=item?'Reusable component in catalog. No live instance or remote MCP permission is automatically registered.':'No selected component.';
  if(!item)return;
  const original=originals.get(item.id);
  const ext=extended.get(item.id);
  try{
   demo=original?demoFor(original):ext?extensionDemo(ext):null;
   if(demo)preview.append(demo.node);
  }catch(error){preview.replaceChildren(element('p',{},'Preview unavailable: '+error.message));}
  const documentation=element('a',{href:'library.html#'+(item.origin==='extension'?'extension-':'')+(original?.id??ext?.id??''),target:'_blank',rel:'noopener noreferrer'},'Open full library entry');
  preview.append(documentation);
 }
 function render(){
  const shown=filterCapabilities(entries,{query:search.value,layer:layer.value});
  tally.textContent=shown.length+' / '+entries.length+' components';
  const nodes=shown.map(item=>button(item.name,{className:'feature-workspace-item',
   onClick:()=>{show(item);for(const node of list.children)node.removeAttribute('aria-current');
     document.getElementById('feature-entry-'+item.id)?.setAttribute('aria-current','true');}}));
  nodes.forEach((node,i)=>{node.id='feature-entry-'+shown[i].id;node.setAttribute('role','listitem');node.title=shown[i].group;});
  list.replaceChildren(...nodes);
  if(!shown.some(item=>item.id===current?.id))show(shown[0]??null);
  if(current)document.getElementById('feature-entry-'+current.id)?.setAttribute('aria-current','true');
 }
 search.addEventListener('input',render);
 layer.addEventListener('change',render);
 const filterRow=element('div',{className:'feature-workspace-filters'},[search,layer,tally]);
 root.append(element('p',{className:'feature-workspace-note'},'The existing atom library, inside PanelBase. Select an atom to preview its implementation.'),filterRow,
  element('div',{className:'feature-workspace-browser'},[list,detail]));
 featureRoot.append(contextLabel,featureSection);
 configurationSource?.subscribe(context=>{
  contextLabel.textContent='Selected source: '+context.sourceId+' · Local feature permissions unchanged.';
 },{signal:contextLife.signal});
 libraryPanel.append(root);capabilityPanel.append(capabilityRoot);featuresPanel.append(featureRoot);
 render();
 return {node:root,registry,host,dispose(){
  if(disposed)return;disposed=true;contextLife.abort();
  demo?.dispose?.();
  for(const overlay of tooltips)overlay.dispose();
  host.dispose();uninstall();uninstallFixture();for(const source of sources.values())source.context.dispose();root.remove();capabilityRoot.remove();featureRoot.remove();
 }};
}
