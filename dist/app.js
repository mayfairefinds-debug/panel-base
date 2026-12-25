import {validateAssetReference} from './core/assets.js';
import { PanelWorkspace } from './components/workspace.js';
import './components/panels.js';
import {userFunctionArea} from './components/user-functions.js';
import {workspaceSettings} from './components/workspace-settings.js';
import {panelLayout,workspacePreferences} from './core/panel-settings.js';
import {placeInRegion} from './core/panel-geometry.js';
import {defaultConfigurationLayout,applyMembership,withMissingPanels,layoutChanged,layoutStatus,applyLayoutPreset} from './core/configuration-layouts.js';
import {switchSpace,saveLayout,resetLayout,workspaceState,OUTCOMES} from './core/workspace-commands.js';
import {TOOL_ENTRIES} from './registry/tools/index.js';
import {SPACE_ENTRIES} from './registry/spaces/index.js';
import {Registry} from './registry/loader.js';
import './components/metric.js';
import './components/display.js';
import './components/content.js';
import './components/tooltip.js';
import { registerIcon } from './atoms/icon.js';
import { createProfileEditor } from './components/profile-editor.js';
import { createCommunicationMethods } from './components/communication-methods.js';
import { createTokenPacks } from './components/token-packs.js';
import { EXAMPLE_MONETIZATION_CATALOG } from './presets/monetization.js';
import { DataChannel } from './core/data.js';
import { normalizePanel } from './core/layout.js';
import { createLocalRepository } from './platform/storage.js';
import { element } from './atoms/ui.js';
import { stat } from './display/values.js';
import { measure } from './display/measures.js';
import { sparkline } from './display/series.js';
// Purchase panel retired — project is free and open source.
// import { createShopifyStorefront } from './platform/shopify-storefront.js';
// import { STOREFRONT_CONFIG } from './storefront-config.js';
// import { mountPurchasePanel } from './purchase.js';

const $ = selector => document.querySelector(selector);
const workspace = $('#workspace');
// Tool panel definitions: panels are created in DOM on demand, not shipped in HTML.
const TOOL_PANEL_DEFS=new Map([
  ['draw-canvas-panel',{title:'Canvas',x:'48px',y:'64px',w:'320px',h:'346px',freeLayout:true,drawCanvas:true}],
  ['draw-tools-panel',{title:'Tools',x:'40px',y:'80px',w:'220px',h:'400px',edge:'left',tab:'Draw tools'}],
  ['draw-canvases-panel',{title:'Canvases',x:'40px',y:'420px',w:'220px',h:'260px',edge:'left',tab:'Canvases'}],
  ['draw-selection-panel',{title:'Selection',x:'40px',y:'560px',w:'220px',h:'240px',edge:'left',tab:'Selection'}],
  ['draw-color-panel',{title:'Color',x:'860px',y:'80px',w:'240px',h:'300px',edge:'right',tab:'Color'}],
  ['draw-layers-panel',{title:'Layers',x:'40px',y:'400px',w:'240px',h:'320px',edge:'left',tab:'Layers'}],
  ['draw-animation-panel',{title:'Animation',x:'280px',y:'560px',w:'560px',h:'140px',edge:'bottom',tab:'Animation'}],
  ['draw-preview-panel',{title:'Preview',x:'1080px',y:'480px',w:'240px',h:'400px',edge:'right',tab:'Preview'}],
  ['draw-assets-panel',{title:'Assets',x:'40px',y:'500px',w:'220px',h:'320px',edge:'left',tab:'Assets'}],
  ['game-project-panel',{title:'Game project',x:'35px',y:'100px',w:'300px',h:'230px'}],
  ['game-bank-panel',{title:'Tile bank',x:'35px',y:'350px',w:'300px',h:'390px'}],
  ['game-hierarchy-panel',{title:'Project hierarchy',x:'1045px',y:'100px',w:'285px',h:'400px'}],
  ['game-inspector-panel',{title:'Game properties',x:'1045px',y:'100px',w:'330px',h:'620px',edge:'right'}],
  ['game-definitions-panel',{title:'Game definitions',x:'70px',y:'140px',w:'480px',h:'600px',edge:'left'}],
  ['game-notebook-panel',{title:'Game notebook',x:'100px',y:'180px',w:'440px',h:'540px',edge:'left'}],
  ['game-preview-panel',{title:'Design preview',x:'180px',y:'180px',w:'520px',h:'600px',edge:'bottom'}],
  ['game-scene-panel',{title:'World viewer',x:'350px',y:'100px',w:'680px',h:'620px'}],
  ['game-dataset-panel',{title:'Dataset Explorer',x:'35px',y:'100px',w:'480px',h:'500px',edge:'left'}],
  ['game-flowchart-panel',{title:'Flowchart',x:'535px',y:'100px',w:'600px',h:'500px',edge:'bottom'}],
  ['asset-browser-panel',{title:'Assets',x:'60px',y:'100px',w:'440px',h:'620px'}],
  ['sprite-editor-panel',{title:'Sprite & animation',x:'510px',y:'100px',w:'520px',h:'620px'}],
  ['music-audio-panel',{title:'Audio input',x:'40px',y:'80px',w:'360px',h:'240px'}],
  ['music-midi-panel',{title:'MIDI controller',x:'40px',y:'340px',w:'360px',h:'220px'}],
  ['music-transport-panel',{title:'Transport',x:'420px',y:'80px',w:'380px',h:'260px'}],
  ['music-timeline-panel',{title:'Timeline',x:'420px',y:'360px',w:'600px',h:'280px'}],
  ['music-tracks-panel',{title:'Tracks',x:'40px',y:'580px',w:'360px',h:'300px',edge:'left'}],
  ['music-samples-panel',{title:'Samples',x:'420px',y:'660px',w:'300px',h:'280px'}],
  ['music-pads-panel',{title:'Pads',x:'740px',y:'660px',w:'260px',h:'280px'}],
  ['music-clips-panel',{title:'Clips',x:'820px',y:'80px',w:'340px',h:'360px',edge:'right'}],
  ['music-bindings-panel',{title:'Bindings',x:'820px',y:'460px',w:'340px',h:'280px',edge:'right'}],
  ['feature-library',{title:'Atom Library',x:'80px',y:'70px',w:'780px',h:'670px',icon:'grid'}],
  ['feature-capabilities',{title:'Capability Inspector',x:'390px',y:'110px',w:'430px',h:'410px',icon:'info'}],
  ['feature-host',{title:'Feature Host',x:'560px',y:'160px',w:'450px',h:'470px',icon:'tool'}],
  ['notes-capture-panel',{title:'Capture',x:'15%',y:'5%',w:'70%',h:'90%',icon:'note',resizable:true}],
  ['notes-explorer-panel',{title:'Explorer',x:'1%',y:'5%',w:'28%',h:'90%',edge:'left',tab:'Explorer'}],
  ['notes-stats-panel',{title:'Stats',x:'72%',y:'5%',w:'28%',h:'90%',edge:'right',tab:'Stats'}],
  ['task-queue-panel',{title:'Task Queue',x:'72%',y:'5%',w:'320px',h:'460px',edge:'right',tab:'Tasks'}],
  ['apk-export-panel',{title:'Export',x:'68%',y:'10%',w:'300px',h:'400px',edge:'right',tab:'Export'}],
  ['spine-list-panel',{title:'Work Items',x:'1%',y:'5%',w:'55%',h:'50%'}],
  ['spine-detail-panel',{title:'Item Detail',x:'58%',y:'5%',w:'40%',h:'50%'}],
  ['spine-flowchart-panel',{title:'Relationships',x:'1%',y:'57%',w:'97%',h:'40%'}],
  ['spine-search-panel',{title:'Term Search',x:'72%',y:'5%',w:'28%',h:'90%',edge:'right',tab:'Search'}],
  ['dictionary-panel',{title:'Dictionary',x:'0%',y:'5%',w:'28%',h:'90%',edge:'left',tab:'Dictionary'}],
]);
function ensurePanel(id){
  const existing=document.getElementById(id);if(existing&&existing.localName==='base-panel')return existing;
  const def=TOOL_PANEL_DEFS.get(id);if(!def)return null;
  const panel=document.createElement('base-panel');panel.id=id;
  panel.setAttribute('title',def.title);
  if(def.icon)panel.setAttribute('icon',def.icon);
  if(def.edge)panel.setAttribute('edge',def.edge);
  if(def.tab)panel.setAttribute('tab',def.tab);
  if(def.freeLayout)panel.setAttribute('free-layout','');
  if(def.drawCanvas)panel.dataset.drawCanvas='';
  if(def.resizable)panel.setAttribute('resizable','');
  panel.hidden=true;
  panel.style.cssText='--x:'+def.x+';--y:'+def.y+';--w:'+def.w+';--h:'+def.h;
  workspace.insertBefore(panel,workspace.querySelector('.canvas-footer'));
  defaults.set(id,defaultPanelState(panel));
  return panel;
}
function ensureSpacePanels(spaceId){
  const config=configurations.get(spaceId);if(!config)return;
  for(const id of config.tools)ensurePanel(id);
}
// Application-owned sample data; never reads or writes Merchant records.
const sampleForm = $('#atom-sample-form');
function renderAtomSample(label, progress) {
  $('#atom-sample-display').replaceChildren(
    stat(progress, { label: `${label} · sample progress` }),
    measure(progress, { label: `${label} sample progress` }),
    element('div', { className: 'sample-trend' }, [
      element('small', {}, 'Illustrative trend · last point follows progress'),
      sparkline([12, 28, 24, 42, 38, progress], { width: 240, height: 32, label: `${label} sample trend` }),
    ]),
  );
  $('#atom-showcase').summary = { label: 'Try the atoms', icon: 'grid', items: [{ id: 'progress', label, value: progress, format: 'number' }] };
}
sampleForm?.addEventListener('submit', event => {
  event.preventDefault();
  const values = new FormData(sampleForm), label = String(values.get('label')).trim(), progress = Number(values.get('progress'));
  if (!sampleForm.reportValidity()) return;
  if (!label || !Number.isFinite(progress) || progress < 0 || progress > 100) {
    $('#atom-sample-feedback').value = 'Enter a label and progress from 0 to 100.';
    return;
  }
  renderAtomSample(label, progress);
  $('#atom-sample-feedback').value = `Applied ${label}: ${progress} of 100. Sample only; resets on reload.`;
});
if ($('#atom-sample-display')) renderAtomSample('Studio project', 64);
registerIcon('account', 'M13 6a3 3 0 1 1-6 0a3 3 0 0 1 6 0M4 17v-2a6 6 0 0 1 12 0v2Z');
registerIcon('communication', 'M3 3h14v10H8l-5 4V3Zm3 4h8M6 10h5');
registerIcon('wallet', 'M3 5h13v12H3V5Zm0 0V3h11v2M13 9h4v5h-4V9Zm2 2v1');
const profileEditor = createProfileEditor();
const communicationMethods = createCommunicationMethods();
$('#profile-host')?.append(profileEditor);
$('#communications-host')?.append(communicationMethods);
profileEditor.addEventListener('profile-change', event => {
  const name = event.detail.value.name;
  const launcher = $('#account-launcher');
  if (!launcher) return;
  launcher.setAttribute('aria-label', name ? `Open profile for ${name}` : 'Open player profile');
  const initials = launcher.querySelector('.profile-initials');
  initials.textContent = name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  initials.hidden = !name; launcher.querySelector('base-icon').hidden = Boolean(name);
});
const workspaceController = new PanelWorkspace(workspace);
// Host-local demand boundaries. Existing registered panels and content owners stay intact.
let optionalDisposed=false;
function demandMount(ids, label, load, retryLoad, mount) {
  let state='idle', pending=null, owner=null, retried=false;
  function hosts(){return ids.map(id=>document.getElementById(id)).filter(Boolean);}
  function status(next, error, canRetry=false) {
    state=next;
    for(const panel of hosts()){
      panel.dataset.compositionState=next;
      if(next==='pending')panel.setAttribute('aria-busy','true');else panel.removeAttribute('aria-busy');
      if(next==='ready')continue;
      const message=element('p',{role:next==='pending'?'status':'alert'},next==='pending'
        ? 'Loading '+label+'…' : label+' unavailable: '+(error?.message||String(error)));
      const content=element('div',{className:'section-content'},[message]);
      if(next==='error'){
        const action=element('button',{type:'button','data-atom':'button'},canRetry?'Retry loading':'Reload workspace');
        action.addEventListener('click',()=>canRetry?request(true):location.reload());
        content.append(action);
      }
      panel.replaceChildren(content);
    }
  }
  function request(retry=false){
    if(optionalDisposed||state==='ready')return pending;
    if(state==='pending')return pending;
    if(state==='error'&&!retry)return pending;
    if(retry&&retried)return pending;
    if(retry)retried=true;
    status('pending');
    pending=(retry?retryLoad:load)().then(module=>{
      if(optionalDisposed)return;
      for(const panel of hosts())panel.replaceChildren();
      try{
        owner=mount(module);
        status('ready');
      }catch(error){
        // A partial synchronous mount cannot safely be repeated in this host.
        console.error(label+' mount failed:',error);
        status('error',error,false);
      }
    },error=>{
      if(optionalDisposed)return;
      console.error(label+' import failed:',error);
      status('error',error,!retried);
    });
    return pending;
  }
  return {ids,request,dispose(){owner?.dispose();owner=null;}};
}
const featureDemand=demandMount(['feature-library','feature-capabilities','feature-host'],'Library / Features',
  ()=>import('./feature-workspace.js?v=config-merge-1'),
  ()=>import('./feature-workspace.js?v=config-merge-1-retry'),
  ({mountFeatureWorkspace})=>mountFeatureWorkspace({
    workspace,configurationSource,libraryPanel:$('#feature-library'),capabilityPanel:$('#feature-capabilities'),
    featuresPanel:$('#feature-host'),
    onPanelsChanged:()=>{workspaceController.layout();refreshPanelList();refreshLaunchers();save();}
  }));
