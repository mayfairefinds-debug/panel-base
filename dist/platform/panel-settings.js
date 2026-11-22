import {panelLayout} from '../core/panel-settings.js';
export function panelSettingsRepository({storage=()=>localStorage,namespace='base-panel-settings-v1'}={}){
 const key=scope=>{if(!scope||![scope.userId,scope.workspaceId].every(v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v)))throw new TypeError('User and workspace scope required');return `${namespace}:${scope.userId}:${scope.workspaceId}`;};
 return {read(scope){const value=storage().getItem(key(scope));return value?panelLayout(JSON.parse(value)):null;},write(scope,value){storage().setItem(key(scope),JSON.stringify(panelLayout(value)));}};
}
/** Host supplies a workspace controller; this adapter alone owns durable I/O. */
export function bindPanelSettings({root,workspace,repository=panelSettingsRepository(),defaults={},onError=()=>{}}){
 let scope=null,initial,applying=false;const abort=new AbortController();
 const save=()=>{if(!scope||applying||workspace.groupOperationActive)return;try{repository.write(scope,workspace.snapshot());}catch{onError('Panel placement could not be saved on this device.');}};
 root.addEventListener('panel-change',save,{signal:abort.signal});
 root.addEventListener('workspace-settings-change',save,{signal:abort.signal});
 return {
  connect(next){
   scope=null;if(!initial){initial=workspace.snapshot();for(const panel of initial.panels)Object.assign(panel,defaults[panel.id]||{});}
   applying=true;try{workspace.applyLayout(initial);let saved;try{saved=repository.read(next);}catch{onError('Saved panel settings could not be read. Default positions are shown.');}
    if(saved)workspace.applyLayout(saved);scope={userId:next.userId,workspaceId:next.workspaceId};
   }finally{applying=false;}
  },
  disconnect(){save();scope=null;},dispose(){save();scope=null;abort.abort();},
 };
}
