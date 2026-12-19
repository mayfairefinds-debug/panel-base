import {stack} from '../atoms/layout.js';
import {createSpriteDraft} from '../core/sprite-draft.js';
import {createSpriteEditor} from './sprite-editor.js';
import {element} from '../atoms/ui.js';
import {button,input,field} from '../atoms/inputs.js';
import {newSprite} from '../core/sprites.js';
import {download} from '../platform/export.js';

/** Asset-management content, independent of Library/catalog, game and Notes. */
export function createAssetBrowser({repository,onEdit,onReference,readOnly=false}){
 const root=element('section',{'aria-label':'Assets',className:'section-content',style:{minWidth:'0',overflowWrap:'anywhere'}}),status=element('output',{role:'status','aria-live':'polite'}),search=input({type:'search','aria-label':'Find artwork'}),list=element('div',{'aria-label':'Saved assets'});
 const file=input({type:'file',accept:'image/png,image/jpeg,image/webp','aria-label':'Artwork file'}),provenance=input({type:'textarea',rows:2,'aria-label':'Artwork provenance'}),name=input({maxlength:200,value:'Untitled artwork','aria-label':'Asset name'}),width=input({type:'number',min:1,max:256,value:16,'aria-label':'Sprite width'}),height=input({type:'number',min:1,max:256,value:16,'aria-label':'Sprite height'});
 const versions=element('select',{'aria-label':'Asset version'}),detail=element('div'),preview=element('div'),backupFile=input({type:'file',accept:'.json,application/json','aria-label':'Asset backup file'});
 const life=new AbortController();let rows=[],selection=null,selectedId=null,disposed=false,generation=0,url=null,busy=false,loading=false;
 const actions=[];function updateActions(){for(const a of actions)a.disabled=busy||loading||(readOnly&&a.textContent!=='Refresh assets')||(a.dataset.selection==='required'&&!selection);versions.disabled=busy||loading;for(const b of list.querySelectorAll('button'))b.disabled=busy||loading;}
 function clearURL(){if(url){URL.revokeObjectURL(url);url=null;}}
 const action=(label,fn)=>{const b=button(label,{'data-atom':'button',onClick:async()=>{
  if(busy||disposed)return;busy=true;updateActions();
  try{const message=await fn();if(!disposed)status.textContent=message??'Done.';}catch(e){if(!disposed)status.textContent='Not completed: '+e.message;}finally{busy=false;if(!disposed)updateActions();}
 }});if(/^(Open selected|Use selected|Rename asset|Download original|Export selected)/.test(label))b.dataset.selection='required';actions.push(b);updateActions();return b;};
 async function refresh(){if(disposed)return;const next=await repository.list();if(disposed)return;rows=next;renderList();}
 function renderList(){if(disposed)return;const q=search.value.toLowerCase();list.replaceChildren(...rows.filter(a=>a.name.toLowerCase().includes(q)).map(a=>button(a.name+' · '+a.versions+' derived versions',{'data-atom':'button',disabled:busy||loading,style:{maxWidth:'100%',whiteSpace:'normal',textAlign:'left'},'aria-pressed':String(a.id===selectedId),onClick:()=>select(a.id).catch(e=>{if(!disposed)status.textContent=e.message;})})));}
 async function select(id){
  if(disposed)return;
  const ticket=++generation;loading=true;selection=null;updateActions();status.textContent='Loading selected asset…';let loaded;try{loaded=await repository.load(id);}finally{if(!disposed&&ticket===generation){loading=false;updateActions();}}if(disposed||ticket!==generation)return;selection=loaded;updateActions();selectedId=id;name.value=loaded.asset.name;renderList();
  const a=loaded.asset;versions.replaceChildren(element('option',{value:'original'},'Original'),...a.versions.map((v,i)=>element('option',{value:v.id},'Version '+(i+1))));versions.value=a.activeVersionId??'original';
  copied.textContent=JSON.stringify({assetId:a.id,versionId:a.activeVersionId});
  detail.replaceChildren(element('p',{},'Asset '+a.id),element('p',{},'Original '+a.original.sourceName+' · '+a.original.bytes+' bytes · SHA-256 '+a.original.sha256),element('p',{},a.original.provenance||'Provenance not supplied'));
  clearURL();preview.replaceChildren();if(a.original.mime.startsWith('image/')){url=URL.createObjectURL(loaded.assets.get(a.original.blobId));preview.append(element('img',{src:url,alt:'Preserved original '+a.name,style:{maxWidth:'100%',maxHeight:'160px',imageRendering:'pixelated'}}));}
 }
 const copied=element('output',{'aria-label':'Stable asset reference'});versions.addEventListener('change',()=>{if(selection)copied.textContent=JSON.stringify({assetId:selection.asset.id,versionId:versions.value==='original'?null:versions.value});});
 const reference=()=>{if(!selection)throw Error('Select an asset');return {assetId:selection.asset.id,versionId:versions.value==='original'?null:versions.value};};
 search.addEventListener('input',renderList);
 root.append(element('p',{},'Originals and versioned derivatives. Stored in this browser; export a backup to move artwork to another browser or device.'),field('Search',search),action('Refresh assets',refresh),list,field('Name',name),field('Artwork file',file),field('Provenance',provenance),action('Import artwork',async()=>{if(!file.files[0])throw Error('Choose a local PNG, JPEG or WebP');const added=await repository.importOriginal(file.files[0],{name:name.value,provenance:provenance.value,signal:life.signal});if(disposed)return;await refresh();await select(added.asset.id);file.value='';return added.document?'Original imported. Open it in the sprite editor to make a derivative.':'Original retained. This image exceeds the 256-pixel editing bound.';}),element('details',{},[element('summary',{},'Create sprite / tile'),field('Width',width),field('Height',height),action('Create sprite asset',async()=>{const added=await repository.createDocument(newSprite(name.value,Number(width.value),Number(height.value)),{signal:life.signal});if(disposed)return;await refresh();await select(added.asset.id);return 'Independent sprite asset created.';})]),detail,preview,field('Version',versions),copied,action('Open selected sprite version',async()=>{if(!onEdit)throw Error('No editor supplied by this host');await onEdit(reference());return 'Opened the pinned version; other panel contexts retained.';}),action('Use selected asset reference',async()=>{if(!onReference)throw Error('No reference consumer supplied by this host');return await onReference(reference(),selection.asset);}),action('Rename asset',async()=>{if(!selection)throw Error('Select an asset');await repository.rename(selection.asset.id,name.value,{expectedRevision:selection.revision,signal:life.signal});await refresh();await select(selectedId);return 'Asset name saved; original bytes unchanged.';}),action('Download original artwork',()=>{if(!selection)throw Error('Select an asset');download(selection.assets.get(selection.asset.original.blobId),selection.asset.original.sourceName);return 'Original bytes downloaded.';}),action('Export selected asset backup',async()=>{if(!selection)throw Error('Select an asset');const id=selectedId,label=selection.asset.name;download(new Blob([await repository.backup([id])],{type:'application/json'}),label+'.assets.json');return 'Backup contains the original and every derived version.';}),action('Export all artwork backup',async()=>{download(new Blob([await repository.backup(rows.map(a=>a.id))],{type:'application/json'}),'panelbase-artwork.assets.json');return 'All asset records and bytes exported.';}),field('Backup file',backupFile),action('Import asset backup',async()=>{if(!backupFile.files[0])throw Error('Choose an artwork backup JSON file');if(backupFile.files[0].size>100e6)throw Error('Backup exceeds 100 MB');const ids=await repository.importBackup(await backupFile.files[0].text(),{signal:life.signal});await refresh();if(ids[0])await select(ids[0]);return ids.length+' independent assets imported. Stable IDs retained; existing assets were not replaced.';}),status);
 root.replaceChildren(stack([...root.childNodes],{gap:'8px',style:{minWidth:'0'}}));
 for(const n of root.querySelectorAll('button,input,select,textarea'))n.dataset.atom=n.localName==='button'?'button':n.localName==='select'?'select':n.localName==='textarea'?'textarea':'input';
 for(const n of root.querySelectorAll('[data-ui=field]'))Object.assign(n.style,{display:'grid',gap:'4px',minWidth:'0'});
 root.refresh=refresh;root.selectAsset=select;root.dispose=()=>{if(disposed)return;disposed=true;generation++;life.abort();clearURL();};refresh().catch(e=>{if(!disposed)status.textContent='Storage unavailable: '+e.message;});return root;
}


