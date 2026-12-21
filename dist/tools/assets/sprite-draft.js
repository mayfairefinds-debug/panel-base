import {validateAssetReference} from '../../core/assets.js';
import {DataChannel,createScopedContext} from '../../core/data.js';
import {History} from '../../core/collections.js';
import {validateSprite,editSprite} from '../../core/sprites.js';

/** Editing lifetime only. The injected host owns authoritative save and asset bytes. */
export function createSpriteDraft({document,reference=null,save,scopeId=crypto.randomUUID()}){
 if(reference!==null)validateAssetReference(reference);
 let d=validateSprite(document),base=JSON.stringify(d),ref=structuredClone(reference),revision=0,disposed=false,saving=false;
 const history=new History(d,{limit:50}),channel=new DataChannel(),owner=createScopedContext({sourceId:'sprite-document',scopeId}),binding=owner.bind(),life=new AbortController();
 const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
 function publish(message=''){
  if(disposed)return;
  owner.publish({recordId:ref?.assetId??scopeId,revision,state:'ready'});
  channel.update({document:freeze(structuredClone(d)),reference:freeze(structuredClone(ref)),revision,dirty:JSON.stringify(d)!==base,saving,saveAvailable:typeof save==='function',canUndo:history.canUndo,canRedo:history.canRedo,message,target:binding.capture()});
 }
 function current(target){if(disposed)throw Error('Sprite editor is disposed');binding.assertCurrent(target);if(saving)throw Error('Wait for the active save');}
 function change(target,run,message){current(target);d=validateSprite(run());revision++;publish(message);return true;}
 publish();
 return Object.freeze({
  get snapshot(){return channel.snapshot;},
  subscribe:(fn,options)=>channel.subscribe(fn,{...options,signal:options?.signal?AbortSignal.any([life.signal,options.signal]):life.signal}),
  edit(target,op){return change(target,()=>{const next=editSprite(d,op);history.commit(next);return next;},'Draft changed; Save keeps a new version.');},
  replace(target,document){return change(target,()=>{const next=validateSprite(document);history.commit(next);return next;},'Imported document is a draft; Save keeps a new version.');},
  undo(target){return change(target,()=>history.undo(),'Draft undo.');},
  redo(target){return change(target,()=>history.redo(),'Draft redo.');},
  async save(target){
   current(target);if(typeof save!=='function')throw Error('No save adapter supplied by this host');
   const proposed=validateSprite(d),expected=structuredClone(ref);saving=true;publish('Saving version…');
   try{
    const receipt=await save(proposed,{reference:expected,signal:life.signal});
    validateAssetReference(receipt?.reference);
    if(disposed)return receipt;
    ref=structuredClone(receipt.reference);base=JSON.stringify(proposed);saving=false;revision++;publish('Version saved; original artwork retained.');return receipt;
   }catch(error){if(!disposed){saving=false;revision++;publish('Not saved: '+error.message+' Draft and backup remain available.');}throw error;}
  },
  dispose(){if(disposed)return;disposed=true;life.abort();binding.dispose();owner.dispose();}
 });
}
