import {validateAssetReference} from '../../core/assets.js';
import {gameRuleConfiguration} from './game-rule.js';
// Game-owned authoring vocabulary. Empty numeric fields are unknown, never defaults.
// References are explicit project record IDs; rules remain authored design data.
const f=(key,label,type='text',extra={})=>({key,label,type,...extra});
const refs=(key,label)=>f(key,label,'refs');
const n=(key,label)=>f(key,label,'number');
const b=(key,label)=>f(key,label,'boolean');
export const GAME_FIELDS=Object.freeze({
 region:[f('terrain','Terrain'),f('climate','Climate'),n('elevation','Elevation'),f('sky','Sky'),f('wind','Wind'),refs('rules','Environmental rules')],
 structure:[f('purpose','Purpose'),refs('scenes','Related definitions'),refs('permissions','Permission rules')],
 layer:[f('channel','Field / terrain channel'),f('unit','Unit'),f('unknownPolicy','Unknown / unloaded policy')],
 asset:[f('assetRef','Pinned artwork','asset-reference'),f('uri','Asset reference'),f('license','License / provenance'),f('mediaType','Media type')],
 note:[f('body','Notebook / research','longtext'),f('provenance','Original source'),refs('subjects','Linked subjects')],
 entity:[refs('baseline','Shared baseline capabilities'),refs('skills','XP skills'),refs('actions','Actions'),refs('inventory','Inventory / containers'),refs('conditions','Conditions')],
 creature:[refs('baseline','Shared baseline capabilities'),refs('skills','Independent XP skills'),refs('behavior','Behavior / roles'),refs('recovery','Recovery rules')],
 item:[f('unit','Unit'),n('mass','Mass per unit'),n('stackLimit','Stack limit'),refs('materials','Materials'),refs('container','Container rules'),refs('effects','Effects')],
 material:[f('unit','Unit'),f('traits','Material traits'),refs('quality','Quality rules'),refs('recovery','Recovery rules')],
 action:[f('activity','Activity'),refs('requires','Requirements'),refs('effects','Effects'),refs('xp','XP growth'),b('parallel','May run alongside other activities')],
 effect:[f('target','Target property'),f('change','Authored change / expression'),f('duration','Duration policy'),refs('conditions','Conditions')],
 ability:[refs('actions','Granted actions'),refs('restrictions','Restrictions'),refs('effects','Effects')],
 skill:[f('growthMode','Growth model','choice',{options:['XP']}),f('xpUnit','XP unit'),refs('growth','XP growth rules'),refs('actions','Contributing activities'),f('attemptPolicy','Difficult attempt policy')],
 growth:[f('input','XP input'),f('output','Growth output'),refs('rules','Growth calculations'),f('curve','Curve policy / notes','longtext'),f('milestones','Authored XP samples','milestones')],
 specialization:[refs('grants','Additional ability grants'),refs('restrictions','Meaningful restrictions'),refs('baseline','Preserved baseline'),f('switching','Switching policy')],
 companion:[refs('entity','Creature / entity'),refs('roles','Roles'),refs('skills','Independent XP skills'),refs('behavior','Behavior rules'),refs('recovery','Recovery rules')],
 team:[refs('members','Companions / player'),refs('restrictions','Composition restrictions'),refs('roles','Roles'),f('solo','Solo viability policy')],
 recovery:[f('method','Recovery method'),refs('conditions','Availability conditions'),refs('effects','Healing / recovery effects'),f('cost','Cost / time policy')],
 condition:[f('trigger','Trigger'),refs('effects','Status effects'),f('expiry','Expiry / removal policy'),refs('recovery','Recovery alternatives')],
 inventory:[n('capacity','Capacity'),f('capacityUnit','Capacity unit'),refs('containers','Containers'),f('stacking','Stacking policy'),refs('restrictions','Inventory restrictions')],
 container:[n('capacity','Capacity'),f('capacityUnit','Capacity unit'),refs('accepts','Accepted items / materials'),f('organization','Organization / holding policy')],
 recipe:[refs('output','Output items'),f('components','Components','components'),f('assembly','Assembly sequence','longtext'),refs('tools','Tools / containers'),refs('skills','Contributing XP skills'),refs('quality','Quality / novice possibilities'),refs('failure','Partial failure / loss'),refs('recovery','Recovery / replacement rules')],
 quality:[f('measure','Quality measure'),f('outcomes','Authored outcomes','longtext'),refs('rules','Quality calculations'),f('novice','Novice high-quality possibility')],
 failure:[f('trigger','Failure condition'),f('loss','Material loss policy'),refs('rules','Loss calculations'),refs('recovery','Recovery / replacement')],
 economy:[f('currency','Currency / exchange unit'),refs('sources','Sources'),refs('sinks','Sinks'),refs('rules','Progression / exchange rules')],
 relationship:[refs('from','From records'),refs('to','To records'),f('relation','Relationship'),f('constraint','Constraint')],
 rule:[f('input','Input name'),f('operator','Operation','choice',{options:['add','sub','mul','div','min','max','gte','lte','eq']}),n('operand','Operand'),f('unit','Input unit'),f('purpose','Rule purpose'),f('missing','Unknown-input policy'),f('inputs','Conditional rule inputs','rule-inputs'),f('expression','Conditional expression','expression'),f('outputType','Conditional output type','choice',{options:['decimal','boolean']}),f('outputUnit','Conditional output unit')],
 scenario:[f('purpose','Scenario purpose','choice',{options:['solo','parallel','crafting','replacement','player-creation']}),refs('subjects','Subjects'),refs('rules','Rules to evaluate'),f('expected','Expected observations','longtext')],
 permission:[f('scope','Allowed creation / edit scope'),refs('allows','Allowed actions / definitions'),refs('denies','Restrictions'),f('policy','Permission policy')]
});
export const GAME_KINDS=Object.freeze(Object.keys(GAME_FIELDS));
export function validateDefinitionFields(record,records){
 const schema=GAME_FIELDS[record.kind];
 if(!schema)throw Error('Unknown definition kind');
 if(record.kind==='rule'&&record.properties.expression)gameRuleConfiguration(record);
 if(record.kind==='scenario'&&record.properties.inputs){const v=record.properties.inputs;if(typeof v!=='object'||Array.isArray(v))throw Error('Invalid scenario inputs');for(const key of ['recipe','container','player','specialization','permission'])if(v[key]&&!records.has(v[key]))throw Error('Unknown scenario target');for(const key of ['activities','requested','required'])if(v[key]&&(!Array.isArray(v[key])||v[key].some(id=>!records.has(id))))throw Error('Unknown scenario reference');for(const rows of Object.values(v.quantities||{}))if(!Array.isArray(rows)||rows.some(c=>!records.has(c.itemId)||!Number.isSafeInteger(c.quantity)||c.quantity<1))throw Error('Invalid scenario quantities');for(const a of v.assignments||[])if(!records.has(a.actorId)||!records.has(a.actionId))throw Error('Unknown scenario actor / action');}
 for(const field of schema){
  const v=record.properties[field.key];if(v===undefined||v===null)continue;
  if(field.type==='rule-inputs'&&(!Array.isArray(v)||v.length>32||v.some(i=>!i||typeof i.id!=='string'||! /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(i.id)||!['decimal','boolean'].includes(i.type)||i.unit!==undefined&&i.unit!==null&&typeof i.unit!=='string')||new Set(v.map(i=>i.id)).size!==v.length))throw Error('Invalid typed rule inputs');
  if(field.type==='expression'&&(!v||typeof v!=='object'||Array.isArray(v)))throw Error('Invalid rule expression');
  if(field.type==='milestones'&&(!Array.isArray(v)||v.length>256||v.some((point,i)=>!point||!Number.isFinite(point.xp)||point.xp<0||!Number.isFinite(point.output)||i>0&&point.xp<=v[i-1].xp)))throw Error('XP samples require at most 256 strictly increasing nonnegative XP inputs and finite outputs');
  if(field.type==='asset-reference')validateAssetReference(v);
  if(field.type==='number'&&(!Number.isFinite(v)))throw Error(field.label+' must be a finite number');
  if(field.type==='boolean'&&typeof v!=='boolean')throw Error(field.label+' must be boolean');
  if(['text','longtext','choice'].includes(field.type)&&typeof v!=='string')throw Error(field.label+' must be text');
  if(field.type==='choice'&&!field.options.includes(v))throw Error('Invalid '+field.label);
  if(field.type==='refs'&&(!Array.isArray(v)||v.some(id=>typeof id!=='string'||!records.has(id))||new Set(v).size!==v.length))throw Error('Missing / duplicate '+field.label+' reference');
  if(field.type==='components'&&(!Array.isArray(v)||v.length>200||v.some(c=>!c||!records.has(c.itemId)||!Number.isSafeInteger(c.quantity)||c.quantity<1)))throw Error('Components require existing items and positive whole quantities');
 }
}
export function definitionReferences(record){
 const scenario=record.kind==='scenario'?record.properties.inputs:null;
 const scenarioRefs=scenario?[...['recipe','container','player','specialization','permission'].map(k=>scenario[k]).filter(Boolean),...['activities','requested','required'].flatMap(k=>scenario[k]||[]),...Object.values(scenario.quantities||{}).flatMap(rows=>rows.map(c=>c.itemId)),...(scenario.assignments||[]).flatMap(a=>[a.actorId,a.actionId])]:[];
 return [...new Set([...scenarioRefs,...(record.references||[]),...GAME_FIELDS[record.kind].flatMap(f=>f.type==='refs'?record.properties[f.key]||[]:f.type==='components'?(record.properties[f.key]||[]).map(c=>c.itemId):[])])];
}
