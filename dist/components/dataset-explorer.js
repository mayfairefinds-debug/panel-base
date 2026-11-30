import {dataDescriptor,validCharts} from '../core/descriptor.js';
import {queryRows} from '../core/collections.js';
import {element} from '../atoms/ui.js';
import {button,input,select} from '../atoms/inputs.js';
import {table} from '../display/collections.js';
import {dataState,autoValue} from '../display/renderer.js';
import {renderChart} from '../charts/render.js';

// Independent composition of existing primitives. Host supplies observable datasets.
export function createDatasetExplorer(source,{onSelect=()=>{}}={}){
 const root=element('section',{'aria-label':'Dataset Explorer'});
 const status=element('p',{role:'status'}),body=element('div'),inspector=element('section',{'aria-label':'Record properties'});
 const search=input({type:'search','aria-label':'Search dataset'});
 const sources=element('select',{'aria-label':'Dataset'}),views=element('select',{'aria-label':'Representation'}),records=element('select',{'aria-label':'Inspect record'});
 let datasets=[],sourceId='',recordId='',mode='table',descriptor=null,revision=null,disposed=false,scope=null;
 const options=(control,items,value)=>{control.replaceChildren(...items.map(([key,label])=>element('option',{value:key},label)));control.value=value;};
 function inspect(notify=false){
  inspector.replaceChildren();
  const row=descriptor?.rows.find(r=>r.id===recordId);
  if(!row)return;
  for(const f of descriptor.fields)inspector.append(element('div',{'data-ui':'key-value'},[f.label,autoValue(row[f.key],f)]));
  if(notify)onSelect({sourceId,scopeId:scope,recordId,revision});
 }
 function render(){
  body.replaceChildren();inspector.replaceChildren();
  const d=datasets.find(d=>d.id===sourceId);descriptor=null;
  if(!d){status.textContent='No dataset supplied';options(records,[], '');options(views,[], '');return;}
  try{
   descriptor=dataDescriptor(d);
   const ids=new Set();for(const row of descriptor.rows){if(typeof row.id!=='string'||!row.id||ids.has(row.id))throw Error('Records require unique string IDs');ids.add(row.id);}
   status.textContent=descriptor.title+' · '+descriptor.rows.length+' records · revision '+(revision??'unknown');
   const chartModes=validCharts(descriptor);if(mode!=='table'&&!chartModes.includes(mode))mode='table';
   options(views,[['table','Table'],...chartModes.map(x=>[x,x])],mode);
   const state=dataState(descriptor);if(state){body.append(state);options(records,[], '');recordId='';return;}
   const filtered=queryRows(descriptor.rows,{query:search.value,pageSize:Math.max(1,descriptor.rows.length),fields:descriptor.fields.map(f=>f.key)}).rows;
   if(!filtered.some(r=>r.id===recordId))recordId='';
   options(records,[['','Select record'],...filtered.map(r=>[r.id,String(r.name??r.label??r.id)])],recordId);
   const visible=dataDescriptor({...descriptor,rows:filtered});
   body.append(mode==='table'?table(visible):renderChart(visible,{type:mode}));
   inspect();
  }catch(error){descriptor=null;status.textContent=error.message;options(records,[], '');body.replaceChildren();}
 }
 sources.addEventListener('change',()=>{sourceId=sources.value;recordId='';search.value='';render();});
 views.addEventListener('change',()=>{mode=views.value;render();});
 records.addEventListener('change',()=>{recordId=records.value;inspect(true);});
 search.addEventListener('input',render);
 root.append(sources,search,views,status,body,records,inspector);
 const stop=source.subscribe(snapshot=>{
  if(disposed)return;
  const nextScope=snapshot.scopeId??null;
  if(nextScope!==scope){recordId='';sourceId='';scope=nextScope;}
  revision=snapshot.revision??null;datasets=Array.isArray(snapshot.datasets)?snapshot.datasets:[];
  if(!datasets.some(d=>d.id===sourceId))sourceId=datasets[0]?.id??'';
  options(sources,datasets.map(d=>[d.id,d.title??d.id]),sourceId);render();
 });
 root.dispose=()=>{if(disposed)return;disposed=true;stop();root.remove();};
 return root;
}
