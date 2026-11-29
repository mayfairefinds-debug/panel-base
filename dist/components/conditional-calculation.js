import { conditionalCalculation, evaluateConditionalCalculation, CONDITIONAL_CALCULATION_LIMITS } from '../core/conditional-calculation.js';
import { copyFieldValue } from '../core/input-information.js';
import { element, text } from '../atoms/ui.js';
import { input, select, field, button, toggle } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { keyValue } from '../display/values.js';

/** Interaction composition only. The evaluator remains independently callable. */
export function createConditionalCalculation(source,{values={},automatic=false}={}){
 if(typeof automatic!=='boolean')throw new TypeError('Automatic recalculation must be boolean');
 const config=conditionalCalculation(source),abort=new AbortController(),controls=new Map();let disposed=false,result=null;
 if(!values||Array.isArray(values)||![Object.prototype,null].includes(Object.getPrototypeOf(values)))throw new TypeError('Supplied values must be a plain record');
 values=Object.fromEntries(Reflect.ownKeys(values).map(key=>{
  const item=config.inputs.find(item=>item.id===key),descriptor=Object.getOwnPropertyDescriptor(values,key);
  if(!item)throw new TypeError('Unknown supplied input ID');
  if(!Object.hasOwn(descriptor,'value'))throw new TypeError('Supplied input accessors reject');
  const value=copyFieldValue(descriptor.value);
  if(value!==null&&(item.type==='decimal'?typeof value!=='string'||value.length>CONDITIONAL_CALCULATION_LIMITS.decimalCharacters:item.type==='boolean'?typeof value!=='boolean':typeof value!=='string'||!item.options.some(option=>option.id===value)))throw new TypeError('Supplied value does not match input type');
  return [key,value];
 }));
 const root=element('section',{'data-conditional-calculation':'','aria-label':config.label,style:{minWidth:'0'}});
 const notice=element('p',{role:'status','data-calculation-status':''}),results=element('div',{'data-calculation-results':''});
 const calculate=button('Calculate',{type:'submit'});
 const mode=toggle('Automatic recalculation',{checked:automatic,'aria-label':'Automatic recalculation'}),auto=mode.querySelector('input');
 const form=element('form',{noValidate:true},[element('h3',{},config.label)]);
 for(const item of config.inputs){
  const initial=Object.hasOwn(values,item.id)?values[item.id]:null;let control;
  if(item.type==='decimal')control=input({type:'number',min:item.min,max:item.max,step:10**-item.maxPlaces,value:initial??'','aria-label':item.label});
  else control=select([{value:'',label:'Unknown'},...(item.type==='boolean'?[{value:'true',label:'True'},{value:'false',label:'False'}]:item.options.map(option=>({value:option.id,label:option.label})))],{value:initial===null||initial===undefined?'':String(initial),label:item.label});
  if(item.type==='decimal'&&initial!=null&&control.value!==initial)throw new TypeError('Supplied decimal cannot be represented by the native control');
  controls.set(item.id,control);form.append(field(item.label,control,{hint:item.type==='decimal'?`Plain decimal, up to ${item.maxPlaces} places${item.dimension.currency?' · '+item.dimension.currency:item.dimension.unit?' · '+item.dimension.unit:''}.`:undefined}));
 }
 form.append(stack([calculate,mode],{direction:'row',style:{flexWrap:'wrap'}}));root.append(form,notice,results);
 const on=(node,type,handler)=>node.addEventListener(type,handler,{signal:abort.signal});
 function snapshotValues(){return Object.fromEntries(config.inputs.map(item=>{const control=controls.get(item.id),raw=control.value;return [item.id,item.type==='decimal'&&control.validity.badInput?control.valueAsNumber:raw===''?null:item.type==='boolean'?raw==='true':raw];}));}
 function perform(){
  result=evaluateConditionalCalculation(config,snapshotValues());
  notice.textContent='Result: '+result.status;
  results.replaceChildren(...result.outputs.map(output=>{
   const unit=output.dimension?.currency??output.dimension?.unit;
   return keyValue(config.outputs.find(item=>item.id===output.id).label,output.status==='valid'?`${output.value}${unit?' '+unit:''}`:`${output.status}: ${output.reasons.map(reason=>reason.message).join('; ')}`);
  }));
 }
 function edit(){result=null;results.replaceChildren();notice.textContent='Inputs changed. Calculate to refresh.';if(auto.checked)perform();}
 on(form,'submit',event=>{event.preventDefault();perform();});
 for(const control of controls.values())on(control,control.matches('select')?'change':'input',edit);
 on(auto,'change',()=>{if(auto.checked)perform();});
 root.snapshot=()=>{if(disposed)throw new Error('Calculation composition disposed');return {values:snapshotValues(),automatic:auto.checked,result:result&&structuredClone(result)};};
 root.dispose=()=>{if(disposed)return;disposed=true;abort.abort();controls.clear();values=null;result=null;root.replaceChildren();};
 if(automatic)perform();else notice.textContent='Ready. Calculate an explicit session snapshot.';
 return root;
}
