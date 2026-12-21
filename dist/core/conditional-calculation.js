import { copyFieldValue } from './input-information.js';

/** Fixed implementation bounds; callers may tighten input bounds, never raise these. */
export const CONDITIONAL_CALCULATION_LIMITS=Object.freeze({
 magnitude:1000000000,places:6,rationalBits:256,inputs:32,definitions:64,eligibility:16,outputs:16,
 depth:16,nodes:512,operations:256,bytes:32768,id:64,label:200,reason:500,unit:80,choices:16,args:8,
 dataDepth:64,dataNodes:8192,decimalCharacters:18,
});
const L=CONDITIONAL_CALCULATION_LIMITS;
const MODES=['halfEven','halfAwayFromZero','towardZero','floor','ceil'];
const ARITH=['add','sub','mul','div','min','max'],COMPARE=['eq','neq','lt','lte','gt','gte'];
const OPS=[...ARITH,...COMPARE,'and','or','not','if'];
const scalar=Object.freeze({unit:null,currency:null});
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const text=(value,max)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw new TypeError('Invalid bounded calculation text');return value;};
const id=value=>{text(value,L.id);if(!/^[A-Za-z][A-Za-z0-9_-]*$/.test(value))throw new TypeError('Invalid calculation identifier');return value;};
const record=(value,keys,required=keys)=>{
 if(!value||Array.isArray(value)||typeof value!=='object'||Object.keys(value).some(key=>!keys.includes(key))||required.some(key=>!Object.hasOwn(value,key)))throw new TypeError('Invalid calculation object fields');
};
const list=(value,max,min=0)=>{if(!Array.isArray(value)||value.length<min||value.length>max)throw new TypeError('Calculation list exceeds bounds');return value;};
function dataCopy(input){
 const seen=new Set();let count=0,characters=0;
 const size=value=>{characters+=value.length;if(characters>L.bytes)throw new TypeError('Calculation data exceeds size limit');};
 function copy(value,depth){
  if(++count>L.dataNodes||depth>L.dataDepth)throw new TypeError('Calculation data exceeds structural bounds');
  if(value===null||typeof value==='boolean')return value;
  if(typeof value==='string'){size(value);return value;}
  if(typeof value==='number'&&Number.isFinite(value))return value;
  if(typeof value!=='object'||seen.has(value))throw new TypeError('Calculation requires acyclic data only');
  const array=Array.isArray(value),proto=Object.getPrototypeOf(value);
  if(array?proto!==Array.prototype:proto!==Object.prototype&&proto!==null)throw new TypeError('Calculation requires plain data');
  const keys=Reflect.ownKeys(value);if(keys.length>L.dataNodes||array&&(value.length>L.dataNodes||keys.length!==value.length+1))throw new TypeError('Calculation arrays must be dense and bounded');
  seen.add(value);const entries=[];
  for(const key of keys){
   if(typeof key!=='string')throw new TypeError('Calculation symbol keys reject');
   if(!array)size(key);
   const descriptor=Object.getOwnPropertyDescriptor(value,key);
   if(!Object.hasOwn(descriptor,'value'))throw new TypeError('Calculation accessors reject');
   if(array&&key==='length')continue;
   if(array&&(key!==String(entries.length)||entries.length>=value.length))throw new TypeError('Invalid calculation array index');
   entries.push([key,copy(descriptor.value,depth+1)]);
  }
  seen.delete(value);
  if(array){const result=[];for(const [key,item] of entries)result[key]=item;return result;}
  return Object.fromEntries(entries);
 }
 const result=copy(input,0);
 if(new TextEncoder().encode(JSON.stringify(result)).length>L.bytes)throw new TypeError('Calculation data exceeds byte limit');
 return result;
}
class Fault extends Error{constructor(code,message){super(message);this.code=code;}}
const abs=n=>n<0n?-n:n;
function rational(n,d=1n){
 if(d===0n)throw new Fault('division_by_zero','Division by zero');
 if(d<0n){n=-n;d=-d;}
 let a=abs(n),b=d;while(b){const next=a%b;a=b;b=next;}n/=a;d/=a;
 if(abs(n).toString(2).length>L.rationalBits||d.toString(2).length>L.rationalBits)throw new Fault('rational_limit','Exact rational exceeds complexity limit');
 if(abs(n)>BigInt(L.magnitude)*d)throw new Fault('numeric_range','Calculation exceeds magnitude limit');
 return {n,d};
}
function decimal(value,places=L.places){
 if(typeof value!=='string'||value.length>L.decimalCharacters||! /^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(value))throw new TypeError('Use a plain decimal string');
 const [whole,fraction='']=value.split('.');if(fraction.length>places)throw new TypeError('Decimal exceeds declared fractional places');
 return rational(BigInt(whole+fraction),10n**BigInt(fraction.length));
}
const compare=(a,b)=>{const difference=a.n*b.d-b.n*a.d;return difference<0n?-1:difference>0n?1:0;};
function round(value,{places,mode}){
 const factor=10n**BigInt(places),scaled=value.n*factor,negative=scaled<0n,sign=negative?-1n:1n;
 let whole=scaled/value.d;const rem=abs(scaled%value.d);
 if(rem){
  const tie=rem*2n===value.d,above=rem*2n>value.d;
  if(mode==='floor'&&negative||mode==='ceil'&&!negative||mode==='halfAwayFromZero'&&(tie||above)||mode==='halfEven'&&(above||tie&&abs(whole)%2n===1n))whole+=sign;
 }
 return rational(whole,factor);
}
function decimalText(value,places){
 const integer=value.n*10n**BigInt(places)/value.d,negative=integer<0n,raw=abs(integer).toString().padStart(places+1,'0');
 return (negative?'-':'')+(places?raw.slice(0,-places)+'.'+raw.slice(-places):raw);
}
function dimension(value){
 record(value,['unit','currency']);
 if(value.unit!==null)text(value.unit,L.unit);
 if(value.currency!==null&&(typeof value.currency!=='string'||! /^[A-Z]{3}$/.test(value.currency)))throw new TypeError('Explicit uppercase currency required');
 return value;
}
const sameDimension=(a,b)=>a.unit===b.unit&&a.currency===b.currency;
const isScalar=d=>sameDimension(d,scalar);
const compatible=(a,b)=>a.type===b.type&&(a.type!=='decimal'||sameDimension(a.dimension,b.dimension));
function policy(value,base){
 record(value,base?['places','mode']:['places','mode','stage'],base?[]:['places','mode','stage']);
 const result={...(base??{}),...value};
 if(!Number.isInteger(result.places)||result.places<0||result.places>L.places||!MODES.includes(result.mode)||!['output','operation'].includes(result.stage))throw new TypeError('Invalid calculation rounding policy');
 return result;
}
function prepare(input){
 const config=dataCopy(input);record(config,['version','id','label','rounding','inputs','definitions','eligibility','outputs']);
 if(config.version!==1)throw new TypeError('Unsupported calculation version');id(config.id);text(config.label,L.label);policy(config.rounding);
 const inputs=new Map(),definitions=new Map(),names=new Set();
 const unique=(name,set)=>{id(name);if(set.has(name))throw new TypeError('Duplicate calculation identifier');set.add(name);};
 for(const item of list(config.inputs,L.inputs)){
  if(item.type==='decimal'){
   record(item,['id','label','type','dimension','min','max','maxPlaces']);dimension(item.dimension);
   if(!Number.isInteger(item.maxPlaces)||item.maxPlaces<0||item.maxPlaces>L.places)throw new TypeError('Invalid input precision');
   if(compare(decimal(item.min,item.maxPlaces),decimal(item.max,item.maxPlaces))>0)throw new TypeError('Reversed input bounds');
  }else if(item.type==='boolean')record(item,['id','label','type']);
  else if(item.type==='choice'){
   record(item,['id','label','type','options']);const options=new Set();for(const option of list(item.options,L.choices,1)){record(option,['id','label']);unique(option.id,options);text(option.label,L.label);}
  }else throw new TypeError('Explicit calculation input type required');
  unique(item.id,names);text(item.label,L.label);inputs.set(item.id,item);
 }
 for(const def of list(config.definitions,L.definitions)){record(def,['id','expression']);unique(def.id,names);definitions.set(def.id,def);}
 let nodes=0,operations=0;
 function shape(node,depth=1){
  if(++nodes>L.nodes||depth>L.depth)throw new TypeError('Expression exceeds node/depth limit');
  if(Object.hasOwn(node??{},'ref')){record(node,['ref']);id(node.ref);if(!names.has(node.ref))throw new TypeError('Unknown calculation reference');}
  else if(Object.hasOwn(node??{},'literal')){
   record(node,['literal']);const literal=node.literal;
   if(literal?.type==='decimal'){record(literal,['type','value','dimension']);dimension(literal.dimension);decimal(literal.value);}
   else if(literal?.type==='boolean'){record(literal,['type','value']);if(typeof copyFieldValue(literal.value)!=='boolean')throw new TypeError('Invalid boolean literal');}
   else if(literal?.type==='choice'){record(literal,['type','value']);id(copyFieldValue(literal.value));}
   else throw new TypeError('Invalid typed calculation literal');
  }else{
   record(node,['op','args']);if(!OPS.includes(node.op)||++operations>L.operations)throw new TypeError('Invalid operator or operation limit');
   const count=node.op==='not'?1:node.op==='if'?3:2,variable=['min','max','and','or'].includes(node.op);
   list(node.args,variable?L.args:count,count);for(const arg of node.args)shape(arg,depth+1);
  }
 }
 const gateIds=new Set(),outputIds=new Set();
 for(const def of definitions.values())shape(def.expression);
 for(const gate of list(config.eligibility,L.eligibility)){record(gate,['id','test','reason']);unique(gate.id,gateIds);text(gate.reason,L.reason);shape(gate.test);}
 for(const output of list(config.outputs,L.outputs,1)){
  record(output,['id','label','type','dimension','expression','rounding'],['id','label','type','expression']);unique(output.id,outputIds);text(output.label,L.label);
  if(output.type==='decimal')dimension(output.dimension);else if(output.type!=='boolean'||Object.hasOwn(output,'dimension'))throw new TypeError('Invalid output type/dimension');
  if(output.rounding!==undefined)policy(output.rounding,config.rounding);shape(output.expression);
 }
 const active=new Set(),defTypes=new Map(),types=new WeakMap();
 function definitionType(name){
  if(active.has(name))throw new TypeError('Cyclic calculation reference');
  if(!defTypes.has(name)){active.add(name);defTypes.set(name,infer(definitions.get(name).expression));active.delete(name);}return defTypes.get(name);
 }
 function infer(node){
  let result;
  if(Object.hasOwn(node,'ref')){const item=inputs.get(node.ref);result=item?{type:item.type,...(item.type==='decimal'?{dimension:item.dimension}:{}),height:1}:definitionType(node.ref);if(!item)result={...result,height:result.height+1};}
  else if(Object.hasOwn(node,'literal'))result={type:node.literal.type,...(node.literal.type==='decimal'?{dimension:node.literal.dimension}:{}),height:1};
  else{
   const args=node.args.map(infer),op=node.op,height=1+Math.max(...args.map(arg=>arg.height));
   if(ARITH.includes(op)||['lt','lte','gt','gte'].includes(op)){
    if(args.some(arg=>arg.type!=='decimal'))throw new TypeError('Arithmetic/ordered comparison requires decimals');
    let dim=args[0].dimension;
    if(op==='mul'){
     if(!isScalar(dim)&&!isScalar(args[1].dimension))throw new TypeError('Multiplication requires a dimensionless operand');
     if(isScalar(dim))dim=args[1].dimension;
    }else if(op==='div'){
     if(!isScalar(args[1].dimension)){if(!sameDimension(dim,args[1].dimension))throw new TypeError('Incompatible division dimensions');dim=scalar;}
    }else if(args.some(arg=>!sameDimension(dim,arg.dimension)))throw new TypeError('Incompatible calculation dimensions');
    result={type:ARITH.includes(op)?'decimal':'boolean',...(ARITH.includes(op)?{dimension:dim}:{}),height};
   }else if(op==='eq'||op==='neq'){
    if(!compatible(args[0],args[1]))throw new TypeError('Equality requires compatible types/dimensions');result={type:'boolean',height};
   }else if(op==='if'){
    if(args[0].type!=='boolean'||!compatible(args[1],args[2]))throw new TypeError('Conditional requires boolean condition and compatible branches');result={...args[1],height};
   }else{if(args.some(arg=>arg.type!=='boolean'))throw new TypeError('Logic requires booleans');result={type:'boolean',height};}
  }
  if(result.height>L.depth)throw new TypeError('Expanded reference depth exceeds limit');types.set(node,result);return result;
 }
 for(const name of definitions.keys())definitionType(name);
 for(const gate of config.eligibility)if(infer(gate.test).type!=='boolean')throw new TypeError('Eligibility requires boolean result');
 for(const output of config.outputs)if(!compatible(infer(output.expression),output))throw new TypeError('Output declaration does not match expression');
 return {config:freeze(config),inputs,definitions,types};
}
/** Validate/copy/freeze the approved, bounded data-only configuration. */
export function conditionalCalculation(config){return prepare(config).config;}

