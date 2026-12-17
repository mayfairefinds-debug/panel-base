import {element} from '../atoms/ui.js';
import {button,field,input,select} from '../atoms/inputs.js';
import {INVESTIGATION_STAGES,recordTest,addClipMarker,evidenceCounts} from './investigation-episode.js';
const CUES=[
 'I make jewelry and investigate interesting finds. I’m learning too.',
 'We observe, test and learn. One result rarely proves a material identity.',
 'I was told [claim]. I’m not saying that’s wrong. Let’s see what the evidence shows.',
 'Here are today’s tools. What each checks matters just as much as what it cannot tell us.',
 'Read the instrument result aloud before explaining what you think it means.',
 'Which hypotheses are supported, contradicted or unresolved? Do not treat an unperformed test as negative.',
 'We started with a baseline. What can we support now, and what remains uncertain?',
 'Leave your reasoning, not just your vote. What would you test next?'
];
const STATUSES=['not-tested','observation','supports','contradicts','inconclusive','unavailable','not-applicable'];
const fieldInput=(label,value='',maxLength=1000)=>{const el=input({value:value??'',maxLength,'aria-label':label});return {el,node:field(label,el)};};
/** A pinnable private run sheet; never adds private notes to the OBS payload. */
export function createHostInformation({source}){
 const root=element('section',{className:'merchant-host-information','aria-label':'Host information'});
 const info=element('output',{'aria-live':'polite'});
 let scope;
 async function save(next){
  const record=source.state.selected;if(!record)return;
  try{await source.write({title:record.title,episode:next,sort_order:record.sort_order},{id:record.id});
   info.textContent='Saved to Supabase';}
  catch(error){info.textContent='Could not save: '+error.message;}
 }
 function update(){
  root.replaceChildren();
  const record=source.state.selected,e=record?.episode;
  if(!e){root.append(element('h3',{},'Host desk'),element('p',{},'Select a mystery in Investigations. Your notes, cues, evidence and clip markers appear here without covering the Studio canvas.'));return;}
  root.append(element('header',{className:'studio-host-heading'},[
   element('strong',{},record.title),
   element('small',{},'Mystery #'+String(e.number).padStart(3,'0')+' · '+(e.stage||1)+'/8')
  ]));
  const cue=element('section',{className:'studio-host-cue'},[
   element('small',{},INVESTIGATION_STAGES[e.stage-1]||'Mystery'),
   element('p',{},CUES[e.stage-1]||''),
   ...(e.stage===3&&e.claim?[element('p',{},'Claim (not established fact): '+e.claim)]:[])
  ]);
  root.append(cue);
  const note=element('textarea',{rows:4,maxLength:6000,'aria-label':'Private host notes'});note.value=e.notes||'';
  root.append(element('details',{open:false},[
   element('summary',{},'Private preparation notes'),
   field('Notes (never on OBS)',note),
   button('Save notes',{onClick:()=>void save({...e,notes:note.value})})
  ]));
  const results=evidenceCounts(e);
  root.append(element('p',{className:'studio-host-evidence-total'},results.tested+' tests recorded · '+results.inconclusive+' inconclusive'));
  const options=(e.tests||[]).filter(t=>t.status!=='not-applicable'&&t.status!=='unavailable');
  if(options.length){
   const selected=select(options.map(t=>({value:t.id,label:t.label})),{label:'Current test',value:options.some(t=>t.id===e.activeTestId)?e.activeTestId:options[0].id});
   const values={};
   const form=element('form',{className:'studio-host-test-form','aria-label':'Test observation'});
   const sync=()=>{
    const record=options.find(t=>t.id===selected.value)||options[0];
    for(const [key,el] of Object.entries(values))el.value=record[key]||'';
   };
   form.append(field('Test',selected));
   for(const [key,label] of [
    ['reading','Raw reading'],['unit','Unit'],['conditions','Instrument / conditions'],
    ['reference','Known reference / control'],['observation','What I observed'],
    ['interpretation','Interpretation (separate from reading)'],['hypothesis','Hypothesis evaluated'],
    ['confidence','Confidence / limitation'],['followUp','What to investigate next']
   ]){
    const {el,node}=fieldInput(label,'',key==='conditions'||key==='observation'||key==='interpretation'?1200:500);
    values[key]=el;form.append(node);
   }
   const status=select(STATUSES.map(value=>({value,label:value.replaceAll('-',' ')})),{label:'Result status',value:'not-tested'});
   values.status=status;form.append(field('Result status',status),button('Save test and evidence',{type:'submit'}));
   selected.addEventListener('change',sync);
   form.addEventListener('submit',event=>{
    event.preventDefault();const patch=Object.fromEntries(Object.entries(values).map(([key,el])=>[key,el.value]));
    void save(recordTest(e,selected.value,patch));
   });
   sync();
   const testPanel=element('details',{open:e.stage>=4&&e.stage<=6},[
    element('summary',{},'Tests and observations'),form,
    element('p',{},'Record actual measurements, reference checks and limitations. Not tested is not a failed result.')
   ]);
   root.append(testPanel);
  }
  const initial=e.initialAssessment||{},final=e.finalAssessment||{};
  root.append(element('details',{open:e.stage===7},[
   element('summary',{},'Opening vs revised assessment'),
   element('p',{},'Opening: '+(initial.identity||'Unknown')+' · '+(initial.valueRange||'No estimate')),
   element('p',{},'Revised: '+(final.identity||'Not assessed')+' · '+(final.valueRange||'No estimate')),
   element('p',{},'Confidence: '+(final.confidence||'Not stated')+'. Unknown is an acceptable conclusion.'),
   element('p',{},'Do not call an AI suggestion a certified appraisal. Compare credible sources and completed sales when available.')
  ]));
  const clipName=fieldInput('Clip note','',120),clipSeconds=input({type:'number',min:0,max:86400,value:'0','aria-label':'Recording seconds'});
  const clipForm=element('form',{className:'studio-host-clip-form'},[
   clipName.node,field('Recording seconds (manual)',clipSeconds),button('Mark clip',{type:'submit'}),
   element('small',{},(e.clips?.length||0)+' clip markers saved')
  ]);
  clipForm.addEventListener('submit',event=>{
   event.preventDefault();
   try{void save(addClipMarker(e,{label:clipName.el.value,atSeconds:Number(clipSeconds.value)}));}
   catch(error){info.textContent=error.message;}
  });
  root.append(element('details',{open:false},[element('summary',{},'Clip markers'),clipForm]));
  if(e.stage===8){
   const show=e.poll?.votesHidden!==false;
   root.append(element('p',{},'Prediction results are '+(show?'hidden':'enabled for reveal')+'. No viewer vote counts are connected yet.'),
    button(show?'Enable prediction reveal':'Hide prediction results',{onClick:()=>void save({...e,poll:{...e.poll,votesHidden:!show}})}));
  }
  root.append(element('small',{},'Auto-transcription and automatic OBS timestamps are not connected.'),info);
 }
 return Object.freeze({node:root,connect(value){scope=value;update();},update,disconnect(){scope=null;root.replaceChildren();},dispose(){scope=null;root.replaceChildren();}});
}