let gameWorkspace=null,stopResearch=null,gameDisposed=false;
// Shared asset infrastructure: lazy-init on first demand from Draw, Game or standalone Assets.
let artworkRepository=null, assetTools=null;
function ensureAssets(){
  if(artworkRepository)return;
  const {AssetRepository}=/** @type {any} */(ensureAssets._modules||(()=>{throw Error('Asset modules not loaded')})());
  const {mountAssetTools}=ensureAssets._modules;
  artworkRepository=new AssetRepository();
  ensurePanel('asset-browser-panel');ensurePanel('sprite-editor-panel');
  assetTools=mountAssetTools({browserPanel:$('#asset-browser-panel'),editorPanel:$('#sprite-editor-panel'),repository:artworkRepository,onReference:(reference,asset)=>{
    const source=gameWorkspace?.source,target=source?.snapshot;
    if(!target?.project)throw Error('Open a game project to link this asset. Copyable stable reference: '+JSON.stringify(reference));
    const record={id:source.newId(),kind:'asset',name:asset.name.slice(0,120),description:asset.original.provenance,references:[],properties:{assetRef:reference,mediaType:asset.original.mime}};
    if(!source.edit(target,{type:'record',record}))throw Error(source.snapshot.message);
    return 'Pinned asset reference saved in project '+target.project.name+'. Later asset edits will not retarget it.';
  }});
}
let assetModulesLoaded=null;
function loadAssetModules(){
  if(assetModulesLoaded)return assetModulesLoaded;
  assetModulesLoaded=Promise.all([
    import('./platform/assets.js'),
    import('./tools/assets/asset-browser.js'),
  ]).then(([assets,browser])=>{
    ensureAssets._modules={AssetRepository:assets.AssetRepository,mountAssetTools:browser.mountAssetTools};
  });
  return assetModulesLoaded;
}
workspace.addEventListener('asset-reference-open',event=>{
  loadAssetModules().then(()=>{ensureAssets();assetTools.openReference(event.detail.reference);}).catch(error=>{$('#announcement').textContent='Artwork could not open: '+error.message;});
});
// Draw host state: read from localStorage before Draw loads, preserved in snapshots.
let drawTools=null,drawReference=null,drawCanvases=[],drawRestoring=false,drawCanvasLayoutVersion=0;
const savedDrawCanvasLayouts=new Map();
const drawPanelIds=['draw-canvas-panel','draw-tools-panel','draw-color-panel','draw-layers-panel','draw-animation-panel','draw-preview-panel','draw-assets-panel','draw-canvases-panel','draw-selection-panel'];
const drawDemand=demandMount(drawPanelIds,'Draw',
  ()=>Promise.all([import('./tools/draw/draw-tools.js'),loadAssetModules()]).then(([m])=>m),
  ()=>Promise.all([import('./tools/draw/draw-tools.js?v=mount-retry'),loadAssetModules()]).then(([m])=>m),
  ({mountDrawTools})=>{
    ensureAssets();
    drawTools=mountDrawTools({canvasPanel:$('#draw-canvas-panel'),toolsPanel:$('#draw-tools-panel'),colorPanel:$('#draw-color-panel'),layersPanel:$('#draw-layers-panel'),animationPanel:$('#draw-animation-panel'),previewPanel:$('#draw-preview-panel'),assetsPanel:$('#draw-assets-panel'),canvasesPanel:$('#draw-canvases-panel'),selectionPanel:$('#draw-selection-panel'),repository:artworkRepository,createCanvasPanel:createDrawCanvasPanel,onCanvasResize:resizeDrawCanvasPanel,onCanvasesChange:rows=>{if(!drawRestoring){drawCanvases=rows;save();}},onOpen:reference=>{if(drawRestoring)return;drawReference=reference;save();},onReference:(reference,asset)=>{
      const source=gameWorkspace?.source,target=source?.snapshot;
      if(!target?.project)throw Error('Open a game project to link this asset. Copyable stable reference: '+JSON.stringify(reference));
      const record={id:source.newId(),kind:'asset',name:asset.name.slice(0,120),description:asset.original.provenance,references:[],properties:{assetRef:reference,mediaType:asset.original.mime}};
      if(!source.edit(target,{type:'record',record}))throw Error(source.snapshot.message);
      return 'Pinned asset reference saved in project '+target.project.name+'.';
    }});
    // Restore saved artwork after mount.
    const selected=drawReference,windows=drawCanvases.length?[...drawCanvases]:selected?[{panelId:'draw-canvas-panel',reference:selected}]:[];
    drawRestoring=true;
    (async()=>{
      try{for(const row of windows)try{await drawTools.openReference(row.reference,{reveal:false});}catch(error){$('#announcement').textContent='Saved artwork could not reopen: '+error.message;}}
      finally{drawRestoring=false;drawCanvasLayoutVersion=1;}
      if(selected)try{await drawTools.openReference(selected,{reveal:false});}catch{}
      try{workspaceController.attachFlyout($('#draw-animation-panel'),$('#draw-canvas-panel'),{edge:'bottom',direction:'outward',depth:140,span:{unit:'px',value:500}});}catch(e){console.warn('Animation flyout attach:',e);}
      refreshPanelList();refreshLaunchers();
    })();
    return {dispose(){drawTools?.dispose();drawTools=null;}};
  });
