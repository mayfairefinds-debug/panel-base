import {newInvestigation} from './investigation-episode.js';

export function createInvestigationSource({client,onChange=()=>{}}){
 let scope=null,generation=0,rows=[],selectedId=null,phase='disconnected',error='';
 const notify=()=>onChange({rows,selectedId,selected:rows.find(r=>r.id===selectedId)||null,phase,error});
 const call=(method,body)=>client.call('/studio/investigations',{...scope,method,...(body?{body}:{})});
 async function load(){if(!scope)return;const token=++generation;phase='loading';error='';notify();try{
  const result=await call('GET');if(token!==generation)return;
  rows=Array.isArray(result.records)?result.records:[];phase='ready';if(!rows.some(r=>r.id===selectedId))selectedId=rows.find(r=>!r.is_template)?.id||null;notify();
 }catch(e){if(token!==generation)return;phase='error';error=e.message;notify();}}
 async function write(value,{id=null,isTemplate=false}={}){
  if(!scope)throw Error('Select a workspace before saving.');
  const episode=value.episode||value;
  const payload={id,title:String(value.title??episode.title??'').trim()||'Untitled investigation',itemType:episode.itemType,isTemplate,sortOrder:value.sort_order||0,episode};
  const result=await call(id?'PUT':'POST',payload);
  const record=result.record;
  if(!record?.id)throw Error('Supabase did not return the saved investigation.');
  rows=[...rows.filter(r=>r.id!==record.id),record];
  if(!isTemplate)selectedId=record.id;phase='ready';error='';notify();return record;
 }
 async function remove(id){if(!scope)throw Error('No workspace selected.');await call('DELETE',{id});rows=rows.filter(r=>r.id!==id);if(selectedId===id)selectedId=rows.find(r=>!r.is_template)?.id||null;notify();}
 return Object.freeze({
  get state(){return {rows,selectedId,selected:rows.find(r=>r.id===selectedId)||null,phase,error};},
  connect(next){scope={...next};return load();},
  disconnect(){generation++;scope=null;rows=[];selectedId=null;phase='disconnected';error='';notify();},
  select(id){if(id!==null&&!rows.some(r=>r.id===id&&!r.is_template))throw Error('Investigation not found.');selectedId=id;notify();},
  load,write,remove,
  async create({itemType='ring',number=1,title=''}={}){return write(newInvestigation({itemType,number,title}));},
  async fromTemplate(record,{number=1,title=''}={}){const episode=structuredClone(record.episode);episode.id=crypto.randomUUID();episode.number=number;episode.title=title||episode.title||record.title;episode.stage=1;episode.clips=[];episode.tests=(episode.tests||[]).map(t=>({...t,status:['not-applicable','unavailable'].includes(t.status)?t.status:'not-tested',reading:'',unit:'',conditions:'',reference:'',observation:'',interpretation:'',hypothesis:'',confidence:'',followUp:''}));episode.finalAssessment={identity:'',valueRange:'',confidence:'',sources:[]};return write(episode);},
  dispose(){generation++;scope=null;rows=[];selectedId=null;}
 });
}
