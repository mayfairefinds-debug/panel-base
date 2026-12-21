import {element} from '../../atoms/ui.js';
import {button} from '../../atoms/inputs.js';
import {gameFrame} from './game-project.js';
import {GAME_FIELDS} from './game-definitions.js';
import {gameFields} from './game-fields.js';
import {createRecordDetails} from '../../components/record-details.js';
const text=(key,label)=>({key,label,type:'text'}),num=(key,label)=>({key,label,type:'number'}),bool=(key,label)=>({key,label,type:'boolean'});
export function gameInspection(s){
 const p=s.project,t=s.selection;if(!p||!t)return null;
 if(t.kind==='project')return {title:p.name,values:{name:p.name},schema:[text('name','Name')],operation:v=>({type:'rename',kind:'project',name:v.name})};
 if(t.kind==='scene'){
  const scene=p.scenes.find(v=>v.id===t.id);if(!scene)return null;
  return {title:scene.name,values:{...scene,parentId:scene.parentId||''},schema:[text('name','Name'),num('x','World X'),num('y','World Y'),num('elevation','Scene elevation'),num('cellSize','Base cell size in project units'),{key:'parentId',label:'Region / reusable structure',type:'choice',options:[{value:'',label:'Unassigned'},...p.records.filter(r=>['region','structure'].includes(r.kind)).map(r=>({value:r.id,label:r.name}))]}],operation:v=>({type:'scene-properties',id:scene.id,properties:{name:v.name,x:v.x,y:v.y,elevation:v.elevation,cellSize:v.cellSize,parentId:v.parentId||null}})};
 }
 if(t.kind==='tile'){const tile=p.tiles.find(v=>v.id===t.id);return tile?{title:tile.name,values:tile,schema:[text('name','Name'),bool('walkable','Walkable')],operation:v=>({type:'tile-properties',id:tile.id,properties:{name:v.name,walkable:v.walkable}})}:null;}
 if(t.kind==='cell'){
  const scene=p.scenes.find(v=>v.id===t.sceneId);if(!scene)return null;const frame=gameFrame(scene,t.frameId);
  return {title:scene.name+' · '+t.frameId+' · cell '+(t.index+1),values:frame.overrides[t.index]||{},schema:[bool('walkable','Cell walkable override'),bool('protected','Protect authored content'),num('height','Height / elevation'),text('terrain','Terrain'),text('climate','Climate'),num('temperature','Temperature'),num('moisture','Moisture'),text('wind','Wind'),text('sky','Sky'),text('road','Road'),{key:'permissionId',label:'Permission definition',type:'choice',options:p.records.filter(r=>r.kind==='permission').map(r=>({value:r.id,label:r.name}))}],operation:v=>({type:'cell-properties',sceneId:scene.id,frameId:t.frameId,index:t.index,properties:v})};
 }
 if(t.kind==='record'){const record=p.records.find(v=>v.id===t.id);if(!record)return null;return {title:record.name,values:{...record.properties,name:record.name,description:record.description,references:record.references},schema:[text('name','Name'),{key:'description',label:'Description / research',type:'longtext'},{key:'references',label:'Related definitions',type:'refs'},...GAME_FIELDS[record.kind]],operation:v=>{const {name,description,references,...properties}=v;return {type:'record',record:{...record,name,description:description||'',references:references||[],properties}};}};}
 if(t.kind==='placement'){const v=p.placements.find(r=>r.id===t.id);if(!v)return null;return {title:'Structure placement '+v.id,values:v,schema:[num('x','Placement X'),num('y','Placement Y')],operation:values=>({type:'placement-properties',id:v.id,properties:{x:values.x,y:values.y}})};}
 return null;
}
export function mountGameInspectorPanel(panel,source){
 const host=element('div'),status=element('output',{role:'status','aria-live':'polite'}),drafts=new Map();let current,form,activeKey,detail;
 const apply=button('Apply properties',{onClick:()=>{
  if(!current||!form)return;try{
   const d=drafts.get(activeKey),values=form.read();
   if(source.edit(d.target,current.operation(values))){drafts.delete(activeKey);activeKey=null;render(source.snapshot);}else status.textContent=source.snapshot.message;
  }catch(e){status.textContent=e.message;}
 }});
 const review=button('Review draft against current record',{onClick:()=>{
  if(!current||!form)return;const d=drafts.get(activeKey),latest=source.snapshot;
  const selectedKey=latest.projectId+':'+JSON.stringify(latest.selection);if(selectedKey!==activeKey){status.textContent='Select the original draft target first.';return;}
  const actual=gameInspection(latest);
  if(JSON.stringify(actual?.values)!==JSON.stringify(d.baseValues)){status.textContent='The authoritative record changed. Draft retained; inspect the current record before deciding which values to keep.';return;}
  d.target=latest;status.textContent='Current record matches the draft base. Reviewed at revision '+latest.revision+'; Apply remains explicit.';
 }});
 const reset=button('Discard draft and load current',{onClick:()=>{drafts.delete(activeKey);activeKey=null;render(source.snapshot);}});
 const root=element('section',{className:'section-content'},[host,apply,review,reset,status]);panel.append(root);
 function render(s){
  const key=s.projectId+':'+JSON.stringify(s.selection),inspection=gameInspection(s);apply.disabled=!inspection||s.blocked;
  if(activeKey===key&&current){if(drafts.get(key)?.dirty){status.textContent=drafts.get(key).target.revision!==s.revision?'Draft preserved; project revision changed. Discard and review before Apply.':'Unsaved draft';return;}}
  if(activeKey&&form&&drafts.get(activeKey)?.dirty)drafts.get(activeKey).values=form.read();
  detail?.dispose();host.replaceChildren();activeKey=key;current=inspection;form=null;
  if(!inspection){host.append(element('p',{},'Select a project, scene, cell, structure or definition.'));return;}
  let d=drafts.get(key);if(!d||!d.dirty){d={target:s,values:structuredClone(inspection.values),baseValues:structuredClone(inspection.values),dirty:false};drafts.set(key,d);}
  detail=createRecordDetails({fields:[{key:'identity',label:'Bound identity',type:'text'},{key:'revision',label:'Draft revision',type:'number'}],values:{identity:s.projectId+' / '+s.selection.id,revision:d.target.revision}});
  form=gameFields(inspection.schema,d.values,s.project.records,()=>{d.dirty=true;d.values=form.read();status.textContent='Unsaved draft';});
  host.append(element('h3',{},inspection.title),detail,form.root);status.textContent=d.dirty?'Unsaved draft restored':'';
 }
 const stop=source.subscribe(render);
 return ()=>{stop();detail?.dispose();drafts.clear();root.remove();};
}