function resizeDrawCanvasPanel(panel,artwork){
  const availableWidth=Math.max(1,workspace.clientWidth-72),bar=Number.parseFloat(workspace.style.getPropertyValue('--panel-bar-height'))||40;
  const header=Math.max(26,panel.clientHeight-(panel.layoutContext?.height??panel.clientHeight-26));
  const scale=Math.max(.1,Math.min(20,360/artwork.width,360/artwork.height,availableWidth/artwork.width,Math.max(1,workspace.clientHeight-bar-72-header)/artwork.height));
  panel.style.setProperty('--w',Math.round(artwork.width*scale)+'px');panel.style.setProperty('--h',(Math.round(artwork.height*scale)+header)+'px');
  defaults.set(panel.id,defaultPanelState(panel));workspaceController.layout();adoptBaselinePanel(panel.id);save();
}
// Other sprite windows in workspace pixels. Skips windows the user closed; other configurations only hide them.
function otherDrawCanvasRects(panel){
  const shown=configurations.get(activeConfiguration).tools,size={'--x':workspace.clientWidth,'--w':workspace.clientWidth,'--y':workspace.clientHeight,'--h':workspace.clientHeight};
  const px=(node,token)=>{const value=node.style.getPropertyValue(token),number=Number.parseFloat(value)||0;return value.trim().endsWith('%')?number*size[token]/100:number;};
  return [...workspace.querySelectorAll('base-panel[data-draw-canvas]')].filter(node=>node!==panel&&node.querySelector('.draw-surface')&&!(node.hidden&&shown.includes(node.id)))
    .map(node=>({x:px(node,'--x'),y:px(node,'--y'),width:px(node,'--w'),height:px(node,'--h')}));
}
// Application housing only; each document retains its own existing draft/editor.
function createDrawCanvasPanel({reference,document:artwork,index}){
  const saved=drawCanvases.find(row=>row.reference.assetId===reference.assetId&&row.reference.versionId===reference.versionId);
  let panel=index===0?$('#draw-canvas-panel'):null;
  if(!panel){panel=document.createElement('base-panel');panel.id=saved?.panelId&&saved.panelId!=='draw-canvas-panel'?saved.panelId:'draw-canvas-'+crypto.randomUUID();workspace.insertBefore(panel,workspace.querySelector('.canvas-footer'));}
  panel.dataset.drawCanvas='';panel.removeAttribute('data-draw-fit');panel.setAttribute('free-layout','');panel.setAttribute('title',artwork.name+' · '+artwork.width+'×'+artwork.height);
  const wsWidth=workspace.clientWidth,wsHeight=workspace.clientHeight;
  const availableWidth=Math.max(1,wsWidth-72),bar=Number.parseFloat(workspace.style.getPropertyValue('--panel-bar-height'))||40;
  const availableHeight=Math.max(1,wsHeight-bar-72),header=26;
  const maxDim=Math.min(availableWidth*0.44,availableHeight*0.82);
  const scale=Math.max(.1,Math.min(28,maxDim/artwork.width,maxDim/artwork.height,availableWidth/artwork.width,Math.max(1,availableHeight-header)/artwork.height));
  // Canvases share the Canvas area of Draw's shipped layout, so they never open over the tool panels.
  const area=CONFIGURATION_LAYOUTS.draw.panels['draw-canvas-panel'],top=bar+24;
  const region={x:Math.round(wsWidth*area.x/100),y:top,width:Math.round(wsWidth*area.w/100),height:Math.max(1,Math.round(wsHeight*(area.y+area.h)/100)-top)};
  const {x,y,width,height}=placeInRegion(region,{width:artwork.width*scale,height:artwork.height*scale,chrome:header},otherDrawCanvasRects(panel),{gap:40});
  for(const [token,value]of Object.entries({'--x':x,'--y':y,'--w':width,'--h':height}))panel.style.setProperty(token,value+'px');
  defaults.set(panel.id,defaultPanelState(panel));
  configurationToolIds.add(panel.id);const draw=configurations.get('draw');if(!draw.tools.includes(panel.id))draw.tools.push(panel.id);
  const current=configurations.get(activeConfiguration);if(activeConfiguration.startsWith('custom-')&&current.sourceId==='draw-studio'&&!current.tools.includes(panel.id)){current.tools.push(panel.id);customConfigurations.get(activeConfiguration).tools=[...current.tools];}
  panel.hidden=!current.tools.includes(panel.id);
  const stored=savedDrawCanvasLayouts.get(panel.id);
  if(drawCanvasLayoutVersion===1&&stored&&saved)try{
    const restoredWidth=Math.min(Number.parseFloat(stored.w)||width,availableWidth,Math.max(1,availableHeight-header)*artwork.width/artwork.height);
    workspaceController.applyLayout({...workspaceController.snapshot(),panels:[{...stored,hidden:panel.hidden,w:restoredWidth+'px',h:(restoredWidth*artwork.height/artwork.width+header)+'px'}]});
  }catch{}
  adoptBaselinePanel(panel.id);
  return panel;
}
const gamePanelIds=['game-project-panel','game-bank-panel','game-scene-panel','game-hierarchy-panel','game-inspector-panel','game-definitions-panel','game-notebook-panel','game-preview-panel','game-dataset-panel','game-flowchart-panel'];
const gameDemand=demandMount(gamePanelIds,'Game Developer',
  ()=>Promise.all([import('./tools/game/game-workspace.js'),loadAssetModules()]).then(([m])=>m),
  ()=>Promise.all([import('./tools/game/game-workspace.js?v=mount-retry'),loadAssetModules()]).then(([m])=>m),
  ({mountGameWorkspace})=>{
    ensureAssets();
    if(gameDisposed)return null;
    const game=gameWorkspace=mountGameWorkspace({assetRepository:artworkRepository,projectPanel:$('#game-project-panel'),bankPanel:$('#game-bank-panel'),scenePanel:$('#game-scene-panel'),hierarchyPanel:$('#game-hierarchy-panel'),inspectorPanel:$('#game-inspector-panel'),definitionsPanel:$('#game-definitions-panel'),notebookPanel:$('#game-notebook-panel'),previewPanel:$('#game-preview-panel')});
    import('./tools/game/game-research-panels.js').then(({mountGameResearchPanels})=>{
      if(gameDisposed)return;
      stopResearch=mountGameResearchPanels({datasetPanel:$('#game-dataset-panel'),flowchartPanel:$('#game-flowchart-panel'),source:game.source});
    }).catch(error=>{
      console.error('Research tools failed:',error);
      for(const id of ['game-dataset-panel','game-flowchart-panel'])
        $('#'+id).replaceChildren(element('p',{role:'alert'},'Research tools unavailable: '+error.message));
    });
    return {dispose(){gameDisposed=true;stopResearch?.();gameWorkspace?.dispose();gameWorkspace=null;}};
  });