/** Existing-panel composition; no workspace, registry or storage engine. */
export function mountAssetTools({browserPanel,editorPanel,repository,onReference}){
 let disposed=false,ticket=0;const drafts=new Map(),chooser=element('select',{'data-atom':'select','aria-label':'Open artwork drafts'}),content=element('div');
 const draftField=field('Open draft',chooser);editorPanel.append(draftField,content);
 function show(key){const draft=drafts.get(key);if(!draft)return;for(const [id,d] of drafts){d.view.hidden=id!==key;if(id!==key)d.view.closeSurfaces();}chooser.value=key;editorPanel.restore();editorPanel.raise();}
 chooser.addEventListener('change',()=>show(chooser.value));
 async function openReference(reference){
  if(disposed)throw Error('Asset tools are disposed');
  const request=++ticket,key=reference.assetId+'@'+(reference.versionId??'original');if(drafts.has(key)){show(key);return;}
  const opened=await repository.document(reference);if(disposed)return;
  if(drafts.has(key)){if(request===ticket)show(key);return;}
  let expectedRevision=opened.loaded.revision;
  const session=createSpriteDraft({document:opened.document,reference,save:async(document,{reference,signal})=>{
   const receipt=await repository.saveDocument(document,{reference,expectedRevision,signal});expectedRevision=receipt.storageRevision;
   browser.refresh().catch(()=>{});return receipt;
  }}),view=createSpriteEditor({session});
  drafts.set(key,{session,view});content.append(view);chooser.append(element('option',{value:key},opened.document.name+' · '+(reference.versionId??'original')));if(request===ticket)show(key);else view.hidden=true;
 }
 const browser=createAssetBrowser({repository,onReference,onEdit:openReference});browserPanel.append(browser);
 const observer=new MutationObserver(()=>{if(editorPanel.hidden||editorPanel.hasAttribute('minimized')||editorPanel.hasAttribute('edge')&&!editorPanel.hasAttribute('open'))for(const d of drafts.values())d.view.closeSurfaces();});observer.observe(editorPanel,{attributes:true,attributeFilter:['hidden','minimized','open']});
 return {repository,browser,openReference,dispose(){if(disposed)return;disposed=true;ticket++;observer.disconnect();browser.dispose();for(const d of drafts.values()){d.view.dispose();d.session.dispose();}drafts.clear();draftField.remove();content.remove();browser.remove();}};
}
