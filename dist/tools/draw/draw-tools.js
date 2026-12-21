import {element} from '../../atoms/ui.js';
import {button,field} from '../../atoms/inputs.js';
import {newSprite} from '../../core/sprites.js';
import {createAssetBrowser} from '../assets/asset-browser.js';
import {createDrawWorkspace} from './draw-workspace.js';
import {createSpriteDraft} from '../assets/sprite-draft.js';

export function mountDrawTools({canvasPanel,toolsPanel,colorPanel,layersPanel,animationPanel,previewPanel=null,assetsPanel,canvasesPanel=toolsPanel,selectionPanel=null,repository,onReference,onOpen,createCanvasPanel,onCanvasesChange,onCanvasResize}){
  let disposed=false,ticket=0,creating=false;
  const life=new AbortController();
  const chooser=element('select',{'data-atom':'select','aria-label':'Open artwork drafts'});
  const drafts=new Map();

  const sectionPanels=()=>[['tools',toolsPanel],['color',colorPanel],['layers',layersPanel],['animation',animationPanel],...(previewPanel?[['preview',previewPanel]]:[]),['canvases',canvasesPanel],...(selectionPanel?[['selection',selectionPanel]]:[])];
  function clearPanels(){
    for(const p of new Set(sectionPanels().map(([,panel])=>panel))){
      for(const existing of p.querySelectorAll(':scope > .draw-content'))existing.remove();
    }
  }

  function show(key,{reveal=true}={}){
    const draft=drafts.get(key);if(!draft)return;
    clearPanels();
    for(const[id,d]of drafts)d.active=id===key;
    const w=draft.workspace;
    for(const[section,panel]of sectionPanels()){
      const container=element('div',{className:'draw-content'});
      container.append(w.sections[section]);
      panel.append(container);
    }
    chooser.value=key;
    onCanvasesChange?.(canvasReferences());
    onOpen?.(draft.session.snapshot.reference);
    if(reveal){draft.panel.restore?.();draft.panel.raise?.();}
  }

  function canvasReferences(){return [...drafts.values()].map(d=>({panelId:d.panel.id,reference:d.savedReference??d.session.snapshot.reference}));}

  chooser.addEventListener('change',()=>show(chooser.value));

  async function openReference(reference,options){
    if(disposed)throw Error('Draw tools disposed');
    const request=++ticket;
    const key=reference.assetId+'@'+(reference.versionId??'original');
    if(drafts.has(key)){show(key,options);return;}
    const opened=await repository.document(reference);
    if(disposed)return;
    if(drafts.has(key)){if(request===ticket)show(key,options);return;}
    let expectedRevision=opened.loaded.revision;
    const session=createSpriteDraft({document:opened.document,reference,save:async(document,{reference:ref,signal})=>{
      const receipt=await repository.saveDocument(document,{reference:ref,expectedRevision,signal});
      expectedRevision=receipt.storageRevision;
      if(drafts.has(key))drafts.get(key).savedReference=receipt.reference;
      onCanvasesChange?.(canvasReferences().map(row=>row.panelId===panel.id?{...row,reference:receipt.reference}:row));
      if(drafts.get(key)?.active)onOpen?.(receipt.reference);
      browser.refresh().catch(()=>{});
      return receipt;
    }});
    const w=createDrawWorkspace({session,onDuplicate:duplicate});
    const panel=createCanvasPanel?.({reference,document:opened.document,index:drafts.size})??canvasPanel;
    panel.querySelector('.draw-content')?.remove();
    const content=element('div',{className:'draw-content'});content.append(w.sections.canvas);panel.append(content);
    w.header.slot='header-tabs';panel.append(w.header);
    let dimensions=opened.document.width+'x'+opened.document.height;
    const stopSize=session.subscribe(({document:artwork})=>{panel.setAttribute('title',artwork.name+' · '+artwork.width+'×'+artwork.height);const next=artwork.width+'x'+artwork.height;if(next!==dimensions){dimensions=next;onCanvasResize?.(panel,artwork);}});
    panel.addEventListener('panel-change',()=>{if(panel.hidden||panel.hasAttribute('minimized'))w.closeSurfaces();},{signal:life.signal});

    drafts.set(key,{session,workspace:w,panel,stopSize,active:false});
    w.sections.canvas.addEventListener('pointerdown',()=>{if(!drafts.get(key).active)show(key,{reveal:false});},{capture:true,signal:life.signal});
    chooser.append(element('option',{value:key},opened.document.name+' · '+(reference.versionId??'original')));
    if(request===ticket)show(key,options);
  }

  // Header Duplicate: save an independent copy as a new asset and open it in its own canvas.
  async function duplicate(document){
    if(disposed)return;
    const copy=structuredClone(document);copy.name=(document.name+' copy').slice(0,200);
    const added=await repository.createDocument(copy,{signal:life.signal});if(disposed)return;
    await openReference(added.reference);await browser.refresh();return added;
  }
  // SlippSprite shortcuts work while a Draw panel (or nothing) has focus; typing in fields is never captured.
  const drawPanels=()=>[toolsPanel,colorPanel,layersPanel,animationPanel,previewPanel,assetsPanel,canvasesPanel,selectionPanel,...[...drafts.values()].map(d=>d.panel)];
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented||disposed)return;
    const draft=[...drafts.values()].find(d=>d.active);if(!draft||draft.panel.hidden||!draft.panel.isConnected)return;
    const focus=document.activeElement,inside=!focus||focus===document.body||drawPanels().some(p=>p?.contains(focus));
    if(!inside)return;
    if(draft.workspace.handleKey(event))event.preventDefault();
  },{signal:life.signal});
  const browser=createAssetBrowser({repository,onReference,onEdit:openReference});
  const assetsContent=element('div',{className:'draw-content'});
  assetsContent.append(browser);
  assetsPanel.append(assetsContent);

  // Opening the configuration never creates or overwrites saved artwork.
  const emptyStatus=element('output',{role:'status','aria-live':'polite'});
  const createButtons=[];
  async function createNewCanvas(){
    if(disposed||creating)return;
    creating=true;for(const b of createButtons)b.disabled=true;emptyStatus.textContent='Creating canvas…';
    try{
      const added=await repository.createDocument(newSprite('Untitled sprite '+(drafts.size+1),16,16),{signal:life.signal});
      if(disposed)return;
      await openReference(added.reference);
      await browser.refresh();
      await browser.selectAsset(added.asset.id);
    }catch(error){if(!disposed)emptyStatus.textContent='Canvas could not open: '+error.message;}
    finally{creating=false;if(!disposed)for(const b of createButtons)b.disabled=false;}
  }
  function newCanvasButton(){const b=button('New canvas',{'data-atom':'button','data-variant':'primary',onClick:createNewCanvas});createButtons.push(b);return b;}
  const documentControls=element('div',{className:'draw-document-controls',style:{padding:'12px 12px 0'}},[field('Editing canvas',chooser),newCanvasButton()]);
  canvasesPanel.prepend(documentControls);
  for(const panel of new Set([canvasPanel,toolsPanel,colorPanel,layersPanel,animationPanel,previewPanel,canvasesPanel,selectionPanel].filter(Boolean))){
    panel.append(element('div',{className:'draw-content',style:{padding:'12px'}},
      panel===canvasPanel ? [element('p',{},'Create a canvas, or open a saved sprite version in Assets.'),newCanvasButton(),emptyStatus]
        : element('p',{},'Create or open artwork in Canvas or Assets to use this tool.')));
  }


  return {
    browser,
    get canvases(){return canvasReferences();},
    closeSurfaces(){for(const d of drafts.values())d.workspace.closeSurfaces();},
    openReference,
    dispose(){
      if(disposed)return;disposed=true;ticket++;life.abort();
      browser.dispose();
      for(const d of drafts.values()){d.stopSize();d.workspace.header.remove();d.workspace.dispose();d.session.dispose();d.workspace.sections.canvas.parentElement?.remove();if(d.panel!==canvasPanel)d.panel.remove();}
      drafts.clear();clearPanels();
      assetsContent.remove();documentControls.remove();
    }
  };
}