const assetDemand=demandMount(['asset-browser-panel','sprite-editor-panel'],'Assets',
  ()=>loadAssetModules(),
  ()=>loadAssetModules(),
  ()=>{ensureAssets();return {dispose(){assetTools?.dispose();artworkRepository?.dispose().catch(()=>{});assetTools=null;artworkRepository=null;}};}
);
const musicMounts={audio:'music-audio-panel',midi:'music-midi-panel',transport:'music-transport-panel',timeline:'music-timeline-panel',tracks:'music-tracks-panel',samples:'music-samples-panel',pads:'music-pads-panel',clips:'music-clips-panel',bindings:'music-bindings-panel'};
const musicDemand=demandMount(Object.values(musicMounts),'Music',
  ()=>import('./tools/music/studio.js'),
  ()=>import('./tools/music/studio.js?v=mount-retry'),
  ({createStudio})=>{
    const studio=createStudio();
    for(const [key,id] of Object.entries(musicMounts))$('#'+id).append(studio.sections[key]);
    return studio;
  });
const notesMounts={capture:'notes-capture-panel',explorer:'notes-explorer-panel',stats:'notes-stats-panel'};
const notesDemand=demandMount(Object.values(notesMounts),'Notes',
  ()=>import('./tools/notes/notes-studio.js'),
  ()=>import('./tools/notes/notes-studio.js?v=mount-retry'),
  ({createNotesStudio})=>{
    const studio=createNotesStudio({activeSpaceKey:activeConfiguration||'notes'});
    if(studio.widget)$('#notes-capture-panel').append(studio.widget);
    $('#notes-explorer-panel').append(studio.sections.explorer);
    $('#notes-stats-panel').append(studio.sections.stats);
    studio.init().then(()=>{
      if(studio.widget)$('#notes-capture-panel').replaceChildren(studio.widget);
      $('#notes-capture-panel').summary=studio.summary;
    }).catch(e=>console.error('[notes-studio]',e));
    return studio;
  });
let taskQueueAdapter = null;
const taskQueueDemand=demandMount(['task-queue-panel'],'Task Queue',
  ()=>import('./tools/task-queue-tool.js'),
  ()=>import('./tools/task-queue-tool.js?v=mount-retry'),
  ({createTaskQueueTool})=>{
    const tool=createTaskQueueTool();
    $('#task-queue-panel').append(tool.node);
    taskQueueAdapter=tool.adapter;
    return tool;
  });
const apkExportDemand=demandMount(['apk-export-panel'],'Export',
  ()=>import('./tools/apk-export-tool.js'),
  ()=>import('./tools/apk-export-tool.js?v=mount-retry'),
  ({createAPKExportTool})=>{
    const tool=createAPKExportTool({workspaceHost});
    $('#apk-export-panel').append(tool.node);
    return tool;
  });
const spineViewPanelIds=['spine-list-panel','spine-detail-panel','spine-flowchart-panel','spine-search-panel','dictionary-panel'];
const spineViewDemand=demandMount(spineViewPanelIds,'Spine View',
  ()=>Promise.all([import('./tools/spine-view/spine-studio.js'),import('./tools/spine-view/dictionary-panel.js')]),
  ()=>Promise.all([import('./tools/spine-view/spine-studio.js?v=mount-retry'),import('./tools/spine-view/dictionary-panel.js?v=mount-retry')]),
  ([{createSpineStudio},{createDictionaryPanel}])=>{
    const studio=createSpineStudio();
    fetch('data/spine.md').then(r=>{if(!r.ok)throw new Error('SPINE.md '+r.status);return r.text();}).then(text=>studio.init(text)).then(()=>{
      if(studio.sections.list)$('#spine-list-panel').append(studio.sections.list);
      if(studio.sections.detail)$('#spine-detail-panel').append(studio.sections.detail);
      if(studio.sections.flowchart)$('#spine-flowchart-panel').append(studio.sections.flowchart);
      if(studio.sections.search)$('#spine-search-panel').append(studio.sections.search);
    }).catch(e=>console.error('[spine-view]',e));
    fetch('data/dictionary.json').then(r=>{if(!r.ok)throw new Error('dictionary '+r.status);return r.json();}).then(data=>{
      const dict=createDictionaryPanel(data.terms||data);
      if(dict.section)$('#dictionary-panel').append(dict.section);
      studio._dictionary=dict;
    }).catch(e=>console.error('[dictionary]',e));
    return studio;
  });
