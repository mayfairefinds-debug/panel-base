import {createRecordComparison} from '../../components/record-comparison.js';
import {element} from '../../atoms/ui.js';
import {input,field,button,select} from '../../atoms/inputs.js';
import {previewGameDesign,validateGameDesign,gameRuntimeHandoff,gameScenarioComparison} from './game-preview.js';
import {gameFields} from './game-fields.js';
import {keyValue} from '../../display/values.js';
export function mountGamePreviewPanel(panel,source){
 let current,inventoryForm,ruleInputs=new Map(),lastRevision,comparison=null,comparisonSequence=0;
 const captures=[];
 const scenario=select([],{label:'Saved design scenario'}),scenarioName=input({'aria-label':'Scenario name',maxlength:120}),scenarioType=select(['solo','parallel','crafting','replacement','player-creation'],{label:'Scenario purpose'});
 const container=select([],{label:'Preview container'});
 const player=select([],{label:'Solo player'}),specialization=select([],{label:'Solo specialization'}),required=select([],{multiple:true,label:'Solo required actions'}),assignmentHost=element('div'),assignmentRows=[];
 const recipe=select([],{label:'Preview recipe'}),permission=select([],{label:'Creation permission'}),activities=select([],{multiple:true,label:'Parallel activities'}),requested=select([],{multiple:true,label:'Requested player definitions'}),quantities=element('div'),rules=element('div'),results=element('div',{'aria-label':'Preview results'}),status=element('output',{role:'status'}),handoff=input({type:'textarea',rows:5,'aria-label':'Runtime handoff'});
 const run=button('Run isolated preview',{onClick:()=>{
  if(!current.project)return;
  try{
   const values=Object.fromEntries([...ruleInputs].map(([key,c])=>[key,c.value===''?null:c.dataset.ruleType==='boolean'?c.value==='true':c.value]));
   const v=inventoryForm.read(),convert=rows=>(rows||[]).map(c=>({id:c.itemId,quantity:c.quantity}));
   const output=previewGameDesign(current.project,{recipeId:recipe.value||null,inventory:convert(v.inventory),loss:convert(v.loss),replacement:convert(v.replacement),values,activities:[...activities.selectedOptions].map(o=>o.value),permissionId:permission.value||null,requested:[...requested.selectedOptions].map(o=>o.value),playerId:player.value||null,specializationId:specialization.value||null,requiredActions:[...required.selectedOptions].map(o=>o.value),assignments:assignmentRows.map(r=>({actorId:r.actor.value,actionId:r.action.value,xp:r.xp.value===''?null:Number(r.xp.value)})),containerId:container.value||null});
   comparison?.dispose();comparison=null;lastRevision=current.revision;results.replaceChildren(element('h3',{},'Isolated results · '+current.project.name+' · revision '+lastRevision));
   const names=new Map(current.project.records.map(r=>[r.id,r.name]));
   results.append(keyValue('Inventory capacity',output.capacity.status),element('p',{},output.capacity.reason));
   results.append(keyValue('Assembly coverage',output.coverage?output.coverage.completed+' / '+output.coverage.total:'No recipe selected'));
   for(const entry of output.coverage?.missing||[])results.append(keyValue('Replacement needed: '+names.get(entry.id),entry.quantity));
   for(const result of output.calculations){results.append(element('h4',{},result.name),keyValue('Status',result.status));for(const value of result.outputs||[])results.append(keyValue(value.label,value.status==='valid'?String(value.value):value.status));if(result.reason)results.append(element('p',{},result.reason));}
   for(const activity of output.activities)results.append(keyValue(activity.name,activity.status+' · parallel '+(activity.parallel??'unknown')+' · XP links '+activity.xp.length));
   for(const row of output.parallel)results.append(keyValue(names.get(row.actorId)+' · '+names.get(row.actionId),row.status+' · independent XP '+(row.xp??'unknown')));
   results.append(keyValue('Player creation',output.creation.status),element('p',{},output.creation.reason),keyValue('Solo viability',output.solo.status),element('p',{},output.solo.reason),...output.issues.map(v=>element('p',{},v)));
   captures.push({id:'preview-'+(++comparisonSequence),label:(scenarioName.value.trim()||'Preview '+comparisonSequence)+' · '+current.project.name,revision:lastRevision,result:structuredClone(output)});
   if(captures.length>2)captures.shift();
   if(captures.length===2){comparison=createRecordComparison(gameScenarioComparison(captures));results.append(comparison);}
   status.textContent='Preview complete. No project writes. Change inputs and rerun to compare novice / experienced or partial-loss cases.';
  }catch(e){status.textContent='Preview failed: '+e.message;}
 }});
  function addAssignment(value={}){
  const records=current?.project?.records||[],actor=select(records.filter(r=>['entity','creature','companion'].includes(r.kind)).map(r=>({value:r.id,label:r.name})),{value:value.actorId,label:'Activity actor'}),action=select(records.filter(r=>r.kind==='action').map(r=>({value:r.id,label:r.name})),{value:value.actionId,label:'Assigned action'}),xp=input({type:'number',min:0,value:value.xp??'','aria-label':'Actor XP input'});
  const row=element('div',{},[field('Actor',actor),field('Action',action),field('Independent XP input',xp),button('Remove assignment',{onClick:()=>{assignmentRows.splice(assignmentRows.indexOf(entry),1);row.remove();}})]),entry={actor,action,xp};assignmentRows.push(entry);assignmentHost.append(row);
 }
 const root=element('section',{className:'section-content'},[field('Saved scenario',scenario),button('Load scenario inputs',{onClick:()=>{const record=current.project?.records.find(r=>r.id===scenario.value&&r.kind==='scenario');if(!record?.properties.inputs){status.textContent='Choose a saved scenario with inputs.';return;}drafts.set(projectId,structuredClone(record.properties.inputs));const s=current;current=null;projectId=null;render(s);scenarioName.value=record.name;scenarioType.value=record.properties.purpose;status.textContent='Scenario loaded; Run remains explicit.';}}),field('Scenario name',scenarioName),field('Purpose',scenarioType),button('Save scenario as new definition',{onClick:()=>{if(!current.project)return;source.edit(current,{type:'record',record:{id:source.newId(),kind:'scenario',name:scenarioName.value.trim(),description:'Saved isolated scenario inputs',references:[],properties:{purpose:scenarioType.value,inputs:capture()}}});}}),element('p',{},'Session-only scenario inputs. Losses and replacements are supplied scenarios, not chosen game probabilities. Blank rule inputs remain unknown.'),field('Recipe',recipe),field('Inventory / container',container),quantities,field('Activities',activities),element('details',{},[element('summary',{},'Solo and independent actor scenarios'),field('Player',player),field('Specialization',specialization),field('Required actions',required),assignmentHost,button('Add actor activity',{onClick:()=>addAssignment()})]),rules,field('Creation permission',permission),field('Requested definitions',requested),run,button('Validate design',{onClick:()=>{try{const {issues}=validateGameDesign(current.project);status.textContent=issues.length?issues.join('\n'):'References and record schema are valid. Game balance / viability still requires authored scenarios.';}catch(e){status.textContent=e.message;}}}),results,button('Export runtime handoff',{onClick:()=>{try{handoff.value=gameRuntimeHandoff(current.project);}catch(e){status.textContent=e.message;}}}),field('Authoring export',handoff),status]);panel.append(root);
 let projectId;
 const drafts=new Map();
 function capture(){return {container:container.value,player:player.value,specialization:specialization.value,required:[...required.selectedOptions].map(o=>o.value),assignments:assignmentRows.map(r=>({actorId:r.actor.value,actionId:r.action.value,xp:r.xp.value})),quantities:inventoryForm?.read(),values:Object.fromEntries([...ruleInputs].map(([k,c])=>[k,c.value])),recipe:recipe.value,permission:permission.value,activities:[...activities.selectedOptions].map(o=>o.value),requested:[...requested.selectedOptions].map(o=>o.value)};}
 function render(s){
  const changedProject=projectId!==s.projectId,changed=current?.revision!==s.revision;if(!changedProject&&!changed){current=s;return;}
  if(projectId)drafts.set(projectId,capture());
  current=s;projectId=s.projectId;run.disabled=!s.project;
  const records=s.project?.records||[],d=drafts.get(projectId)||{};const selectedScenario=scenario.value;scenario.replaceChildren(element('option',{value:''},'Unspecified'),...records.filter(r=>r.kind==='scenario').map(r=>element('option',{value:r.id},r.name)));scenario.value=selectedScenario;
  const update=(control,items,value,multiple=false)=>{control.replaceChildren(...(!multiple?[element('option',{value:''},'Unspecified')]:[]),...items.map(r=>element('option',{value:r.id,selected:multiple?value?.includes(r.id):r.id===value},r.name)));if(!multiple)control.value=value||'';};
  update(container,records.filter(r=>['inventory','container'].includes(r.kind)),d.container);update(player,records.filter(r=>r.kind==='entity'),d.player);update(specialization,records.filter(r=>r.kind==='specialization'),d.specialization);update(required,records.filter(r=>r.kind==='action'),d.required,true);assignmentRows.length=0;assignmentHost.replaceChildren();for(const a of d.assignments||[])addAssignment(a);
  update(recipe,records.filter(r=>r.kind==='recipe'),d.recipe);update(permission,records.filter(r=>r.kind==='permission'),d.permission);update(activities,records.filter(r=>r.kind==='action'),d.activities,true);update(requested,records,d.requested,true);
  inventoryForm=gameFields(['inventory','loss','replacement'].map(key=>({key,label:({inventory:'Available inventory',loss:'Partial material loss',replacement:'Replacement materials'})[key],type:'components'})),d.quantities||{},records);quantities.replaceChildren(inventoryForm.root);
  ruleInputs=new Map();rules.replaceChildren();for(const r of records.filter(r=>r.kind==='rule')){
   const inputs=r.properties.expression?r.properties.inputs||[]:r.properties.input?[{id:r.properties.input,type:'decimal'}]:[];
   for(const spec of inputs){const key=spec.id;if(ruleInputs.has(key))continue;
    const c=spec.type==='boolean'?select([{value:'',label:'Unknown'},{value:'true',label:'True'},{value:'false',label:'False'}],{value:d.values?.[key]??'',label:'Scenario '+key}):input({value:d.values?.[key]??'','aria-label':'Scenario '+key});
    c.dataset.ruleType=spec.type;ruleInputs.set(key,c);rules.append(field(spec.label||key,c));
   }
  }
  if(changedProject){comparison?.dispose();comparison=null;captures.length=0;results.replaceChildren();handoff.value='';lastRevision=null;}else if(lastRevision!==undefined&&lastRevision!==s.revision)status.textContent='Design changed; previous preview is retained at revision '+lastRevision+'. Rerun to refresh.';
 }
 const stop=source.subscribe(render);
 return ()=>{stop();comparison?.dispose();captures.length=0;drafts.clear();root.remove();};
}
