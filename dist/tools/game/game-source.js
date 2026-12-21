import {History} from '../../core/collections.js';
import {DataChannel,createScopedContext} from '../../core/data.js';
import {newGameProject,editGameProject,gameProjectBackup,gameFrame,validateGameProject} from './game-project.js';

// Game-specific host adapter. No generic binding registry, DOM or global context.
export function createGameSource(repository,{makeId=()=>crypto.randomUUID()}={}){
 let project=null,sceneId=null,brushId=null,cellIndex=null,revision=0,blocked=false,disposed=false,frameId='base',selection=null;
 let history=null;
 const identity=Object.freeze({});
 let contextOwner=null,operationBinding=null,contextProjectId=null,contextSignature=null;
 const channel=new DataChannel(),subscriptions=new Set();
 const immutable=value=>{
  if(value&&typeof value==='object'){Object.values(value).forEach(immutable);Object.freeze(value);}
  return value;
 };
 function publish(message=''){
  if(disposed)return;
  if(contextProjectId!==(project?.id??null)){
   operationBinding?.dispose();contextOwner?.dispose();contextProjectId=project?.id??null;contextSignature=null;
   contextOwner=project?createScopedContext({sourceId:'game-project',scopeId:project.id}):null;operationBinding=contextOwner?.bind()??null;
  }
  const contextState=blocked?'error':project?'ready':'missing',recordId=project&&!blocked?(selection?.id||project.id):null;
  const signature=JSON.stringify([contextState,selection,sceneId,frameId,brushId,revision]);
  if(contextOwner&&signature!==contextSignature){contextOwner.publish({recordId,revision:blocked?null:revision,state:contextState,error:blocked?message:''});contextSignature=signature;}
  const contextTarget=project&&!blocked?operationBinding.capture():null;
  channel.update({contextTarget,context:operationBinding?.snapshot??null,bindingIdentity:identity,sourceId:'game-project',projectId:project?.id??null,revision,
   frameId,selection:immutable(structuredClone(selection)),canUndo:history?.canUndo??false,canRedo:history?.canRedo??false,project:immutable(structuredClone(project)),sceneId,brushId,cellIndex,blocked,message});
 }
 function adopt(next,reset=false){
  const changed=project?.id!==next?.id;
  project=next;revision++;
  if(reset||changed||!history)history=next?new History(next):null;
  if(reset||changed){sceneId=brushId=cellIndex=null;frameId='base';selection=next?{kind:'project',id:next.id}:null;}
  if(!project?.scenes.some(s=>s.id===sceneId)){sceneId=project?.scenes[0]?.id??null;cellIndex=null;}
  if(!project?.tiles.some(t=>t.id===brushId))brushId=null;
 }
 function perform(fn,message){
  if(disposed)return false;
  if(blocked){publish('Storage unavailable; no changes saved.');return false;}
  try{fn();publish(message);return true;}
  catch(error){publish('Not saved: '+error.message);return false;}
 }
 function requireTarget(target){
  if(disposed||!project||target?.bindingIdentity!==identity||target.projectId!==project.id||target.revision!==revision)throw Error('Project target changed; review the current selection');
  operationBinding.assertCurrent(target.contextTarget);
 }
 function save(next){const saved=repository.save(next);history.commit(saved);adopt(saved);}
 function travel(target,direction){return perform(()=>{requireTarget(target);if(!history[direction==='undo'?'canUndo':'canRedo'])throw Error('No '+direction+' available');const next=history[direction]();try{adopt(repository.save(next));frameId='base';cellIndex=null;selection={kind:'project',id:project.id};}catch(error){history[direction==='undo'?'redo':'undo']();throw error;}},'Project '+direction+' saved locally.');}
 try{adopt(repository.load());publish();}
 catch(error){blocked=true;publish('Saved project could not be read: '+error.message);}
 return Object.freeze({
  get snapshot(){return channel.snapshot;},
  bindContext(){if(disposed||!contextOwner)throw Error('Open a game project before binding');return contextOwner.bind();},
  subscribe(listener,options){if(disposed)throw Error('Game source disposed');const detach=channel.subscribe(listener,options);const stop=()=>{detach();subscriptions.delete(stop);};subscriptions.add(stop);return stop;},
  list:()=>repository.list(),
  create:name=>perform(()=>{adopt(repository.create(newGameProject(name,makeId())),true);},'Project saved locally.'),
  open:id=>perform(()=>{adopt(repository.open(id),true);},'Project opened.'),
  importBackup:text=>perform(()=>{adopt(repository.importBackup(text),true);},'Backup imported; existing projects preserved.'),
  promoteRecovery(target,staged){
   return perform(()=>{
    if(!target||target.bindingIdentity!==identity||target.projectId!==(project?.id??null)||target.revision!==revision)throw Error('Recovery target changed; stage and review again');
    if(project)requireTarget(target);
    // Existing repository import is the sole authoritative write; duplicate IDs never replace.
    adopt(repository.importBackup(gameProjectBackup(validateGameProject(staged))),true);
   },'Recovered references promoted as a separate project. Existing projects preserved.');
  },
  exportRecovery(){return repository.recoveryBackup();},
  exportBackup(){if(!project)throw Error('Open a project first');return gameProjectBackup(project);},
  newId:makeId,
  undo:target=>travel(target,'undo'),
  redo:target=>travel(target,'redo'),
  edit(target,operation){
   return perform(()=>{requireTarget(target);save(editGameProject(project,operation));
    if(operation.type==='tile')brushId=operation.id;
    if(operation.type==='scene'){sceneId=operation.id;cellIndex=null;frameId='base';selection={kind:'scene',id:sceneId};}
    if(operation.type==='record')selection={kind:'record',id:operation.record.id};
   },'Project saved locally.');
  },
  reload(){if(disposed)return false;try{adopt(repository.load(),true);blocked=false;publish('Saved projects reloaded.');return true;}catch(error){blocked=true;publish(error.message);return false;}},
  dispose(){disposed=true;for(const stop of subscriptions)stop();operationBinding?.dispose();contextOwner?.dispose();},
  selectRecord(target,id){try{requireTarget(target);if(!project.records.some(r=>r.id===id))return false;selection={kind:'record',id};cellIndex=null;publish();return true;}catch{return false;}},
  selectProject(target){try{requireTarget(target);selection={kind:'project',id:project.id};cellIndex=null;publish();return true;}catch{return false;}},
  selectPlacement(target,id){try{requireTarget(target);if(!project.placements.some(r=>r.id===id))return false;selection={kind:'placement',id};cellIndex=null;publish();return true;}catch{return false;}},
  selectFrame(target,id){try{requireTarget(target);gameFrame(project.scenes.find(s=>s.id===sceneId),id);frameId=id;cellIndex=null;selection={kind:'scene',id:sceneId};publish();return true;}catch{return false;}},
  selectScene(target,id){if(blocked)return false;try{requireTarget(target);if(!project.scenes.some(s=>s.id===id))return false;sceneId=id;cellIndex=null;frameId='base';selection={kind:'scene',id};publish();return true;}catch{return false;}},
  selectBrush(target,id){if(blocked)return false;try{requireTarget(target);if(id!==null&&!project.tiles.some(t=>t.id===id))return false;brushId=id;if(id!==null)selection={kind:'tile',id};publish();return true;}catch{return false;}},
  selectCell(target,id,index){if(blocked)return false;try{requireTarget(target);const s=project.scenes.find(s=>s.id===id);if(!s||!Number.isInteger(index)||index<0||index>=gameFrame(s,frameId).cells.length)return false;if(gameFrame(s,frameId).loaded===false)return false;sceneId=id;cellIndex=index;selection={kind:'cell',id:id+':'+frameId+':'+index,sceneId:id,frameId,index};publish();return true;}catch{return false;}}
 });
}