const optionalMounts=[featureDemand,drawDemand,gameDemand,assetDemand,musicDemand,notesDemand,taskQueueDemand,apkExportDemand,spineViewDemand];
const barExportBtn=$('#bar-export-apk');
if(barExportBtn)barExportBtn.addEventListener('click',async()=>{
  barExportBtn.disabled=true;
  try{
    const {exportSpaceZip}=await import('./tools/browser-export.js');
    const space=workspaceHost.activeSpace();
    const spaces=workspaceHost.listSpaces();
    const name=spaces.find(s=>s.id===space)?.name||space;
    await exportSpaceZip(space,name,workspaceHost.toolsForSpace,msg=>{barExportBtn.title=msg;});
    barExportBtn.title='Export to APK';
  }catch(err){barExportBtn.title='Export failed: '+err.message;console.error('[APK Export]',err);}
  finally{barExportBtn.disabled=false;}
});
function requestOptionalPanel(id){
  optionalMounts.find(mount=>mount.ids.includes(id))?.request();
}
function requestOptionalConfiguration(){
  const tools=configurations.get(activeConfiguration).tools;
  for(const mount of optionalMounts){
    if(mount.ids.some(id=>tools.includes(id)||$('#'+id)&&!$('#'+id).hidden))mount.request();
  }
}
const panelSettingsView=workspaceSettings(workspaceController,workspace);
$('#inspector .section-content')?.prepend(panelSettingsView);
workspace.addEventListener('workspace-settings-change',()=>save());
const functionView=userFunctionArea();$('#user-functions-host')?.append(functionView);
const panels = () => workspaceController.panels;
const repository = createLocalRepository();
function defaultPanelState(panel) {
  return { hidden:panel.hidden, w:panel.style.getPropertyValue('--w'),h:panel.style.getPropertyValue('--h'),flyoutWidth:panel.style.getPropertyValue('--flyout-width'),flyoutHeight:panel.style.getPropertyValue('--flyout-height'), x: panel.style.getPropertyValue('--x'), y: panel.style.getPropertyValue('--y'), edge: panel.getAttribute('edge'), placement: panel.getAttribute('placement'), barAlign: panel.getAttribute('bar-align'), barOrder: panel.getAttribute('bar-order'), freeLayout: panel.hasAttribute('free-layout') };
}
const defaults = new Map(panels().map(panel => [panel.id, defaultPanelState(panel)]));
for(const [id,def] of TOOL_PANEL_DEFS){
  if(!defaults.has(id))defaults.set(id,{hidden:true,w:def.w||'',h:def.h||'',flyoutWidth:'',flyoutHeight:'',x:def.x||'',y:def.y||'',edge:def.edge||null,placement:null,barAlign:null,barOrder:null,freeLayout:Boolean(def.freeLayout)});
}
let monetizationPanel, tokenPacks;
function ensureMonetizationPanel() {
  if (monetizationPanel) return monetizationPanel;
  tokenPacks = createTokenPacks({ catalog: EXAMPLE_MONETIZATION_CATALOG });
  monetizationPanel = document.createElement('base-panel');
  monetizationPanel.id = 'monetization-panel';
  monetizationPanel.setAttribute('title', 'Tokens & packs / preview');
  monetizationPanel.setAttribute('icon', 'wallet');
  monetizationPanel.setAttribute('edge', 'right');
  monetizationPanel.setAttribute('tab', 'Tokens & packs');
  monetizationPanel.style.cssText = '--x:80px;--y:90px;--w:400px;--h:560px;--flyout-size:400px';
  monetizationPanel.hidden = true;
  const content = document.createElement('div'); content.className = 'section-content personal-content';
  content.append(tokenPacks); monetizationPanel.append(content);
  workspace.insertBefore(monetizationPanel, workspace.querySelector('.canvas-footer'));
  defaults.set(monetizationPanel.id, defaultPanelState(monetizationPanel));
  // Created on demand, after the configuration layout was applied: take its saved placement now.
  const stored = savedLayouts.get(activeConfiguration)?.panels.find(panel => panel.id === monetizationPanel.id);
  if (stored) try { workspaceController.applyLayout({...workspaceController.snapshot(), panels: [{...stored, hidden: true, open: false}]}); } catch {}
  return monetizationPanel;
}
function configureMonetizationPreview(enabled) {
  if (enabled) ensureMonetizationPanel();
  tokenPacks?.configure({ enabled });
  if (monetizationPanel) monetizationPanel.hidden = !enabled;
  $('#wallet-launcher').hidden = !enabled;
  $('#bar-personal').style.setProperty('--bar-preferred-width', enabled ? '144px' : '104px');
  workspaceController.layout(); refreshPanelList(); refreshLaunchers();
  // A global opt-in, not a layout edit.
  if (monetizationPanel) adoptBaselinePanel(monetizationPanel.id);
}
const data = new DataChannel({ sales: 2840, orders: 24, visitors: 128 });
const revenueHistory = [];
let counter = 0;
let restoring = true;
// Base-host arrangement preferences; not a second workspace or feature registry.
const configurationSelect = $('#workspace-configuration');
const singleSpaceId = workspace.dataset.singleSpace || null;
// Host-owned references to existing tools; presentation is not authorization.
// Configurations (spaces) and tools are driven by the registry.
const toolRegistry = new Registry(TOOL_ENTRIES);
const spaceRegistry = new Registry(SPACE_ENTRIES);
if (singleSpaceId) {
  configurationSelect.disabled = true;
} else {
  for (const space of spaceRegistry.list().sort((a, b) => a.order - b.order)) {
    const option = document.createElement('option');
    option.value = space.id;
    option.textContent = space.name;
    configurationSelect.append(option);
  }
}
// Bars are workspace-global; per-space bars are a future capability.
const TOOL_CONFIGURATION_BARS = Object.freeze(['bar-brand', 'bar-live', 'bar-clock', 'bar-navigation', 'bar-personal', 'bar-controls']);
const CONFIGURATION_LAYOUTS = Object.freeze(Object.fromEntries(
  spaceRegistry.list().map(space => [space.id, space.layout])
));
const configurations = new Map(
  spaceRegistry.list().map(space => [space.id, {tools: [...space.tools], sourceId: space.sourceId}])
);
const configurationIds = new Set(configurations.keys());
const customConfigurations = new Map();
const configurationName = $('#configuration-name');
const configurationFeedback = $('#configuration-feedback');
const configurationToolIds = new Set(toolRegistry.ids());
// Layouts: each configuration runs its shipped default until the user explicitly saves one.
// Unsaved changes last for this session only, so updated defaults are never shadowed by an autosave.
const savedLayouts = new Map();
const workingLayouts = new Map();
let layoutBaseline = null;
const SHELL_PANEL_IDS = new Set(['inspector','activity','help','tray','account-panel','communications-panel','user-functions','monetization-panel']);
const isShellPanel = id => id.startsWith('bar-') || SHELL_PANEL_IDS.has(id);
const ignoredForLayout = id => document.getElementById(id)?.dataset.custom === 'true';
let activeConfiguration = singleSpaceId || 'default';
const configurationSource = new DataChannel({id:'default',sourceId:'base-demo'});
function publishConfigurationContext(){
  drawTools?.closeSurfaces();
  configurationSource.update({id:activeConfiguration,sourceId:configurations.get(activeConfiguration).sourceId});
}
function addConfiguration(id,label,sourceId,tools){
  if(!/^custom-[a-f0-9-]{36}$/.test(id)||configurationIds.has(id)||typeof label!=='string'||!label.trim()||label.length>60||customConfigurations.size>=20||!['base-demo','kit-catalog','local-features','game-project','music-studio','draw-studio','notes-studio','spine-data'].includes(sourceId))throw new TypeError('Invalid configuration reference');
  const toolList=Array.isArray(tools)?tools.filter(t=>configurationToolIds.has(t)):[...configurations.get(activeConfiguration).tools];
  const record={label:label.trim(),sourceId,tools:toolList};
  customConfigurations.set(id,record); configurations.set(id,{tools:toolList,sourceId});configurationIds.add(id);
  const option=document.createElement('option');option.value=id;option.textContent=record.label;configurationSelect.append(option);
}
const configurationToolsHost=$('#configuration-tools');
function refreshToolMembership(){
  const isCustom=customConfigurations.has(activeConfiguration);
  configurationToolsHost.hidden=!isCustom&&!configurationToolIds.size;
  const config=configurations.get(activeConfiguration);
  const tools=new Set(config?config.tools:[]);
  configurationToolsHost.querySelectorAll('.tool-toggle').forEach(el=>el.remove());
  for(const toolId of configurationToolIds){
    const panel=document.getElementById(toolId);
    const def=TOOL_PANEL_DEFS.get(toolId);
    if(!panel&&!def)continue;
    const label=document.createElement('label');label.className='setting tool-toggle';
    label.textContent=(panel?panel.getAttribute('title'):def?.title)||toolId;
    const toggle=document.createElement('input');toggle.type='checkbox';toggle.dataset.atom='toggle';
    toggle.dataset.toolId=toolId;toggle.checked=tools.has(toolId);toggle.disabled=!isCustom;
    toggle.addEventListener('change',()=>{
      if(!customConfigurations.has(activeConfiguration))return;
      const cfg=configurations.get(activeConfiguration);
      const record=customConfigurations.get(activeConfiguration);
      if(toggle.checked){if(!cfg.tools.includes(toolId)){cfg.tools.push(toolId);record.tools=cfg.tools.slice();}}
      else{cfg.tools=cfg.tools.filter(t=>t!==toolId);record.tools=cfg.tools.slice();}
      const p=toggle.checked?ensurePanel(toolId)||document.getElementById(toolId):document.getElementById(toolId);
      if(p){p.hidden=!toggle.checked;if(toggle.checked){p.removeAttribute('minimized');if(!p.getAttribute('edge'))p.setAttribute('open','');}}
      if(toggle.checked)requestOptionalPanel(toolId);
      // Membership is its own setting; it does not count as an unsaved layout change.
      const stored=savedLayouts.get(activeConfiguration),state=stored?.panels.find(panel=>panel.id===toolId);if(state)state.hidden=!toggle.checked;
      adoptBaselinePanel(toolId);
      refreshPanelList();refreshLaunchers();save();
    });
    label.prepend(toggle);configurationToolsHost.append(label);
  }
}
configurationSource.subscribe(context=>{const el=$('#configuration-source');if(el)el.textContent=context.sourceId;});
function membershipFor(id){return {tools:configurations.get(id).tools,toolIds:configurationToolIds,isShell:isShellPanel};}
function defaultLayoutFor(id){
  const current=workspaceController.snapshot(),notes=current.panels.filter(state=>document.getElementById(state.id)?.dataset.custom==='true');
  let layout=defaultConfigurationLayout({defaults,...membershipFor(id),workspace:workspacePreferences(workspaceController.options),extraPanels:notes});
  const preset=CONFIGURATION_LAYOUTS[id];
  if(preset){
    layout=applyLayoutPreset(layout,preset,{bars:TOOL_CONFIGURATION_BARS,hasTools:configurations.get(id).tools.length>0});
    const drawPanel=$('#draw-canvas-panel');
    const own=drawPanel?.querySelector('.draw-surface')?defaults.get('draw-canvas-panel'):null;
    if(own)layout={...layout,panels:layout.panels.map(panel=>panel.id==='draw-canvas-panel'?{...panel,x:own.x,y:own.y,w:own.w,h:own.h}:panel)};
  }
  return layout;
}
function referenceLayoutFor(id){
  const fallback=defaultLayoutFor(id),saved=savedLayouts.get(id);
  const layout=saved?withMissingPanels({...saved,workspace:fallback.workspace},fallback):fallback;
  const target=applyMembership(layout,membershipFor(id));
  // The preview is a global opt-in, not a configuration-owned permission.
  for(const panel of target.panels)if(panel.id==='monetization-panel'&&!$('#monetization-preview').checked)panel.hidden=true;
  return target;
}
/** Apply a configuration's saved layout, or its default, and make it the comparison baseline. */
function applyReferenceLayout(id){
  workspaceController.applyLayout(referenceLayoutFor(id));
  layoutBaseline=workspaceController.snapshot();
}
function adoptBaselinePanel(id){
  if(!layoutBaseline)return;
  const state=workspaceController.snapshot().panels.find(panel=>panel.id===id);if(!state)return;
  layoutBaseline={...layoutBaseline,panels:[...layoutBaseline.panels.filter(panel=>panel.id!==id),state]};
  refreshLayoutStatus();
}
let resetArmed=false;
workspace.addEventListener('workspace-settings-change',()=>{if(layoutBaseline)refreshLayoutStatus();});
function currentLayoutStatus(){
  return layoutStatus({changed:layoutChanged(workspaceController.snapshot(),layoutBaseline,ignoredForLayout),saved:savedLayouts.has(activeConfiguration)});
}
function refreshLayoutStatus(){
  const status=currentLayoutStatus(),label={default:'Default',saved:'Saved',changed:'Changed'}[status];
  const output=$('#layout-state');output.textContent=label;output.dataset.state=status;
  output.title={default:'Running this configuration\'s default layout',saved:'Running your saved layout',changed:'Layout has unsaved changes'}[status];
  $('#layout-save').disabled=status!=='changed';
  if(resetArmed&&status==='default'){resetArmed=false;}
  $('#reset').textContent=resetArmed?'Confirm reset':'↺';
  $('#reset').disabled=status==='default';
  return status;
}
let customAccent = null;
let demoPaused = false;
let demoTimer;
let clockTimer;

