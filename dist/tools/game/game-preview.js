import {recordComparison} from '../../core/record-comparison.js';
import {gameRuleConfiguration} from './game-rule.js';
import {validateGameProject,gameProjectBackup} from './game-project.js';
import {definitionReferences} from './game-definitions.js';
import {evaluateCollection} from '../../core/collection-builder.js';
import {collectionCompletion} from '../../core/collection-completion.js';
import {evaluateConditionalCalculation} from '../../core/conditional-calculation.js';
// Preview is a copied design snapshot plus explicit scenario inputs. No repository or operations.
export function validateGameDesign(project){
 const p=validateGameProject(project),issues=[];
 for(const r of p.records){
  const props=r.properties;
  if(r.kind==='skill'&&props.growthMode!=='XP')issues.push(r.name+': XP growth is unspecified');
  if(r.kind==='specialization'&&(!(props.grants?.length)||!(props.restrictions?.length)))issues.push(r.name+': author both grants and restrictions');
  if(r.kind==='recipe'&&!(props.components?.length))issues.push(r.name+': no assembly components');
  if(r.kind==='rule'&&!props.expression&&(!props.input||!props.operator||props.operand===undefined))issues.push(r.name+': incomplete calculation');
  for(const ref of definitionReferences(r))if(ref===r.id)issues.push(r.name+': self reference requires review');
 }
 return {project:p,issues};
}
export function previewGameDesign(project,{recipeId=null,inventory=[],loss=[],replacement=[],values={},activities=[],permissionId=null,requested=[],playerId=null,specializationId=null,requiredActions=[],assignments=[],containerId=null}={}){
 const {project:p,issues}=validateGameDesign(project),byId=new Map(p.records.map(r=>[r.id,r]));
 function quantities(entries){if(!Array.isArray(entries)||entries.some(v=>!byId.has(v.id)))throw Error('Unknown inventory record');return collectionCompletion({mode:'quantity',present:entries}).unrelated;}
 const present=quantities(inventory),lost=quantities(loss),added=quantities(replacement),counts=new Map(present.map(v=>[v.id,v.quantity]));
 for(const v of lost){if(v.quantity>(counts.get(v.id)||0))throw Error('Material loss exceeds available inventory');counts.set(v.id,counts.get(v.id)-v.quantity);}
 for(const v of added){const count=(counts.get(v.id)||0)+v.quantity;if(!Number.isSafeInteger(count))throw Error('Inventory overflow');counts.set(v.id,count);}
 let capacity={status:'unknown',reason:'No explicit inventory/container capacity selected'};
 if(containerId!==null){const c=byId.get(containerId);if(!c||!['inventory','container'].includes(c.kind))throw Error('Unknown container');
  const cap=c.properties.capacity,unit=c.properties.capacityUnit;
  if(unit!=='units'||!Number.isSafeInteger(cap)||cap<0)capacity={status:'unknown',reason:'Only an explicitly authored whole-unit capacity is evaluated; other dimensions require a mapped rule'};
  else {const evaluation=evaluateCollection({label:c.name,items:[...counts.keys()].map(id=>({id,label:byId.get(id).name})),entries:[...counts].filter(([,q])=>q>0).map(([id,quantity])=>({id,quantity})),constraints:[{id:'capacity',label:'Authored whole-unit capacity',metric:'units',max:cap,mode:'block'}]});capacity={status:evaluation.canApply?'within-capacity':'over-capacity',units:evaluation.units,limit:cap,reason:'Explicit units capacity; stacking / mass / volume are not inferred'};}
 }
 const recipe=recipeId===null?null:byId.get(recipeId);if(recipeId!==null&&recipe?.kind!=='recipe')throw Error('Unknown recipe');
 const coverage=recipe?collectionCompletion({mode:'quantity',targets:(recipe.properties.components||[]).map(c=>({id:c.itemId,quantity:c.quantity})),present:[...counts].map(([id,quantity])=>({id,quantity}))}):null;
 const calculations=p.records.filter(r=>r.kind==='rule').map(r=>{
  const props=r.properties;
  if(props.expression){try{const config=gameRuleConfiguration(r);return {id:r.id,name:r.name,...evaluateConditionalCalculation(config,Object.fromEntries(config.inputs.map(i=>[i.id,values[i.id]??null])))};}catch(e){return {id:r.id,name:r.name,status:'invalid',reason:e.message};}}
  if(!props.input||!props.operator||props.operand===undefined)return {id:r.id,name:r.name,status:'unknown',reason:'Rule is incomplete'};
  const dimension={unit:props.unit||null,currency:null},comparison=['gte','lte','eq'].includes(props.operator);
  // Existing bounded evaluator owns arithmetic, unknowns and diagnostics. Scalar multiplication/division stay explicit.
  const scalar=['mul','div'].includes(props.operator),operandDimension=scalar?{unit:null,currency:null}:dimension;
  const config={version:1,id:'preview',label:r.name,rounding:{places:6,mode:'halfEven',stage:'output'},inputs:[{id:'value',label:props.input,type:'decimal',dimension,min:'-1000000000',max:'1000000000',maxPlaces:6}],definitions:[],eligibility:[],outputs:[{id:'result',label:r.name,type:comparison?'boolean':'decimal',...(!comparison?{dimension}:{}),expression:{op:props.operator,args:[{ref:'value'},{literal:{type:'decimal',value:String(props.operand),dimension:operandDimension}}]}}]};
  try{return {id:r.id,name:r.name,...evaluateConditionalCalculation(config,{value:values[props.input]??null})};}catch(e){return {id:r.id,name:r.name,status:'invalid',reason:e.message};}
 });
 if(!Array.isArray(activities)||activities.some(id=>byId.get(id)?.kind!=='action'))throw Error('Unknown activity');
 const activityResults=activities.map(id=>{const r=byId.get(id);return {id,name:r.name,parallel:r.properties.parallel??null,effects:r.properties.effects||[],xp:r.properties.xp||[],status:r.properties.parallel===false&&activities.length>1?'conflict':r.properties.parallel===undefined&&activities.length>1?'unknown':'configured'};});
 let creation={status:'unknown',reason:'Choose an authored permission definition'};
 if(permissionId!==null){const r=byId.get(permissionId);if(r?.kind!=='permission'||!Array.isArray(requested)||requested.some(id=>!byId.has(id)))throw Error('Invalid creation scope');
  const denied=requested.filter(id=>(r.properties.denies||[]).includes(id)||!(r.properties.allows||[]).includes(id));
  creation={status:denied.length?'restricted':'allowed',denied,reason:'Preview of explicit allow / deny lists only; host authorization is separate'};
 }
 const granted=new Set(),restricted=new Set(),visited=new Set();
 function grant(id){if(visited.has(id))return;visited.add(id);const r=byId.get(id);if(!r)throw Error('Unknown capability reference');
  if(r.kind==='action')granted.add(id);
  for(const key of ['baseline','grants','actions'])for(const next of r.properties[key]||[])grant(next);
  for(const next of r.properties.restrictions||[])restricted.add(next);
 }
 if(playerId!==null){if(byId.get(playerId)?.kind!=='entity')throw Error('Unknown player definition');grant(playerId);}
 if(specializationId!==null){if(byId.get(specializationId)?.kind!=='specialization')throw Error('Unknown specialization');grant(specializationId);}
 if(!Array.isArray(requiredActions)||requiredActions.some(id=>byId.get(id)?.kind!=='action'))throw Error('Unknown solo requirement');
 const missing=requiredActions.filter(id=>!granted.has(id)||restricted.has(id));
 const solo={status:!playerId||!requiredActions.length?'unknown':missing.length?'missing-capabilities':'covered',missing,granted:[...granted],restricted:[...restricted],reason:'Explicit baseline + grants minus direct action restrictions. This is capability coverage, not combat balance or inferred healing viability.'};
 if(!Array.isArray(assignments)||assignments.length>100)throw Error('Invalid parallel assignments');
 const parallel=assignments.map(({actorId,actionId,xp})=>{
  const actor=byId.get(actorId),action=byId.get(actionId);if(!actor||!['entity','creature','companion'].includes(actor.kind)||action?.kind!=='action'||xp!==null&&(!Number.isFinite(xp)||xp<0))throw Error('Invalid actor / activity / XP input');
  return {actorId,actionId,xp,status:action.properties.parallel===true?'configured':action.properties.parallel===false&&assignments.length>1?'conflict':'unknown',effects:action.properties.effects||[]};
 });
 return structuredClone({issues,coverage,inventory:[...counts].map(([id,quantity])=>({id,quantity})),calculations,activities:activityResults,creation,solo,parallel,capacity});
}
export function gameRuntimeHandoff(project){const {issues}=validateGameDesign(project);return JSON.stringify({format:'panelbase-game-design-handoff',version:1,boundary:'Authoring definitions only; no runtime state or execution grant',issues,backup:JSON.parse(gameProjectBackup(project))});}

// Explicit typed projections into the existing comparison contract. Outputs are
// observations at captured revisions, never a balance score or inferred outcome.
export function gameScenarioComparison(samples){
 const specs=[['revision','Design revision','number'],['capacity','Inventory capacity','text'],['covered','Covered component units','number'],['required','Required component units','number'],['creation','Creation scope','text'],['solo','Solo capability coverage','text'],['issues','Design warnings','number']];
 return recordComparison({label:'Captured scenario comparison',fields:specs.map(([id,label])=>({id,label})),records:samples.map(({id,label,revision,result})=>({id,label:label.slice(0,200),mapping:Object.fromEntries(specs.map(([id])=>[id,id])),values:{revision:{type:'number',value:revision},capacity:{type:'text',value:result.capacity.status},covered:{type:'number',value:result.coverage?.completed??null},required:{type:'number',value:result.coverage?.total??null},creation:{type:'text',value:result.creation.status},solo:{type:'text',value:result.solo.status},issues:{type:'number',value:result.issues.length}}}))});
}
