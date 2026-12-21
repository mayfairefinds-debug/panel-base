import { collectionBuilder } from '../core/collection-builder.js';
import { createCollectionBuilder } from './collection-builder.js';
import { element, text } from '../atoms/ui.js';
import { button, input, field } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { modal } from '../atoms/overlays.js';

const nameFor=value=>{
 if(typeof value!=='string'||!value.trim()||value.length>200)throw new TypeError('Use a collection name of 1–200 characters');
 return value;
};
const idFor=value=>{
 if(typeof value!=='string'||!value.trim()||value.length>200)throw new TypeError('Invalid collection identity');
 return value;
};

/** Session identity and selection around independently mounted existing builders. */
export function createCollectionManager(template,{collections=[],selectedId=null,onApply}={}){
 template=collectionBuilder(template);
 if(onApply!==undefined&&typeof onApply!=='function')throw new TypeError('Collection Apply adapter must be a function');
 if(!Array.isArray(collections)||collections.length>50)throw new TypeError('Use at most 50 session collections');
 const seeds=collections.map(({id,name,config})=>({id:idFor(id),name:nameFor(name),config:collectionBuilder(config)}));
 if(new Set(seeds.map(seed=>seed.id)).size!==seeds.length)throw new TypeError('Duplicate collection identity');
 if(selectedId!==null&&!seeds.some(seed=>seed.id===selectedId))throw new TypeError('Unknown selected collection');
 const records=new Map(),abort=new AbortController();let selected=null,disposed=false,confirmation=null;
 const root=element('section',{'data-collection-manager':'','aria-label':'Session collections',style:{minWidth:'0'}});
 const selector=element('select',{'aria-label':'Select collection',style:{maxWidth:'100%'}});
 const name=input({'aria-label':'Collection name',maxLength:200,style:{maxWidth:'100%'}});
 const notice=element('p',{role:'status'}),identity=element('p',{'data-collection-identity':''}),host=element('div',{'data-collection-editors':''});
 const create=button('Create collection',{onClick:()=>run(()=>root.create(name.value))});
 const rename=button('Rename collection',{onClick:()=>run(()=>root.rename(selected,name.value))});
 const duplicate=button('Duplicate collection',{onClick:()=>run(()=>root.duplicate(selected,name.value))});
 const remove=button('Remove collection',{onClick:()=>run(()=>root.removeCollection(selected))});
 const controls=stack([create,rename,duplicate,remove],{direction:'row',style:{flexWrap:'wrap'}});
 root.append(text('Session collections. Apply is owned by the host; no durable storage is used.'),field('Collection',selector),field('Collection name',name),controls,identity,notice,host);
 const on=(node,type,fn)=>node.addEventListener(type,fn,{signal:abort.signal});
 const ensure=()=>{if(disposed)throw new Error('Collection manager disposed');};
 const recordFor=id=>{ensure();const record=records.get(id);if(!record)throw new TypeError('Unknown collection identity');return record;};
 function run(action){try{name.setCustomValidity('');action();}catch(error){notice.textContent=error.message;}}
 function render(){
  selector.replaceChildren(...[...records.values()].map(record=>element('option',{value:record.id},record.name)));
  selector.value=selected??'';selector.disabled=!records.size;rename.disabled=remove.disabled=!records.size;
  for(const record of records.values()){if(record.id!==selected)record.builder.closePreview();record.builder.hidden=record.id!==selected;record.builder.inert=record.id!==selected;}
  name.value=records.get(selected)?.name??'';identity.textContent=selected===null?'No collection selected.':`Collection ID: ${selected}`;
  updateDuplicate();
 }
 function updateDuplicate(){const state=records.get(selected)?.builder.snapshot();duplicate.disabled=!state||!state.inputValid||state.pending;}
 function insert(id,label,config){
  if(records.size>=50)throw new RangeError('Use at most 50 session collections');
  const record={id,name:label,builder:null};
  record.builder=createCollectionBuilder(config,{onApply:onApply?(snapshot,context)=>onApply(snapshot,{...context,collectionId:id}):undefined});
  records.set(id,record);host.append(record.builder);return id;
 }
 root.select=id=>{recordFor(id);selected=id;render();return id;};
 root.create=(label,config={...template,entries:[]})=>{
  ensure();label=nameFor(label);config=collectionBuilder(config);const id=crypto.randomUUID();insert(id,label,config);root.select(id);notice.textContent='Collection created for this session.';return id;
 };
 root.rename=(id,label)=>{const record=recordFor(id);record.name=nameFor(label);render();notice.textContent='Collection renamed; identity retained.';};
 root.duplicate=(id,label)=>{
  const record=recordFor(id),state=record.builder.snapshot();
  if(!state.inputValid||state.pending)throw new Error('Correct invalid quantities and finish Apply before duplicating');
  return root.create(label??record.name,{...record.builder.configuration(),entries:state.draft.entries});
 };
 function discard(record){
  record.builder.dispose();record.builder.remove();records.delete(record.id);
  if(selected===record.id)selected=records.keys().next().value??null;
  render();notice.textContent='Collection removed. Source records are unchanged.';
 }
 root.removeCollection=id=>{
  const record=recordFor(id),state=record.builder.snapshot();
  if(confirmation)throw new Error('Finish the current removal confirmation first');
  if(!state.dirty&&state.inputValid&&!state.pending){const focused=root.getRootNode().activeElement;discard(record);if(focused===remove&&remove.disabled)create.focus({preventScroll:true});return;}
  const cancel=button('Keep collection',{onClick:()=>dialog.close('cancel')}),confirm=button('Discard collection',{onClick:()=>{
   if(!disposed&&records.get(id)===record)discard(record);dialog.close('confirm');
  }});
  const dialog=modal({title:'Discard unsaved collection?',content:text(`Remove “${record.name}” and discard its unsaved draft? Source records will remain unchanged.`),footer:[cancel,confirm],onClose:()=>{
   if(confirmation===dialog)confirmation=null;dialog.dispose();if(!disposed)(remove.disabled?create:remove).focus({preventScroll:true});
  }});
  // Keep the confirmation owned by this composition, including embedded hosts.
  confirmation=dialog;root.append(dialog.node);dialog.show();cancel.focus();
 };
 root.refreshSource=(id,source)=>recordFor(id).builder.refreshSource(source);
 root.snapshot=()=>{ensure();return {selectedId:selected,collections:[...records.values()].map(record=>({id:record.id,name:record.name,config:record.builder.configuration(),state:record.builder.snapshot()}))};};
 root.dispose=()=>{if(disposed)return;disposed=true;abort.abort();confirmation?.dispose();confirmation=null;for(const record of records.values())record.builder.dispose();records.clear();template=null;root.replaceChildren();};
 on(selector,'change',()=>run(()=>root.select(selector.value)));
 on(root,'collection-state',()=>updateDuplicate());
 for(const seed of seeds)insert(seed.id,seed.name,seed.config);
 selected=selectedId??seeds[0]?.id??null;render();return root;
}