function snapshot() {
  return {
    version: 2,
    workspaceRevision: 1,
    configuration: activeConfiguration,
    drawReference,
    drawCanvases:drawTools?.canvases??drawCanvases,
    drawCanvasLayoutVersion,
    layoutRevision: 1,
    savedLayouts: Object.fromEntries(savedLayouts),
    customConfigurations: Array.from(customConfigurations,([id,record])=>({id,label:record.label,sourceId:record.sourceId,tools:record.tools||[]})),
    note: $('#note').value,
    theme: $('#theme').value,
    density: $('#density').value,
    grid: $('#grid').checked,
    accent: customAccent,
    accentRevision: 1,
    motion: $('#motion').checked,
    headerNote: $('#header-note').value,
    demoPaused,
    tileSize: $('#tile-size').value,
    workspace:workspacePreferences(workspaceController.options),
    monetizationPreview: $('#monetization-preview').checked,
    // Only notes autosave their panels; configuration layouts persist through explicit Save layout.
    panels: panels().filter(panel => panel.dataset.custom === 'true').map(panel => ({
      id: panel.id, title: panel.getAttribute('title'), edge: panel.getAttribute('edge'),
      placement: panel.getAttribute('placement'), barAlign: panel.getAttribute('bar-align'), barOrder: Number(panel.getAttribute('bar-order')) || 0,
      open: panel.hasAttribute('open'), hidden: panel.hidden,
      minimized: panel.hasAttribute('minimized'),freeLayout:panel.hasAttribute('free-layout'),
      w:panel.style.getPropertyValue('--w'),h:panel.style.getPropertyValue('--h'),flyoutWidth:panel.style.getPropertyValue('--flyout-width'),flyoutHeight:panel.style.getPropertyValue('--flyout-height'),
      x: panel.style.getPropertyValue('--x'), y: panel.style.getPropertyValue('--y'),
      custom: panel.dataset.custom === 'true',
      text: panel.dataset.custom === 'true' ? panel.querySelector('textarea')?.value : undefined,
    })),
  };
}
function save() {
  if (restoring || drawRestoring) return;
  const { error } = repository.write(snapshot());
  $('#save-status').textContent = error ? 'Storage unavailable — not saved' : 'Saved on this device';
}
// Only arrangement state changes. Mounted content and existing source ownership stay intact.
function switchConfiguration(next) {
  if (!configurationIds.has(next) || next === activeConfiguration || restoring) {
    configurationSelect.value = activeConfiguration; return;
  }
  let previous, previousBaseline = layoutBaseline, applying = false;
  restoring = true;
  try {
    previous = workspaceController.snapshot();
    const working = workingLayouts.get(next);
    applying = true;
    ensureSpacePanels(next);
    applyReferenceLayout(next);
    // This session's arrangement (unsaved changes, open flyouts) comes back on top of the reference baseline.
    if (working) workspaceController.applyLayout(applyMembership(withMissingPanels(working, layoutBaseline), membershipFor(next)));
    workingLayouts.set(activeConfiguration, previous);
    workingLayouts.delete(next);
    activeConfiguration = next;
  } catch (error) {
    let rollbackFailed = false;
    if (applying && previous) try { workspaceController.applyLayout(previous); layoutBaseline = previousBaseline; } catch (rollbackError) {
      rollbackFailed = true;
      console.error('Configuration layout rollback failed:', rollbackError);
    }
    console.error('Configuration switch failed:', error);
    $('#announcement').textContent = rollbackFailed
      ? 'Unable to restore the previous layout. Reload before editing the arrangement.'
      : 'Unable to switch configuration. Previous selection retained.';
    configurationSelect.value = activeConfiguration;
    return;
  } finally { restoring = false; }
  resetArmed = false;
  configurationSelect.value = activeConfiguration;
  publishConfigurationContext();
  requestOptionalConfiguration();
  refreshPanelList(); refreshLaunchers(); refreshToolMembership(); refreshLayoutStatus(); save();
  $('#announcement').textContent = 'Configuration: ' + configurationSelect.selectedOptions[0].textContent;
}
// --- Workspace command host interface (WAPI) ---
let workspaceRevision = 1;
const workspaceHost = {
  hasSpace: id => configurationIds.has(id),
  activeSpace: () => activeConfiguration,
  isRestoring: () => restoring,
  revision: () => workspaceRevision,
  layoutStatus: () => currentLayoutStatus(),
  hasSavedLayout: () => savedLayouts.has(activeConfiguration),
  persistenceStatus: () => !$('#save-status').textContent.includes('unavailable'),
  listSpaces: () => [...configurations].map(([id, cfg]) => ({
    id, name: configurationSelect.querySelector(`[value="${id}"]`)?.textContent || id,
    isCustom: customConfigurations.has(id), toolCount: cfg.tools?.length || 0,
  })),
  toolsForSpace(id) {
    const cfg = configurations.get(id);
    if (!cfg) return [];
    return cfg.tools.map(tid => toolRegistry.get(tid)).filter(Boolean);
  },
  taskQueue() { taskQueueDemand.request(); return taskQueueAdapter; },
  applySwitch(id) { switchConfiguration(id); workspaceRevision++; },
  applySave() {
    const layout = workspaceController.snapshot();
    savedLayouts.set(activeConfiguration, {...layout, panels: layout.panels.filter(panel => !ignoredForLayout(panel.id))});
    workingLayouts.delete(activeConfiguration);
    layoutBaseline = layout; resetArmed = false;
    refreshLayoutStatus(); save();
    workspaceRevision++;
  },
  applyReset() {
    restoring = true;
    try {
      savedLayouts.delete(activeConfiguration);
      workingLayouts.delete(activeConfiguration);
      applyReferenceLayout(activeConfiguration);
    } finally { restoring = false; }
    requestOptionalConfiguration();
    refreshPanelList(); refreshLaunchers(); refreshLayoutStatus(); save();
    workspaceRevision++;
  },
};
configurationSelect.addEventListener('change', () => {
  if (singleSpaceId) { configurationSelect.value = singleSpaceId; return; }
  const r = switchSpace(workspaceHost, configurationSelect.value);
  if (r.status !== OUTCOMES.APPLIED) configurationSelect.value = activeConfiguration;
});
$('#configuration-create').addEventListener('click',()=>{
  if(restoring)return;
  try{
    const id='custom-'+crypto.randomUUID();
    addConfiguration(id,configurationName.value,configurations.get(activeConfiguration).sourceId);
    switchConfiguration(id);
    if(activeConfiguration!==id){customConfigurations.delete(id);configurations.delete(id);configurationIds.delete(id);[...configurationSelect.options].find(option=>option.value===id)?.remove();throw Error('Configuration could not be applied.');}
    configurationName.value='';configurationFeedback.textContent='Configuration created with the default layout. Arrange it, then Save layout.';
  }catch(error){configurationFeedback.textContent=error.message;}
});
$('#configuration-rename').addEventListener('click',()=>{
  const record=customConfigurations.get(activeConfiguration),label=configurationName.value.trim();
  if(!record||!label||label.length>60){configurationFeedback.textContent='Select a custom configuration and enter a name.';return;}
  record.label=label;configurationSelect.selectedOptions[0].textContent=label;
  configurationName.value='';save();configurationFeedback.textContent='Configuration renamed.';
});

