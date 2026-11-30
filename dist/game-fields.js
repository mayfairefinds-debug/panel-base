import {gameRuleExpression,gameRuleInputs} from './game-rule-form.js';
import {element} from './atoms/ui.js';
import {input,field,select,button} from './atoms/inputs.js';
// Domain form projection; kit fields retain their native semantics and validation.
export function gameFields(schema,values,records,onChange=()=>{}){
 const controls=new Map(),root=element('div');
 const options=records.map(r=>({value:r.id,label:r.name+' ('+r.kind+')'}));
 for(const f of schema){
  const value=values[f.key];let control,read;
  if(f.type==='expression'||f.type==='rule-inputs'){const editor=f.type==='expression'?gameRuleExpression(value,onChange):gameRuleInputs(value,onChange);control=editor.root;read=editor.read;
  }else if(f.type==='refs'){
   control=select(options,{multiple:true,value:value||[],label:f.label,size:Math.min(5,Math.max(2,options.length))});
   read=()=>[...control.selectedOptions].map(o=>o.value);
  }else if(f.type==='components'){
   control=element('div',{'aria-label':f.label});const rows=[];
   const add=c=>{const item=select(options,{value:c?.itemId,label:'Component item'}),quantity=input({type:'number',min:1,step:1,value:c?.quantity??1,'aria-label':'Component quantity'});
    const row=element('div',{className:'toolbar'},[item,quantity,button('Remove component',{onClick:()=>{rows.splice(rows.indexOf(entry),1);row.remove();onChange();}})]),entry={row,item,quantity};rows.push(entry);control.append(row);};
   (value||[]).forEach(add);control.append(button('Add component',{onClick:()=>{add();onChange();}}));
   read=()=>rows.map(({item,quantity})=>({itemId:item.value,quantity:quantity.value===''?null:Number(quantity.value)}));
  }else if(f.type==='choice'||f.type==='boolean'){
   const opts=f.type==='boolean'?[{value:'true',label:'Yes'},{value:'false',label:'No'}]:f.options;
   control=select([{value:'',label:'Unknown / unspecified'},...opts],{value:value==null?'':String(value),label:f.label});
   read=()=>control.value===''?undefined:f.type==='boolean'?control.value==='true':control.value;
  }else{
   control=input({type:f.type==='longtext'?'textarea':f.type==='number'?'number':'text',value:value??'',step:'any',maxlength:f.type==='longtext'?16000:2000,'aria-label':f.label,rows:5});
   read=()=>control.value===''?undefined:f.type==='number'?Number(control.value):control.value;
  }
  control.addEventListener('input',onChange);control.addEventListener('change',onChange);
  controls.set(f.key,read);const wrapper=field(f.label,control);wrapper.dataset.gameField=f.key;root.append(wrapper);
 }
 return {root,read(){const next={...values};for(const [key,read] of controls){const value=read();if(value===undefined)delete next[key];else next[key]=value;}return next;}};
}
