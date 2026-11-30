import {element} from './atoms/ui.js';
import {input,field,select,button} from './atoms/inputs.js';
const arity=op=>op==='if'?3:['not'].includes(op)?1:2;
export function gameRuleInputs(value=[],changed=()=>{}){
 const root=element('div'),rows=[];
 function add(v={}){const id=input({value:v.id||'','aria-label':'Rule input ID',maxlength:64}),label=input({value:v.label||'','aria-label':'Rule input label',maxlength:120}),type=select(['decimal','boolean'],{value:v.type||'decimal',label:'Rule input type'}),unit=input({value:v.unit||'','aria-label':'Rule input unit',maxlength:80});
  const row=element('div',{},[field('Input ID',id),field('Label',label),field('Type',type),field('Unit (decimal only)',unit),button('Remove rule input',{onClick:()=>{rows.splice(rows.indexOf(entry),1);row.remove();changed();}})]),entry={id,label,type,unit};rows.push(entry);root.append(row);
 }
 for(const item of value)add(item);
 root.append(button('Add rule input',{onClick:()=>{if(rows.length>=32)return;add();changed();}}));
 return {root,read:()=>rows.map(r=>({id:r.id.value,label:r.label.value||r.id.value,type:r.type.value,unit:r.type.value==='decimal'?r.unit.value:null}))};
}
export function gameRuleExpression(value,changed=()=>{},depth=0){
 const root=element('div',{style:{paddingLeft:depth?'12px':'0',borderLeft:depth?'1px solid var(--line)':'none'}}),body=element('div');
 const choices=['unspecified','input','decimal','boolean','add','sub','mul','div','min','max','gte','lte','gt','lt','eq','neq','and','or','not','if'];
 const initial=value?.ref?'input':value?.literal?.type||value?.op||'unspecified';
 const kind=select(depth>=12?choices.slice(0,4):choices,{value:initial,label:'Expression node'});let read;
 function build(v){body.replaceChildren();const k=kind.value;
  if(k==='input'){const c=input({value:v?.ref||'','aria-label':'Expression input ID'});body.append(field('Named input',c));read=()=>({ref:c.value});}
  else if(k==='decimal'){const c=input({value:v?.literal?.value??'','aria-label':'Expression decimal'}),u=input({value:v?.literal?.dimension?.unit||'','aria-label':'Expression unit'});body.append(field('Decimal value',c),field('Unit',u));read=()=>({literal:{type:'decimal',value:c.value,dimension:{unit:u.value||null,currency:null}}});}
  else if(k==='boolean'){const c=select([{value:'true',label:'True'},{value:'false',label:'False'}],{value:String(v?.literal?.value??true),label:'Expression boolean'});body.append(c);read=()=>({literal:{type:'boolean',value:c.value==='true'}});}
  else if(k==='unspecified')read=()=>undefined;
  else {const args=[];for(let i=0;i<arity(k);i++){const next=gameRuleExpression(v?.args?.[i],changed,depth+1);args.push(next);body.append(element('p',{},k==='if'?['Condition','When true','When false'][i]:'Argument '+(i+1)),next.root);}read=()=>({op:k,args:args.map(a=>a.read())});}
 }
 kind.addEventListener('change',()=>{build();changed();});root.append(field('Expression',kind),body);build(value);return {root,read:()=>read()};
}