/** Pure exact execution. No ambient state, host, storage, formatting or application rules. */
export function evaluateConditionalCalculation(source,supplied={}){
 const {config,inputs,definitions,types}=prepare(source),cache=new Map(),values=new Map();
 const execution={operations:0,nodes:0,definitions:0};
 const reason=(code,path,message)=>({code,path,message});
 const failure=(status,code,path,message)=>({status,value:null,rounded:false,reasons:[reason(code,path,message)]});
 const mergeReasons=results=>[...new Map(results.flatMap(result=>result.reasons).map(item=>[item.code+'\0'+item.path,item])).values()];
 const valid=(value,type,rounded=false)=>({status:'valid',value,type,rounded,reasons:[]});
 let suppliedError,suppliedPath='inputs';
 try{
  const data=dataCopy(supplied);record(data,Object.keys(data),[]);
  for(const key of Object.keys(data))if(!inputs.has(key))throw new Fault('unknown_input','Unknown supplied input ID');
  for(const item of inputs.values()){
   suppliedPath='inputs.'+item.id;
   if(!Object.hasOwn(data,item.id)||data[item.id]===null){values.set(item.id,failure('unknown','missing_input','inputs.'+item.id,'Missing or null input'));continue;}
   const value=copyFieldValue(data[item.id]);
   if(item.type==='decimal'){
    const number=decimal(value,item.maxPlaces);if(compare(number,decimal(item.min))<0||compare(number,decimal(item.max))>0)throw new TypeError('Input outside declared bounds: '+item.id);values.set(item.id,valid(number,'decimal'));
   }else{
    if(item.type==='boolean'?typeof value!=='boolean':typeof value!=='string'||!item.options.some(option=>option.id===value))throw new TypeError('Invalid supplied input: '+item.id);
    values.set(item.id,valid(value,item.type));
   }
  }
 }catch(error){suppliedError=failure('invalid',error.code??'invalid_input',suppliedPath,error.message);}
 function evaluate(node,path){
  const type=types.get(node);
  try{
   if(++execution.nodes>L.nodes)throw new Fault('execution_limit','Evaluation exceeds node budget');
   if(Object.hasOwn(node,'ref')){
    if(inputs.has(node.ref))return values.get(node.ref);
    if(!cache.has(node.ref)){execution.definitions++;cache.set(node.ref,evaluate(definitions.get(node.ref).expression,'definitions.'+node.ref));}return cache.get(node.ref);
   }
   if(Object.hasOwn(node,'literal'))return valid(node.literal.type==='decimal'?decimal(node.literal.value):node.literal.value,node.literal.type);
   if(++execution.operations>L.operations)throw new Fault('execution_limit','Evaluation exceeds operation budget');
   const op=node.op,at=index=>evaluate(node.args[index],path+'.args['+index+']');
   if(op==='if'){const condition=at(0);if(condition.status!=='valid')return condition;const chosen=at(condition.value?1:2);return {...chosen,rounded:chosen.rounded||condition.rounded};}
   if(op==='and'||op==='or'){
    const results=[];
    for(let i=0;i<node.args.length;i++){
     const result=at(i);results.push(result);if(result.status==='invalid')return result;
     if(result.status==='valid'&&result.value===(op==='or'))return valid(op==='or','boolean',results.some(result=>result.rounded));
    }
    return results.some(result=>result.status==='unknown')?{status:'unknown',value:null,rounded:results.some(result=>result.rounded),reasons:mergeReasons(results)}:valid(op==='and','boolean',results.some(result=>result.rounded));
   }
   const args=node.args.map((_,index)=>at(index)),invalid=args.find(arg=>arg.status==='invalid');if(invalid)return {...invalid,reasons:mergeReasons(args.filter(arg=>arg.status==='invalid'))};
   if(op==='div'&&args[1].status==='valid'&&args[1].value.n===0n)throw new Fault('division_by_zero','Division by zero');
   if(args.some(arg=>arg.status==='unknown'))return {status:'unknown',value:null,rounded:args.some(arg=>arg.rounded),reasons:mergeReasons(args)};
   const rounded=args.some(arg=>arg.rounded),[a,b]=args.map(arg=>arg.value);
   if(op==='not')return valid(!a,'boolean',rounded);
   if(COMPARE.includes(op)){
    const cmp=args[0].type==='decimal'?compare(a,b):a===b?0:1;
    return valid(({eq:cmp===0,neq:cmp!==0,lt:cmp<0,lte:cmp<=0,gt:cmp>0,gte:cmp>=0})[op],'boolean',rounded);
   }
   let number;
   if(op==='add')number=rational(a.n*b.d+b.n*a.d,a.d*b.d);
   if(op==='sub')number=rational(a.n*b.d-b.n*a.d,a.d*b.d);
   if(op==='mul')number=rational(a.n*b.n,a.d*b.d);
   if(op==='div')number=rational(a.n*b.d,a.d*b.n);
   if(op==='min'||op==='max')number=args.slice(1).reduce((best,arg)=>compare(arg.value,best)*(op==='min'?1:-1)<0?arg.value:best,a);
   const effective=config.rounding.stage==='operation'?round(number,config.rounding):number;
   return valid(effective,type.type,rounded||compare(number,effective)!==0);
  }catch(error){return failure('invalid',error.code??'invalid_operation',path,error.message);}
 }
 let checks=[];
 if(!suppliedError)checks=config.eligibility.map(gate=>{
  const result=evaluate(gate.test,'eligibility.'+gate.id),status=result.status==='valid'?(result.value?'pass':'fail'):result.status;
  return {id:gate.id,status,reason:status==='fail'?gate.reason:status==='pass'?'Condition passed':result.reasons.map(reason=>reason.message).join('; '),reasons:result.reasons,rounded:result.rounded};
 });
 const gateState=suppliedError||checks.some(check=>check.status==='invalid')?'invalid':checks.some(check=>check.status==='fail')?'ineligible':checks.some(check=>check.status==='unknown')?'unknown':'eligible';
 const gateReasons=suppliedError?.reasons??checks.flatMap(check=>check.status==='fail'?[reason('eligibility_failed','eligibility.'+check.id,check.reason)]:check.reasons);
 const outputs=config.outputs.map(output=>{
  let result=gateState==='eligible'?evaluate(output.expression,'outputs.'+output.id):{status:gateState,value:null,rounded:false,reasons:gateReasons};
  const rounding=policy(output.rounding??{},config.rounding);
  if(result.status==='valid'&&output.type==='decimal'){
   try{const final=round(result.value,rounding);result={...result,value:decimalText(final,rounding.places),rounded:result.rounded||compare(final,result.value)!==0};}
   catch(error){result=failure('invalid',error.code??'invalid_rounding','outputs.'+output.id,error.message);}
  }
  return {id:output.id,type:output.type,...(output.type==='decimal'?{dimension:output.dimension,rounding:{places:rounding.places,mode:rounding.mode}}:{}),status:result.status,value:result.value,rounded:result.rounded,reasons:result.reasons};
 });
 const status=gateState!=='eligible'?gateState:outputs.some(output=>output.status==='invalid')?'invalid':outputs.some(output=>output.status==='unknown')?'unknown':'valid';
 return freeze({status,rounding:config.rounding,eligibility:{status:gateState,checks},outputs,execution});
}
