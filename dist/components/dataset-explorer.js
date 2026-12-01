import {dataDescriptor,validCharts} from '../core/descriptor.js';
import {queryRows} from '../core/collections.js';
import {element} from '../atoms/ui.js';
import {input} from '../atoms/inputs.js';
import {table} from '../display/collections.js';
import {dataState,autoValue} from '../display/renderer.js';
import {renderChart} from '../charts/render.js';

// Host supplies explicitly scoped descriptor snapshots; this view never writes them.
export function createDatasetExplorer(source,{onSelect=()=>{}}={}){
 const root=element('section',{'aria-label':'Dataset Explorer',style:{minWidth:0}});
 const status=element('p',{role:'status'}),body=element('div',{style:{overflow:'auto'}}),inspector=element('section',{'aria-label':'Record properties'});
 const search=input({type:'search','aria-label':'Search dataset'}),filter=input({'aria-label':'Filter value'});
 const sources=element('select',{'aria-label':'Dataset'}),views=element('select',{'aria-label':'Representation'}),records=element('select',{'aria-label':'Inspect record'});
 const filterField=element('select',{'aria-label':'Filter field'}),sort=element('select',{'aria-label':'Sort field'}),direction=element('select',{'aria-label':'Sort direction'});
 let datasets=[],sourceId='',recordId='',mode='table',descriptor=null,revision=null,disposed=false,scope=null,view={query:'',sort:undefined,direction:'asc',page:1},snapshotError='';
 const options=(control,items,value)=>{control.replaceChildren(...items.map(([key,label])=>element('option',{value:key},label)));control.value=value??'';};
 options(direction,[['asc','Ascending'],['desc','Descending']],'asc');
 function inspect(notify=false){
  if(disposed)return;inspector.replaceChildren();const row=descriptor?.rows.find(r=>r.id===recordId);if(!row)return;
  for(const f of descriptor.fields)inspector.append(element('div',{'data-ui':'key-value'},[f.label,autoValue(row[f.key],f)]));
  if(notify)onSelect({sourceId,scopeId:scope,recordId,revision});
 }
 function visibleRows(){
  const rows=filterField.value&&filter.value?queryRows(descriptor.rows,{query:filter.value,fields:[filterField.value],pageSize:Math.max(1,descriptor.rows.length)}).rows:descriptor.rows;
  return queryRows(rows,{...view,page:1,pageSize:Math.max(1,rows.length),fields:descriptor.fields.map(f=>f.key)}).rows;
 }
 function selection(rows){
  if(!rows.some(r=>r.id===recordId))recordId='';
  options(records,[['','Select record'],...rows.map(r=>[r.id,String(r.name??r.label??r.id)])],recordId);inspect();
 }
 function render(){
  if(disposed)return;body.replaceChildren();inspector.replaceChildren();descriptor=null;
  const d=datasets.find(d=>d.id===sourceId);
  if(!d){status.textContent=snapshotError||'No dataset supplied';options(records,[],'');options(views,[],'');return;}
  try{
   if(typeof scope!=='string'||!scope)throw Error('Dataset requires an explicit scopeId');
   descriptor=dataDescriptor(d);const ids=new Set();
   for(const row of descriptor.rows){if(typeof row.id!=='string'||!row.id||ids.has(row.id))throw Error('Records require unique string IDs');ids.add(row.id);}
   const field=filterField.value;options(filterField,[['','All fields'],...descriptor.fields.map(f=>[f.key,f.label])],descriptor.fields.some(f=>f.key===field)?field:'');
   if(!descriptor.fields.some(f=>f.key===view.sort))view.sort=undefined;
   options(sort,[['','Source order'],...descriptor.fields.map(f=>[f.key,f.label])],view.sort);direction.value=view.direction;
   const chartModes=validCharts(descriptor);if(mode!=='table'&&!chartModes.includes(mode))mode='table';
   options(views,[['table','Table'],...chartModes.map(x=>[x,x])],mode);search.hidden=mode==='table';
   status.textContent=descriptor.title+' · scope '+scope+' · revision '+(revision??'unknown')+(d.partial?' · Partial source; coverage incomplete':'');
   const state=dataState(descriptor);if(state){body.append(state);options(records,[],'');recordId='';return;}
   const visible=visibleRows();status.textContent+=' · '+visible.length+' / '+descriptor.rows.length+' records';selection(visible);
   if(mode==='table'){
    const baseRows=filterField.value&&filter.value?queryRows(descriptor.rows,{query:filter.value,fields:[filterField.value],pageSize:Math.max(1,descriptor.rows.length)}).rows:descriptor.rows;
    body.append(table(dataDescriptor({...descriptor,rows:baseRows}),{state:view,onChange:next=>{view=next;search.value=view.query;sort.value=view.sort??'';direction.value=view.direction;const rows=visibleRows();selection(rows);status.textContent=descriptor.title+' · scope '+scope+' · revision '+(revision??'unknown')+(d.partial?' · Partial source; coverage incomplete':'')+' · '+rows.length+' / '+descriptor.rows.length+' records';}}));
   }else body.append(renderChart(dataDescriptor({...descriptor,rows:visible}),{type:mode}));
  }catch(error){descriptor=null;recordId='';status.textContent=error.message;options(records,[],'');body.replaceChildren();}
 }
 sources.addEventListener('change',()=>{sourceId=sources.value;recordId='';view={query:'',sort:undefined,direction:'asc',page:1};search.value=filter.value='';filterField.value='';render();});
 views.addEventListener('change',()=>{mode=views.value;render();});records.addEventListener('change',()=>inspectSelection());
 function inspectSelection(){recordId=records.value;inspect(true);}
 search.addEventListener('input',()=>{view.query=search.value;view.page=1;render();});
 filter.addEventListener('input',render);filterField.addEventListener('change',render);
 sort.addEventListener('change',()=>{view.sort=sort.value||undefined;render();});direction.addEventListener('change',()=>{view.direction=direction.value;render();});
 root.append(sources,search,filterField,filter,sort,direction,views,status,body,records,inspector);
 const stop=source.subscribe(snapshot=>{
  if(disposed)return;const nextScope=snapshot.scopeId??null;
  if(nextScope!==scope){recordId='';sourceId='';scope=nextScope;view={query:'',sort:undefined,direction:'asc',page:1};search.value=filter.value='';filterField.value='';}
  revision=snapshot.revision??null;snapshotError=snapshot.error??'';datasets=Array.isArray(snapshot.datasets)?snapshot.datasets:[];
  const ids=new Set();if(datasets.some(d=>!d||typeof d.id!=='string'||!d.id||ids.has(d.id)||!ids.add(d.id))){snapshotError='Datasets require unique explicit source IDs';datasets=[];}
  if(!datasets.some(d=>d.id===sourceId))sourceId=datasets[0]?.id??'';
  options(sources,datasets.map(d=>[d.id,d.title??d.id]),sourceId);render();
 });
 root.dispose=()=>{if(disposed)return;disposed=true;stop();root.remove();};return root;
}
