import {element} from '../atoms/ui.js';
import {button,field,input,select} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';
import {newInvestigation,INVESTIGATION_STAGES} from './investigation-episode.js';

const types=['ring','necklace','bracelet','brooch','loose-stone','other'];
const typeOptions=types.map(value=>({value,label:value.replace('-',' ')}));
const row=nodes=>stack(nodes,{direction:'row',className:'studio-actions'});
const fieldText=(label,value='')=>field(label,input({value:String(value||''),'aria-label':label,maxLength:2000}));
export function createInvestigationsView({source,onSelected=()=>{}}){
 const root=element('section',{className:'merchant-investigations','aria-label':'Investigation library'});
 let search='',sort='updated',showTemplates=false,editing=null,busy=false;const status=element('output',{'aria-live':'polite'});
 const clone=value=>structuredClone(value);
 function update(){const state=source.state;onSelected(state.selected);render();}
 function action(fn){if(busy)return;busy=true;status.textContent='Saving…';Promise.resolve().then(fn).then(()=>{editing=null;status.textContent='Saved to Supabase.';update();},error=>{status.textContent=error.message;render();}).finally(()=>{busy=false;});}
 function render(){
  const state=source.state;
  root.replaceChildren(element('header',{className:'studio-library-head'},[
   element('strong',{},'Investigations'),
   button('Refresh',{onClick:()=>action(()=>source.load())})
  ]));
  const q=input({type:'search',value:search,placeholder:'Search mysteries and templates','aria-label':'Search investigations'});
  q.addEventListener('input',()=>{search=q.value;renderList();});
  const order=select([{value:'updated',label:'Recently updated'},{value:'name',label:'Name A–Z'},{value:'episode',label:'Episode number'}],{label:'Sort investigations',value:sort,onChange:()=>{sort=order.value;renderList();}});
  const tabs=row([button('Investigations',{'aria-pressed':!showTemplates,onClick:()=>{showTemplates=false;editing=null;render();}}),button('Templates',{'aria-pressed':showTemplates,onClick:()=>{showTemplates=true;editing=null;render();}})]);
  root.append(q,field('Sort',order),tabs);
  const list=element('div',{className:'studio-library-list'});root.append(list);
  function renderList(){
   const current=source.state;
   let values=current.rows.filter(r=>r.is_template===showTemplates&&[r.title,r.item_type,r.episode?.claim].join(' ').toLowerCase().includes(search.toLowerCase()));
   if(sort==='name')values.sort((a,b)=>a.title.localeCompare(b.title));
   else if(sort==='episode')values.sort((a,b)=>(a.episode?.number||0)-(b.episode?.number||0));
   else values.sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)));
   list.replaceChildren(...values.map(r=>{
    const selected=current.selectedId===r.id;
    return element('article',{className:'studio-library-row','data-selected':selected?'true':'false'},[
     button((r.is_template?'◇ ':'#'+String(r.episode?.number||1).padStart(3,'0')+' · ')+r.title,{onClick:()=>{if(r.is_template){editing={kind:'from-template',record:r};render();}else{source.select(r.id);editing=null;update();}}}),
     element('small',{},r.item_type+' · '+new Date(r.updated_at).toLocaleDateString()),
     row([
      button('Edit',{onClick:()=>{editing={kind:'edit',record:r};render();}}),
      ...(r.is_template?[button('Use template',{onClick:()=>{editing={kind:'from-template',record:r};render();}})]:[
       button('Save as template',{onClick:()=>action(()=>source.write({...r,episode:clone(r.episode),title:r.title+' template'},{isTemplate:true}))})
      ])
     ])
    ]);
   }));
   if(!values.length)list.append(element('p',{},current.phase==='loading'?'Loading from Supabase…':current.error||'No matching records. Use + below to add one.'));
  }
  renderList();
  if(editing)renderEditor(editing);
  root.append(element('footer',{className:'studio-library-footer'},[
   button('+ New investigation',{variant:'primary',onClick:()=>{editing={kind:'new'};render();}}),
   button('+ From template',{onClick:()=>{showTemplates=true;editing=null;render();}})
  ]),status);
 }
 function renderEditor(entry){
  const existing=entry.record,template=entry.kind==='from-template';
  const initial=existing?.episode?clone(existing.episode):newInvestigation();
  if(template){initial.id=crypto.randomUUID();initial.number=source.state.rows.reduce((m,r)=>Math.max(m,r.is_template?0:r.episode?.number||0),0)+1;initial.stage=1;initial.clips=[];initial.activeTestId=initial.tests?.[0]?.id||null;initial.tests=(initial.tests||[]).map(t=>({...t,status:t.status==='not-applicable'?'not-applicable':'not-tested',reading:'',observation:'',hypothesis:''}));initial.finalAssessment={identity:'',valueRange:'',confidence:'',sources:[]};}
  const title=input({value:template?'':existing?.title||initial.title,required:true,maxLength:150,'aria-label':'Investigation title'});
  const type=select(typeOptions,{label:'Jewelry type',value:initial.itemType});
  const num=input({type:'number',min:1,max:999999,value:String(initial.number||1),'aria-label':'Episode number'});
  const claim=input({value:initial.claim||'','aria-label':'What is the claim?',maxLength:500});
  const notes=element('textarea',{'aria-label':'Preparation notes',rows:3,maxLength:6000});notes.value=initial.notes||'';
  const stage=select(INVESTIGATION_STAGES.map((name,i)=>({value:String(i+1),label:name})),{label:'Current stage',value:String(initial.stage||1)});
  const beforeId=input({value:initial.initialAssessment?.identity||'','aria-label':'Opening identification',maxLength:300});
  const beforeValue=input({value:initial.initialAssessment?.valueRange||'','aria-label':'Opening price estimate',maxLength:300});
  const afterId=input({value:initial.finalAssessment?.identity||'','aria-label':'Final identification',maxLength:300});
  const afterValue=input({value:initial.finalAssessment?.valueRange||'','aria-label':'Final price estimate',maxLength:300});
  const tests=element('div',{className:'studio-test-list'});
  const enabledTests=[];
  for(const t of initial.tests||[]){
   const check=element('input',{type:'checkbox',checked:t.status!=='not-applicable','aria-label':'Include '+t.label});
   enabledTests.push([t,check]);
   tests.append(element('label',{className:'studio-test-option'},[check,element('span',{},[element('strong',{},t.label),element('small',{},t.measures)])]));
  }
  const assessment=element('details',{},[
   element('summary',{},'Opening and final assessments'),
   field('Opening identification',beforeId),field('Opening price estimate',beforeValue),
   field('Final identification',afterId),field('Final price estimate',afterValue)
  ]);
  const testSettings=element('details',{},[
   element('summary',{},'Tests included in the investigation'),
   element('p',{},'Unchecked tools stay in the record but are excluded from the current show.'),
   tests
  ]);
  const form=element('form',{className:'studio-library-editor','aria-label':'Edit investigation'},[
   element('h3',{},entry.kind==='new'?'New investigation':template?'Create from template':'Edit investigation'),
   field('Investigation title',title),field('Jewelry type',type),field('Episode number',num),
   field('Starting claim',claim),field('Preparation notes',notes),field('Current stage',stage),assessment,testSettings,
   row([button('Save to Supabase',{variant:'primary',type:'submit'}),button('Cancel',{onClick:()=>{editing=null;render();}})])
  ]);
  form.addEventListener('submit',event=>{event.preventDefault();if(!form.reportValidity())return;action(async()=>{
   const episode={...initial,itemType:type.value,number:Number(num.value),title:title.value,claim:claim.value,notes:notes.value,stage:Number(stage.value),initialAssessment:{...initial.initialAssessment,identity:beforeId.value,valueRange:beforeValue.value},finalAssessment:{...initial.finalAssessment,identity:afterId.value,valueRange:afterValue.value},tests:enabledTests.map(([test,checkbox])=>({...test,status:checkbox.checked?(test.status==='not-applicable'?'not-tested':test.status):'not-applicable'}))};
   await source.write({title:title.value,episode,sort_order:existing?.sort_order||0},{id:entry.kind==='edit'?existing.id:null,isTemplate:entry.kind==='edit'?existing.is_template:false});
  });});
  root.append(form);
 }
 return Object.freeze({node:root,update,connect(){update();},disconnect(){editing=null;search='';render();},dispose(){root.replaceChildren();}});
}
