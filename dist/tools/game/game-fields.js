import {dataDescriptor} from '../../core/descriptor.js';
import {renderChart} from '../../charts/render.js';
import {createCalculationExpressionEditor,createCalculationInputsEditor} from '../../components/conditional-calculation.js';
import {element} from '../../atoms/ui.js';
import {input,field,select,button} from '../../atoms/inputs.js';
// Domain form projection; kit fields retain their native semantics and validation.
export function gameFields(schema,values,records,onChange=()=>{}){
 const controls=new Map(),root=element('div');
 const options=records.map(r=>({value:r.id,label:r.name+' ('+r.kind+')'}));
 for(const f of schema){
  const value=values[f.key];let control,read;
  if(f.type==='asset-reference'){control=element('div',{'aria-label':f.label},[element('output',{},value?value.assetId+' @ '+(value.versionId??'original'):'No pinned asset'),button('Open pinned artwork',{disabled:!value,onClick:()=>root.dispatchEvent(new CustomEvent('asset-reference-open',{bubbles:true,detail:{reference:structuredClone(value)}}))})]);read=()=>value;
  }else if(f.type==='expression'||f.type==='rule-inputs'){const editor=f.type==='expression'?createCalculationExpressionEditor(value,onChange):createCalculationInputsEditor(value,onChange);control=editor.root;read=editor.read;
  }else if(f.type==='milestones'){
   control=element('div',{'aria-label':f.label});const rows=[],items=element('div'),chart=element('div');
   read=()=>rows.map(({xp,output})=>({xp:xp.value===''?null:Number(xp.value),output:output.value===''?null:Number(output.value)}));
   const preview=()=>{chart.replaceChildren();const points=read();if(points.length&&points.every(p=>p.xp!==null&&p.output!==null&&Number.isFinite(p.xp)&&Number.isFinite(p.output)))chart.append(renderChart(dataDescriptor({title:'Authored XP samples · no inferred interpolation or gates',rows:points,fields:[{key:'xp',label:'XP input',type:'number'},{key:'output',label:'Growth output',type:'number'}],x:'xp',y:['output']}),{type:'line'}));};
   const add=point=>{const xp=input({type:'number',min:0,step:'any',value:point?.xp??'','aria-label':'XP sample input'}),output=input({type:'number',step:'any',value:point?.output??'','aria-label':'XP sample output'});
    const entry={xp,output},row=element('div',{className:'toolbar'},[field('XP',xp),field('Output',output),button('Remove XP sample',{onClick:()=>{rows.splice(rows.indexOf(entry),1);row.remove();preview();onChange();}})]);rows.push(entry);items.append(row);xp.addEventListener('input',preview);output.addEventListener('input',preview);};
   for(const point of value||[])add(point);
   control.append(element('p',{},'Enter your own increasing XP samples. These are design observations; no curve, unlock threshold or interpolation is inferred.'),items,button('Add XP sample',{onClick:()=>{if(rows.length>=256)return;add();preview();onChange();}}),chart);preview();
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
