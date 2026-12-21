import { relatedRecords, projectRelated } from '../core/related-records.js';
import { element, text } from '../atoms/ui.js';
import { select, button } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { list } from '../display/collections.js';
import { keyValue } from '../display/values.js';
import { itemCollection } from './item-collection.js';

/** Read-only supplied relationships. Hosts own activation, navigation and authorization. */
export function createRelatedRecords(source,{onOpen}={}){
 if(onOpen!==undefined&&typeof onOpen!=='function')throw new TypeError('Related record activation adapter must be a function');
 const config=relatedRecords(source),life=new AbortController();let sourceId=config.sourceId,selectedTargetId=null,epoch=0,request=null,pending=false,disposed=false;
 let result=projectRelated(config,sourceId);
 const root=element('section',{'data-related-records':'','aria-label':config.label,style:{minWidth:'0',maxWidth:'100%'}});
 const picker=select([{value:'',label:'Select a source record'},...config.records.map(record=>({value:record.id,label:`${record.label} · ${record.id}`}))],{value:sourceId??'',label:'Relationship source',style:{width:'100%',minWidth:'0',maxWidth:'100%'}});
 const summary=element('div',{'data-related-summary':''}),diagnostics=element('div',{'data-related-diagnostics':''}),selection=element('div',{'data-related-selection':''}),notice=element('p',{role:'status','data-related-status':''});
 const catalog=itemCollection({label:'Supplied related records',fields:[{key:'label',label:'Related record',type:'text'},{key:'summary',label:'Supplied details',type:'text'}],rows:[],allowCards:false,footerCount:true,
  onActivate:id=>open(id),renderActions:id=>button('Open',{'aria-label':`Open related ${id}`,onClick:()=>open(id)}),
  renderCell:(id,key)=>{
   if(key!=='summary')return;
   const row=result.rows.find(row=>row.id===id);if(!row)return;
   return stack([text(row.summary??'No summary supplied'),list(row.relationships,link=>text(`Reason: ${link.reason===null?'not supplied':link.reason===''?'""':link.reason} · Supplied rank: ${link.rank===null?'not supplied':String(link.rank)}`))]);
  }});
 for(const preview of catalog.querySelectorAll('base-preview'))preview.eventTarget=root;
 const cancel=()=>{const version=++epoch,previous=request;request=null;pending=false;root.removeAttribute('aria-busy');previous?.abort();return version;};
 function renderSelection(){const target=result.rows.find(row=>row.id===selectedTargetId);selection.replaceChildren(keyValue('Selected record',target?`${target.label} · ${target.id}`:'None'),...(target?[text(target.summary??'No summary supplied')]:[]));}
 function render(){
  result=projectRelated(config,sourceId);picker.value=sourceId??'';
  catalog.update({rows:result.rows.map(row=>({id:row.id,label:`${row.label} · ${row.id}`,summary:[row.summary??'',...row.relationships.map(link=>`${link.reason??''} ${link.rank??''}`)].join(' ')})),reset:true});
  summary.replaceChildren(keyValue('Supplied related targets',result.counts.targets),keyValue('Supplied relationship entries',result.counts.relationships),text(result.state==='unselected'?'Select a source record to view its supplied relationships.':result.state==='partial'?(result.rows.length?'Some source relationships were excluded; valid supplied targets remain.':'No valid targets for this source; inspect excluded relationship entries.'):result.state==='empty'?'No related records supplied for this source.':'Showing supplied order. Reasons and ranks are source metadata, not calculated relevance.'));
  diagnostics.replaceChildren(...['unknown','self','duplicates'].map(kind=>element('details',{'data-related-diagnostic':kind},[element('summary',{},`${kind==='unknown'?'Unknown record references':kind==='self'?'Excluded self-links':'Duplicate directed entries'}: ${result.diagnostics[kind].length}`),list(result.diagnostics[kind],link=>text(`Entry ${link.index+1}: ${link.sourceId} → ${link.targetId}${link.missingIds?` · Unknown: ${link.missingIds.join(', ')}`:''}${link.firstIndex!==undefined?` · First entry ${link.firstIndex+1}`:''} · Reason: ${link.reason===null?'not supplied':link.reason===''?'""':link.reason} · Supplied rank: ${link.rank===null?'not supplied':String(link.rank)}`))])));
  renderSelection();
 }
 async function open(id){
  if(disposed)return;
  const contextSource=sourceId,target=result.rows.find(row=>row.id===id);
  if(sourceId===null||!target){notice.textContent='This record is not related to the current source.';return;}
  const version=cancel();catalog.closePreview();if(disposed||version!==epoch||sourceId!==contextSource)return;const controller=new AbortController();request=controller;
  const context={sourceId,targetId:id,target:{id:target.id,label:target.label,summary:target.summary},relationships:structuredClone(target.relationships)};
  const current=()=>!disposed&&version===epoch&&sourceId===contextSource;
  const isCurrent=()=>current()&&!controller.signal.aborted;
  selectedTargetId=null;pending=true;root.setAttribute('aria-busy','true');renderSelection();notice.textContent=`Opening ${target.label}…`;let emit=false;
  try{
   if(onOpen)await onOpen(structuredClone(context),{signal:controller.signal,isCurrent});
   if(!isCurrent())return;
   selectedTargetId=id;notice.textContent=`Selected ${target.label}.`;emit=!onOpen;
  }catch(error){if(current()){selectedTargetId=null;notice.textContent=error?.message||'Could not open the selected record.';controller.abort(error);}}
  finally{if(current()){pending=false;root.removeAttribute('aria-busy');renderSelection();}}
  if(emit&&isCurrent())root.dispatchEvent(new CustomEvent('related-record-open',{bubbles:true,detail:structuredClone(context)}));
 }
 function selectSource(id){
  if(disposed)throw new Error('Related records disposed');if(id!==null&&typeof id!=='string')throw new TypeError('An explicit source ID or null is required');projectRelated(config,id);if(id===sourceId)return;
  const version=cancel();if(disposed||version!==epoch)return;sourceId=id;selectedTargetId=null;notice.textContent='';render();
 }
 picker.addEventListener('change',()=>selectSource(picker.value||null),{signal:life.signal});
 const reset=button('Reset related view',{onClick:()=>{if(disposed)return;const version=cancel();if(disposed||version!==epoch)return;sourceId=config.sourceId;selectedTargetId=null;notice.textContent='';render();}});
 root.append(stack([picker,reset]),summary,catalog,diagnostics,notice,selection);
 root.selectSource=selectSource;
 root.snapshot=()=>{if(disposed)throw new Error('Related records disposed');return {sourceId,selectedTargetId,pending,result:structuredClone(result),collection:catalog.snapshot()};};
 root.dispose=()=>{if(disposed)return;disposed=true;cancel();life.abort();catalog.dispose();root.replaceChildren();};
 render();return root;
}
