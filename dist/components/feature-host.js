import {featureManifest} from '../core/feature-contract.js';
import {connectorData} from '../core/connectors.js';
import {registerPanelInstance} from '../platform/atom-capability-adapters.js';

const INSTANCE=/^[a-z][a-z0-9_-]{0,63}$/;
const readOnly=data=>data!==null&&typeof data==='object'&&!Array.isArray(data);
/**
 * Trusted in-process feature host. Only explicitly installed factories execute.
 * This is NOT a loader for untrusted JavaScript, an arrangement editor, or MCP.
 * PanelWorkspace owns existing grouping and geometry; reusable feature bundles
 * and complete arrangement packaging remain separate future PanelBase work.
 */
export class FeatureHost {
 #root;#registry;#permissions;#createPanel;#installed=new Map();#mounted=new Map();#pending=new Map();#disposed=false;
 constructor({root,registry,grantPermissions=()=>false,createPanel=()=>document.createElement('base-panel')}={}){
  if(!root||typeof root.append!=='function'||!registry||typeof registry.register!=='function'||
    typeof grantPermissions!=='function'||typeof createPanel!=='function')throw new TypeError('Feature host requires owner, registry and trusted factories');
  this.#root=root;this.#registry=registry;this.#permissions=grantPermissions;this.#createPanel=createPanel;
 }
 install(manifest,factory){
  if(this.#disposed)throw Error('Feature host disposed');
  const definition=featureManifest(manifest);
  if(typeof factory!=='function'||this.#installed.has(definition.id))throw new TypeError('Install a unique trusted feature factory');
  this.#installed.set(definition.id,{definition,factory});
  return ()=>{if(this.#disposed)return;if([...this.#mounted.values()].some(x=>x.featureId===definition.id)||[...this.#pending.values()].some(x=>x.featureId===definition.id))throw Error('Unmount feature instances before uninstalling');this.#installed.delete(definition.id);};
 }
 get installed(){return [...this.#installed.values()].map(x=>x.definition);}
 get instances(){return [...this.#mounted.values()].map(x=>({id:x.id,featureId:x.featureId,panel:x.panel}));}
 async mount(featureId,{id,settings={},context}={}){
  if(this.#disposed)throw Error('Feature host disposed');
  if(typeof id!=='string'||!INSTANCE.test(id)||(this.#mounted.has(id)||this.#pending.has(id)))throw new TypeError('Invalid or duplicate feature instance ID');
  const installed=this.#installed.get(featureId);
  if(!installed)throw new TypeError('Feature is not installed');
  const {definition,factory}=installed;
  if(context!==undefined&&(!context||typeof context.bind!=='function'))throw new TypeError('Expected an explicit context owner');
  const pending={featureId,disposeContext:null};
  this.#pending.set(id,pending);
  try {
  // The caller's permission decision is not made by a manifest, factory,
  // browser UI or AI tool. It must originate from a trusted host policy.
  if(await this.#permissions({feature:definition,instanceId:id,permissions:[...definition.permissions]})!==true)
   throw Error('Feature permissions denied');
  if(this.#disposed)throw Error('Feature host disposed');
  if(this.#mounted.has(id))throw Error('Feature instance already mounted');
  const values=connectorData(settings,{maxBytes:100000});
  if(!readOnly(values))throw new TypeError('Feature settings must be an object');
  const panel=this.#createPanel();
  if(!panel||typeof panel.setAttribute!=='function'||typeof panel.append!=='function'||typeof panel.remove!=='function')
   throw new TypeError('Feature host must create a panel-compatible element');
  panel.id='feature-'+id;
  panel.setAttribute('title',definition.title);
  if(definition.view.preferred==='bar')panel.setAttribute('placement','bar');
  else if(definition.view.preferred!=='floating')panel.setAttribute('edge',definition.view.preferred);
  panel.style?.setProperty?.('--w',definition.view.minimumWidth+'px');
  panel.style?.setProperty?.('--h',definition.view.minimumHeight+'px');
  const cleanups=[];
  let view;
  try{
   // Trusted factory provides own content and handlers. There is no dynamic
   // import or eval of the manifest.entry string.
   // Bind only this consumer; the caller owns the shared source and operations.
   const binding=context?.bind();
   if(context!==undefined){
    if(!binding||typeof binding.dispose!=='function')throw new TypeError('Context owner must return a disposable binding');
    pending.disposeContext=()=>binding.dispose();
    cleanups.push(pending.disposeContext);
   }
   view=await factory({panel,settings:values,manifest:definition,...(binding?{context:binding}:{})});
   if(this.#disposed){view?.dispose?.();throw Error('Feature host disposed');}
   if(!view||!view.node||!view.actions||!readOnly(view.actions)||typeof view.dispose!=='function')
    throw new TypeError('Feature factory must return node, actions and dispose');
   cleanups.push(()=>view.dispose());
   for(const operation of definition.operations){
    const action=Object.hasOwn(view.actions,operation.id)?view.actions[operation.id]:null;
    if(!action||['execute','validateInput','validateOutput'].some(key=>typeof action[key]!=='function'))
     throw new TypeError('Missing validated feature action: '+operation.id);
   }
   panel.append(view.node);
   cleanups.push(this.#registry.register({
    id:'features/'+id+'/actions',kind:'feature',
    operations:definition.operations,
    handlers:Object.fromEntries(definition.operations.map(op=>[op.id,view.actions[op.id]]))
   }));
   cleanups.push(registerPanelInstance(this.#registry,{id:'features/'+id+'/panel',panel}));
   this.#root.append(panel);
   const instance={id,featureId,panel,manifest:definition,settings:values,cleanups:[...cleanups].reverse()};
   this.#mounted.set(id,instance);
   return instance;
  }catch(error){
   for(const dispose of cleanups.reverse())try{dispose();}catch{}
   panel.remove();throw error;
  }
  } finally {this.#pending.delete(id);}
 }
 unmount(id){
  const instance=this.#mounted.get(id);
  if(!instance)return false;
  this.#mounted.delete(id);
  for(const cleanup of instance.cleanups??[])try{cleanup();}catch{}
  instance.panel.remove();return true;
 }
 dispose(){if(this.#disposed)return;this.#disposed=true;for(const pending of this.#pending.values())try{pending.disposeContext?.();}catch{}for(const id of [...this.#mounted.keys()])this.unmount(id);this.#installed.clear();}
}
