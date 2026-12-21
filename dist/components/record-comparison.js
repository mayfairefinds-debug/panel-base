import { recordComparison, compareRecords } from '../core/record-comparison.js';
import { dataDescriptor } from '../core/descriptor.js';
import { formatValue } from '../core/format.js';
import { element, text } from '../atoms/ui.js';
import { select, toggle, button } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { keyValue } from '../display/values.js';
import { table } from '../display/collections.js';
import { createImageInspector } from './image-inspector.js';

/** Read-only mapped comparisons. Images remain inspection, never inferred equality. */
export function createRecordComparison(source){
 const config=recordComparison(source),life=new AbortController();let selected=[...config.selectedIds],differencesOnly=config.differencesOnly,viewState={},inspector=null,disposed=false;
 const root=element('section',{'data-record-comparison':'','aria-label':config.label,style:{minWidth:'0',maxWidth:'100%'}});
 const selectors=[0,1].map(index=>select(config.records.map(record=>({value:record.id,label:`${record.label} · ${record.id}`})),{value:selected[index],label:index?'Right comparison record':'Left comparison record',disabled:!config.records.length,style:{minWidth:'0',maxWidth:'100%',width:'100%'}}));
 const filter=toggle('Differences only',{checked:differencesOnly}),filterControl=filter.querySelector('input');
 const summary=element('div',{'data-comparison-summary':''}),fields=element('div',{'data-comparison-fields':''}),images=element('div',{'data-comparison-images':''});
 const on=(node,type,handler)=>node.addEventListener(type,handler,{signal:life.signal});
 const selection=()=>selected.map(id=>config.records.find(record=>record.id===id));
 function display(side){
  const sample=side.sample;if(!sample)return 'Unknown (no mapped value)';
  const dimensions=[sample.unit,sample.currency].filter(Boolean).join(' / '),kind=`${sample.type}${dimensions?` · ${dimensions}`:''}`;
  const value=sample.value===null?'Unknown':sample.type==='boolean'?formatValue(sample.value,{type:'boolean'}):sample.type==='text'?JSON.stringify(sample.value):String(sample.value);
  return `${value} (${kind})${side.sourceKey===null?'':` · ${side.sourceKey}`}`;
 }
 function renderFields(){
  const result=compareRecords(config,selected),records=selection();
  const rows=result.rows.filter(row=>!differencesOnly||row.state!=='equal').map(row=>({field:row.label,left:display(row.left),right:display(row.right),state:row.state+(row.reason?`: ${row.reason}`:''),difference:row.numeric?.available?String(row.numeric.difference):row.numeric?`Unavailable: ${row.numeric.reason}`:'—'}));
  const descriptor=dataDescriptor({title:`${records[0]?.label??'No left record'} / ${records[1]?.label??'No right record'}`,fields:[{key:'field',label:'Mapped field',type:'text'},{key:'left',label:'Left value',type:'text'},{key:'right',label:'Right value',type:'text'},{key:'state',label:'Result',type:'text'},{key:'difference',label:'Left minus right',type:'text'}],rows});
  const values=table(descriptor,{pageSize:40,state:viewState,onChange:state=>{viewState=state;}});
  values.querySelector('table').style.minWidth='760px';
  for(const cell of values.querySelectorAll('td'))Object.assign(cell.style,{whiteSpace:'pre-wrap',overflowWrap:'anywhere'});
  fields.replaceChildren(text('Scroll the table horizontally to see all comparison columns.'),values);
  summary.replaceChildren(...Object.entries(result.counts).map(([state,count])=>keyValue(state,count)),text(differencesOnly?'Only confirmed equal fields are hidden. Missing and incompatible fields remain.':'All configured fields are shown.'));
 }
 function renderImages(){
  inspector?.dispose();inspector=null;images.replaceChildren();const records=selection();
  const available=records.map(record=>record?.imageIds??[]);
  if(!available[0].length&&!available[1].length){images.append(text('No images supplied for the selected records.'));return;}
  const ids=new Set(available.flat()),references=config.images.filter(image=>ids.has(image.id));
  const both=available.every(ids=>ids.length>0),first=available[0][0]??available[1][0];
  inspector=createImageInspector({images:references,view:both?'compare':'single',selectedIds:both?[available[0][0],available[1][0]]:[first]});
  images.append(text(both?'Inspect explicitly supplied images. No image similarity is inferred.':`Only the ${available[0].length?'left':'right'} record has supplied image references; the other image is unavailable.`),inspector);
 }
 function reset(){selected=[...config.selectedIds];differencesOnly=config.differencesOnly;viewState={};selectors.forEach((control,index)=>{control.value=selected[index]??'';});filterControl.checked=differencesOnly;renderFields();renderImages();}
 selectors.forEach((control,index)=>on(control,'change',()=>{selected[index]=control.value;viewState={};renderFields();renderImages();}));
 on(filterControl,'change',()=>{differencesOnly=filterControl.checked;renderFields();});
 const resetButton=button('Reset comparison',{onClick:()=>{if(!disposed)reset();}});
 root.append(stack(selectors,{style:{minWidth:'0'}}),stack([filter,resetButton],{direction:'row',style:{flexWrap:'wrap'}}),summary,fields,images);
 root.snapshot=()=>{if(disposed)throw new Error('Record comparison disposed');const result=compareRecords(config,selected);return {selectedIds:[...selected],differencesOnly,tableState:structuredClone(viewState),result:structuredClone(result),includedFieldIds:result.rows.filter(row=>!differencesOnly||row.state!=='equal').map(row=>row.id),inspection:inspector?.snapshot()??null};};
 root.dispose=()=>{if(disposed)return;disposed=true;life.abort();inspector?.dispose();inspector=null;root.replaceChildren();};
 renderFields();renderImages();return root;
}
