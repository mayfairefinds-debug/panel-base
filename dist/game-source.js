import {DataChannel} from './core/data.js';
import {newGameProject,editGameProject,gameProjectBackup} from './game-project.js';

// Game-specific host adapter. No generic binding registry, DOM or global context.
export function createGameSource(repository,{makeId=()=>crypto.randomUUID()}={}){
 let project=null,sceneId=null,brushId=null,cellIndex=null,revision=0,blocked=false;
 const identity=Object.freeze({});
 const channel=new DataChannel();
 const immutable=value=>{
  if(value&&typeof value==='object'){Object.values(value).forEach(immutable);Object.freeze(value);}
  return value;
 };
 function publish(message=''){
  channel.update({bindingIdentity:identity,sourceId:'game-project',projectId:project?.id??null,revision,
   project:immutable(structuredClone(project)),sceneId,brushId,cellIndex,blocked,message});
 }
 function adopt(next,reset=false){
  const changed=project?.id!==next?.id;
  project=next;revision++;
  if(reset||changed){sceneId=brushId=cellIndex=null;}
  if(!project?.scenes.some(s=>s.id===sceneId)){sceneId=project?.scenes[0]?.id??null;cellIndex=null;}
  if(!project?.tiles.some(t=>t.id===brushId))brushId=null;
 }
 function perform(fn,message){
  if(blocked){publish('Storage unavailable; no changes saved.');return false;}
  try{fn();publish(message);return true;}
  catch(error){publish('Not saved: '+error.message);return false;}
 }
 function requireTarget(target){
  if(!project||target?.bindingIdentity!==identity||target.projectId!==project.id||target.revision!==revision)throw Error('Project target changed; review the current selection');
 }
 function save(next){adopt(repository.save(next));}
 try{adopt(repository.load());publish();}
 catch(error){blocked=true;publish('Saved project could not be read: '+error.message);}
 return Object.freeze({
  get snapshot(){return channel.snapshot;},
  subscribe:(listener,options)=>channel.subscribe(listener,options),
  list:()=>repository.list(),
  create:name=>perform(()=>{adopt(repository.save(newGameProject(name,makeId())),true);},'Project saved locally.'),
  open:id=>perform(()=>{adopt(repository.open(id),true);},'Project opened.'),
  importBackup:text=>perform(()=>{adopt(repository.importBackup(text),true);},'Backup imported; existing projects preserved.'),
  exportBackup(){if(!project)throw Error('Open a project first');return gameProjectBackup(project);},
  newId:makeId,
  edit(target,operation){
   return perform(()=>{requireTarget(target);save(editGameProject(project,operation));
    if(operation.type==='tile')brushId=operation.id;
    if(operation.type==='scene'){sceneId=operation.id;cellIndex=null;}
   },'Project saved locally.');
  },
  selectScene(target,id){if(blocked)return false;try{requireTarget(target);if(!project.scenes.some(s=>s.id===id))return false;sceneId=id;cellIndex=null;publish();return true;}catch{return false;}},
  selectBrush(target,id){if(blocked)return false;try{requireTarget(target);if(id!==null&&!project.tiles.some(t=>t.id===id))return false;brushId=id;publish();return true;}catch{return false;}},
  selectCell(target,id,index){if(blocked)return false;try{requireTarget(target);const s=project.scenes.find(s=>s.id===id);if(!s||!Number.isInteger(index)||index<0||index>=s.cells.length)return false;sceneId=id;cellIndex=index;publish();return true;}catch{return false;}}
 });
}