function refreshLaunchers() {
  for (const button of workspace.querySelectorAll('[aria-controls][data-open]')) {
    const target = document.getElementById(button.dataset.open);
    button.setAttribute('aria-expanded', String(Boolean(target && !target.hidden && !target.hasAttribute('minimized') && (!target.hasAttribute('edge') || target.hasAttribute('open')))));
  }
}
function refreshPanelList() {
  const buttons = panels().filter(panel => panel.id !== 'tray' && (panel.id !== 'monetization-panel' || $('#monetization-preview').checked)).map(panel => {
    const button = document.createElement('button');
    button.dataset.atom = 'button';
    button.type = 'button';
    button.textContent = panel.getAttribute('title');
    button.addEventListener('click', () => openPanel(panel.id));
    return button;
  });
  $('#panel-list').replaceChildren(...buttons);
}
function createPanel(id, title) {
  const panel = document.createElement('base-panel');
  panel.id = id || `custom-${crypto.randomUUID()}`;
  panel.dataset.custom = 'true';
  panel.setAttribute('title', title || `Note ${++counter}`);
  panel.style.setProperty('--x', `${80 + (counter % 8) * 20}px`);
  panel.style.setProperty('--y', `${90 + (counter % 8) * 20}px`);
  const content = document.createElement('div');
  content.className = 'section-content';
  const label = document.createElement('span');
  label.textContent = 'YOUR NEXT IDEA';
  label.className = 'eyebrow';
  const input = document.createElement('textarea');
  input.dataset.atom = 'textarea';
  input.dataset.variant = 'quiet';
  input.placeholder = 'Leave a note. Replace this space with a tool.';
  input.setAttribute('aria-label', 'Panel notes');
  const updateNote = () => { setNoteSummary(panel, input); save(); };
  input.addEventListener('input', updateNote);
  content.append(label, input);
  panel.append(content);
  workspace.insertBefore(panel, workspace.querySelector('.canvas-footer'));
  setNoteSummary(panel, input);
  panel.raise();
  if (!restoring) { input.focus(); save(); refreshPanelList(); }
  return panel;
}
function openPanel(id) {
  if (id === 'monetization-panel' && !$('#monetization-preview').checked) return;
  const panel = ensurePanel(id) || document.getElementById(id);
  if (!panel || panel.localName !== 'base-panel') return;
  panel.hidden = false;
  requestOptionalPanel(id);
  if (panel.hasAttribute('minimized')) panel.restore();
  else if (panel.hasAttribute('edge') && !panel.hasAttribute('open')) panel.toggle();
  else {
    panel.raise();
    panel.focusTitle();
    if (!panel.hasAttribute('edge')) panel.fitPosition();
    save();
  }
}
function applySettings() {
  document.documentElement.dataset.theme = $('#theme').value;
  document.documentElement.dataset.density = $('#density').value;
  workspace.style.backgroundImage = $('#grid').checked ? '' : 'none';
  if (customAccent) document.documentElement.style.setProperty('--accent', customAccent);
  else document.documentElement.style.removeProperty('--accent');
  $('#accent').value = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  $('#header-message').value = $('#header-note').value;
  document.querySelector('base-display').toggleAttribute('paused', !$('#motion').checked);
  document.documentElement.style.setProperty('--summary-motion', $('#motion').checked ? 'running' : 'paused');
  const tileSize = Number($('#tile-size').value);
  workspace.style.setProperty('--minimized-width', `${tileSize}px`);
  workspace.style.setProperty('--minimized-height', `${tileSize < 80 ? 64 : tileSize < 180 ? 96 : 116}px`);
}
function setSalesSummary(values, append = true) {
  if (append) { revenueHistory.push(values.sales); if (revenueHistory.length > 60) revenueHistory.shift(); }
  $('#welcome').summary = {
    label: 'Sales overview', icon: 'chart',
    status: { label: demoPaused ? 'Demo paused' : 'Demo feed', tone: demoPaused ? 'neutral' : 'success', live: !demoPaused },
    items: [
      { id: 'revenue', label: 'Revenue', value: values.sales, format: 'currency', currency: 'USD' },
      { id: 'orders', label: 'Orders', value: values.orders, format: 'number' },
      { id: 'visitors', label: 'Visitors', value: values.visitors, format: 'number' },
    ],
    tracker: { label: 'Recent demo revenue samples', values: revenueHistory },
  };
}
function setNoteSummary(panel, input) {
  panel.summary = {
    label: panel.getAttribute('title'), icon: 'note',
    status: { label: 'Local note', tone: 'neutral', live: false },
    items: [{ id: 'note', label: 'First line', value: input.value.split('\n').find(line => line.trim()) || 'No note yet', format: 'text' }],
  };
}
function updatePauseButton() {
  $('#pause').textContent = demoPaused ? '▶ Resume demo' : 'Ⅱ Pause demo';
  $('#pause').setAttribute('aria-pressed', String(demoPaused));
  $('#feed-label').textContent = demoPaused ? '● DEMO PAUSED' : '● DEMO FEED';
  setSalesSummary(data.snapshot, false);
}
function stopTimers() { clearInterval(demoTimer); clearInterval(clockTimer); }
function startTimers() {
  stopTimers();
  if (document.hidden) return;
  const updateClock = () => {
    const now = new Date();
    $('#clock').dateTime = now.toISOString();
    $('#clock').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };
  updateClock();
  clockTimer = setInterval(updateClock, 1000);
  demoTimer = setInterval(() => {
    if (demoPaused) return;
    const order = Math.random() > .55;
    data.update({ sales: data.snapshot.sales + (order ? 24 + Math.round(Math.random() * 100) : 0), orders: data.snapshot.orders + Number(order), visitors: Math.max(0, data.snapshot.visitors + Math.round(Math.random() * 8) - 3) });
  }, 4000);
}

data.subscribe(values => {
  document.querySelectorAll('[data-metric]').forEach(metric => { metric.value = values[metric.dataset.metric]; });
  setSalesSummary(values);
});
$('#add').addEventListener('click', () => createPanel());
workspace.addEventListener('click', event => {
  const create = event.target.closest('[data-create]');
  const opener = event.target.closest('[data-open]');
  if (create) createPanel();
  if (opener) openPanel(opener.dataset.open);
});
$('#note').addEventListener('input', () => { setNoteSummary($('#notes'), $('#note')); save(); });
for (const selector of ['#theme', '#density', '#grid', '#motion', '#tile-size']) {
  $(selector).addEventListener('change', () => { applySettings(); save(); });
}
$('#monetization-preview').addEventListener('change', () => {
  const enabled = $('#monetization-preview').checked;
  configureMonetizationPreview(enabled);
  if (enabled) openPanel('monetization-panel');
  save();
});
$('#header-note').addEventListener('input', () => { applySettings(); save(); });
$('#accent').addEventListener('input', () => { customAccent = $('#accent').value; applySettings(); save(); });
$('#reset-accent').addEventListener('click', () => { customAccent = null; applySettings(); save(); });
$('#pause').addEventListener('click', () => { demoPaused = !demoPaused; updatePauseButton(); save(); });
$('#display-mode').addEventListener('click', () => {
  const display = document.querySelector('base-display');
  display.setAttribute('mode', display.getAttribute('mode') === 'wave' ? 'orbit' : 'wave');
});
$('#close-all').addEventListener('click', () => panels().filter(panel => panel.hasAttribute('open')).forEach(panel => panel.close()));
workspace.addEventListener('panel-closed', () => {
  if (!$('#add').closest('base-panel').hidden) $('#add').focus({ preventScroll: true });
  else $('#tray').tabElement.focus({ preventScroll: true });
});
workspace.addEventListener('panel-change', event => {
  const panel=document.getElementById(event.detail.id);
  if(!restoring&&panel&&!panel.hidden&&!panel.hasAttribute('minimized')&&(!panel.hasAttribute('edge')||panel.hasAttribute('open')))requestOptionalPanel(panel.id);
  workspaceController.layout(); refreshLaunchers(); refreshLayoutStatus(); save();
  const message = `${event.detail.action} ${event.detail.title}`;
  $('#announcement').textContent = message;
  const item = document.createElement('li');
  item.textContent = message;
  $('#events').prepend(item);
  while ($('#events').children.length > 30) $('#events').lastElementChild.remove();
});

