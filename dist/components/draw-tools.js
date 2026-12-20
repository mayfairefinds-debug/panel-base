import {element} from '../atoms/ui.js';
import {field} from '../atoms/inputs.js';
import {createAssetBrowser} from './asset-browser.js';
import {createDrawWorkspace} from './draw-workspace.js';
import {createSpriteDraft} from '../core/sprite-draft.js';

export function mountDrawTools({canvasPanel,toolsPanel,colorPanel,layersPanel,animationPanel,assetsPanel,repository,onReference}){
  let disposed=false,ticket=0,workspace=null;
  const chooser=element('select',{'data-atom':'select','aria-label':'Open artwork drafts'});
  const drafts=new Map();

  function clearPanels(){
    for(const p of[canvasPanel,toolsPanel,colorPanel,layersPanel,animationPanel]){
      const existing=p.querySelector('.draw-content');
      if(existing)existing.remove();
    }
  }

  function show(key){
    const draft=drafts.get(key);if(!draft)return;
    clearPanels();
    for(const[id,d]of drafts)d.active=id===key;
    const w=draft.workspace;
    for(const[section,panel]of[['canvas',canvasPanel],['tools',toolsPanel],['color',colorPanel],['layers',layersPanel],['animation',animationPanel]]){
      const container=element('div',{className:'draw-content'});
      container.append(w.sections[section]);
      panel.append(container);
    }
    chooser.value=key;
    canvasPanel.restore?.();canvasPanel.raise?.();
  }

  chooser.addEventListener('change',()=>show(chooser.value));

  async function openReference(reference){
    if(disposed)throw Error('Draw tools disposed');
    const request=++ticket;
    const key=reference.assetId+'@'+(reference.versionId??'original');
    if(drafts.has(key)){show(key);return;}
    const opened=await repository.document(reference);
    if(disposed)return;
    if(drafts.has(key)){if(request===ticket)show(key);return;}
    let expectedRevision=opened.loaded.revision;
    const session=createSpriteDraft({document:opened.document,reference,save:async(document,{reference:ref,signal})=>{
      const receipt=await repository.saveDocument(document,{reference:ref,expectedRevision,signal});
      expectedRevision=receipt.storageRevision;
      browser.refresh().catch(()=>{});
      return receipt;
    }});
    const w=createDrawWorkspace({session});
    drafts.set(key,{session,workspace:w,active:false});
    chooser.append(element('option',{value:key},opened.document.name+' · '+(reference.versionId??'original')));
    if(request===ticket)show(key);
  }

  const browser=createAssetBrowser({repository,onReference,onEdit:openReference});
  const assetsContent=element('div',{className:'draw-content'});
  assetsContent.append(field('Open draft',chooser),browser);
  assetsPanel.append(assetsContent);

  return {
    browser,
    openReference,
    dispose(){
      if(disposed)return;disposed=true;ticket++;
      browser.dispose();
      for(const d of drafts.values()){d.workspace.dispose();d.session.dispose();}
      drafts.clear();clearPanels();
      assetsContent.remove();
    }
  };
}