$('#layout-save').addEventListener('click', () => {
  const r = saveLayout(workspaceHost);
  if (r.status === OUTCOMES.APPLIED) {
    $('#announcement').textContent = configurationSelect.selectedOptions[0].textContent + ' layout saved.' + (r.reason ? ' ' + r.reason : '');
  }
});
$('#reset').addEventListener('click', () => {
  // Replacing a saved layout is a second, deliberate click.
  if (savedLayouts.has(activeConfiguration) && !resetArmed) { resetArmed = true; refreshLayoutStatus(); return; }
  const r = resetLayout(workspaceHost, { confirmed: resetArmed });
  resetArmed = false;
  if (r.status === OUTCOMES.APPLIED) {
    requestOptionalConfiguration();
    refreshPanelList(); refreshLaunchers();
    $('#announcement').textContent = configurationSelect.selectedOptions[0].textContent + ' default layout restored. Notes and artwork preserved.';
  }
});
$('#embed-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    $('#content-slot').embed($('#embed-url').value);
    $('#embed-status').textContent = 'Embed requested. The destination controls whether it permits embedding.';
  } catch (error) { $('#embed-status').textContent = error.message; }
});
$('#embed-demo').addEventListener('click', () => {
  $('#content-slot').runHTML('<!doctype html><html lang="en"><meta charset="utf-8"><style>body{font:13px system-ui;background:#18251f;color:#b7efd0;padding:12px}button{background:#a8e5bd;color:#14251b;border:0;border-radius:4px;padding:7px 12px}</style><h3 style="margin:0 0 12px">An independent little tool.</h3><button id="count">Count: 0</button><script>let count=0;document.getElementById("count").onclick=()=>document.getElementById("count").textContent="Count: "+ ++count;</script></html>');
  $('#embed-status').textContent = 'Local HTML + JavaScript, running in an isolated frame.';
});
$('#clear-embed').addEventListener('click', () => {
  $('#content-slot').clear();
  $('#embed-status').textContent = 'Placeholder restored.';
});

// Version 1 migration preserves user text but adopts the redesigned default layout.
const stored = repository.read();
try {
  const saved = stored.value;
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    drawCanvasLayoutVersion=saved.drawCanvasLayoutVersion===1?1:0;
    for(const row of Array.isArray(saved.drawCanvases)?saved.drawCanvases.slice(0,50):[])try{
      if(!/^draw-canvas-(?:panel|[a-f0-9-]{36})$/.test(row?.panelId))continue;
      if(drawCanvases.some(item=>item.panelId===row.panelId))continue;
      drawCanvases.push({panelId:row.panelId,reference:validateAssetReference(row.reference)});configurationToolIds.add(row.panelId);
    }catch{}

    for(const record of Array.isArray(saved.customConfigurations)?saved.customConfigurations.slice(0,20):[]){
      try{addConfiguration(record.id,record.label,record.sourceId,record.tools);}catch{configurationFeedback.textContent='An invalid saved configuration was skipped.';}
    }
    if (singleSpaceId) activeConfiguration = singleSpaceId;
    else if (configurationIds.has(saved.configuration)) activeConfiguration = saved.configuration;
    if(saved.drawReference)try{drawReference=validateAssetReference(saved.drawReference);}catch{configurationFeedback.textContent='The saved artwork reference was invalid; artwork is still available in Assets.';}
    if (saved.layoutRevision === 1) for (const id of configurationIds) {
      if (!saved.savedLayouts?.[id]) continue;
      try { savedLayouts.set(id, panelLayout(saved.savedLayouts[id])); }
      catch { $('#announcement').textContent = 'A saved configuration layout was invalid; its default will be used.'; }
    }
    for (const state of savedLayouts.get(activeConfiguration)?.panels || []) if (state.id === 'draw-canvas-panel' || drawCanvases.some(row => row.panelId === state.id)) savedDrawCanvasLayouts.set(state.id, state);
    configurationSelect.value = activeConfiguration;
    workspaceController.configure(workspacePreferences(saved.workspace));
    if (typeof saved.note === 'string') $('#note').value = saved.note;
    if (['light', 'graphite', 'midnight'].includes(saved.theme)) $('#theme').value = saved.theme;
    if (['compact', 'comfortable'].includes(saved.density)) $('#density').value = saved.density;
    if (typeof saved.grid === 'boolean') $('#grid').checked = saved.grid;
    if (typeof saved.motion === 'boolean') $('#motion').checked = saved.motion;
    if (typeof saved.headerNote === 'string') $('#header-note').value = saved.headerNote.slice(0, 100);
    // Adopt frost blue for older snapshots; preserve new explicit accent choices.
    if (saved.version === 2 && saved.accentRevision === 1 && /^#[0-9a-f]{6}$/i.test(saved.accent)) customAccent = saved.accent;
    demoPaused = saved.demoPaused === true;
    $('#monetization-preview').checked = saved.monetizationPreview === true;
    if (Array.isArray(saved.panels) && saved.panels.some(panel => panel?.id === 'monetization-panel')) ensureMonetizationPanel();
    configureMonetizationPreview($('#monetization-preview').checked);
    const seen = new Set();
    for (const raw of Array.isArray(saved.panels) ? saved.panels.slice(0, 200) : []) {
      const state = normalizePanel(raw);
      if (!state || !state.custom || seen.has(state.id)) continue;
      seen.add(state.id);
      let panel = document.getElementById(state.id);
      if (panel && panel.localName !== 'base-panel') continue;
      if (!panel && state.custom) { panel = createPanel(state.id, state.title); counter++; }
      if (!panel) continue;
      if (state.custom && panel.dataset.custom === 'true') panel.querySelector('textarea').value = state.text;
      if (state.placement && !state.edge) panel.setAttribute('placement', state.placement); else panel.removeAttribute('placement');
      if (state.barAlign) panel.setAttribute('bar-align', state.barAlign); else panel.removeAttribute('bar-align');
      panel.setAttribute('bar-order', String(state.barOrder));
      if (state.edge) panel.setAttribute('edge', state.edge); else panel.removeAttribute('edge');
      panel.toggleAttribute('open', state.open); panel.hidden = state.hidden || panel.id === 'monetization-panel' && !$('#monetization-preview').checked;
      panel.toggleAttribute('minimized', state.minimized);
      panel.toggleAttribute('free-layout',state.freeLayout);
      for(const [key,token]of [['w','--w'],['h','--h'],['flyoutWidth','--flyout-width'],['flyoutHeight','--flyout-height']])if(state[key])panel.style.setProperty(token,state[key]);
      if (state.x) panel.style.setProperty('--x', state.x);
      if (state.y) panel.style.setProperty('--y', saved.workspaceRevision === 1 ? state.y : `${Number.parseFloat(state.y) + 40}px`);
    }
    if (['48', '104', '192'].includes(saved.tileSize)) $('#tile-size').value = saved.tileSize;
  }
} finally {
  ensureSpacePanels(activeConfiguration);
  try { applyReferenceLayout(activeConfiguration); }
  catch (error) { console.error('Configuration layout failed:', error); $('#announcement').textContent = 'The saved layout could not be applied; showing the default.'; savedLayouts.delete(activeConfiguration); try { applyReferenceLayout(activeConfiguration); } catch {} }
  restoring = false;
  refreshLayoutStatus();
  publishConfigurationContext();
  requestOptionalConfiguration();
  applySettings(); updatePauseButton(); workspaceController.layout(); refreshPanelList(); refreshLaunchers(); refreshToolMembership(); startTimers();
  setNoteSummary($('#notes'), $('#note'));
  for (const panel of panels().filter(panel => panel.dataset.custom === 'true')) setNoteSummary(panel, panel.querySelector('textarea'));
  if (stored.error) $('#save-status').textContent = 'Saved workspace unavailable';
}
window.addEventListener('pagehide', stopTimers);
window.addEventListener('pagehide', event => { if (!event.persisted) { optionalDisposed=true;for(const mount of optionalMounts)mount.dispose(); functionView.dispose();panelSettingsView.dispose(); workspaceController.dispose(); profileEditor.dispose(); communicationMethods.dispose(); tokenPacks?.dispose(); } });
window.addEventListener('pageshow', startTimers);
document.addEventListener('visibilitychange', startTimers);
