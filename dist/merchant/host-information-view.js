import {element} from '../atoms/ui.js';
import {button,field,input,select} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';
import {INVESTIGATION_STAGES,recordTest,evidenceCounts} from './investigation-episode.js';
const CUES=[
 'I make and research jewelry. I am not a certified gemologist. Today we investigate.',
 'We observe, test and learn; no single result proves everything.',
 'Here is the piece, the claim and our initial prediction. What do you think?',
 'Here are our tools and what they can and cannot tell us.',
 'Let’s record the actual instrument reading separately from our conclusions.',
 'Which observations support or contradict our hypotheses?',
 'Compare the opening identification and value estimate to what we learned.',
 'Reveal the prediction and ask the audience what they noticed.'
];
const statuses=['not-tested','observation','supports','contradicts','inconclusive','not-applicable'];
export function createHostInformation({source}){
 const root=element('section',{className:'merchant-host-information','aria-label':'Host information'});
 const info=element('output',{'aria-live':'polite'});let scope;
 const save=async(episode)=>{const record=source.state.selected;if(!record)return;try{await source.write({title:record.title,episode,sort_order:record.sort_order},{id:record.id});info.textContent='Saved to Supabase.';}catch(e){info.textContent=e.message;}};
 function update(){
  root.replaceChildren();const record=source.state.selected,e=record?.episode;
  if(!e){root.append(element('h3',{},'Host information'),element('p',{},'Choose an investigation to see script cues, evidence, and notes. This panel can stay pinned beside Studio.'));return;}
  root.append(element('h3',{},record.title),element('small',{},'Stage '+e.stage+' · '+INVESTIGATION_STAGES[e.stage-1]),element('p',{className:'studio-cue'},CUES[e.stage-1]));
  const notes=element('textarea',{rows:5,'aria-label':'Host notes'});notes.value=e.notes||'';
  root.append(field('Private host notes',notes),button('Save notes',{onClick:()=>void save({...e,notes:notes.value})}));
  const evidence=evidenceCounts(e);
  root.append(element('p',{},evidence.tested+' tests recorded · '+evidence.inconclusive+' inconclusive'));
  if(e.stage>=4&&e.stage<=6){
   const choices=e.tests.filter(t=>t.status!=='not-applicable');
   if(choices.length){
    const pick=select(choices.map(t=>({value:t.id,label:t.label})),{label:'Test',value:e.activeTestId||choices[0].id});
    const selected=()=>choices.find(t=>t.id===pick.value)||choices[0];
    const reading=input({value:selected().reading,'aria-label':'Reading'});
    const observation=input({value:selected().observation,'aria-label':'Observation'});
    const state=select(statuses.map(value=>({value,label:value.replace('-',' ')})),{label:'Evidence status',value:selected().status});
    root.append(field('Test',pick),field('Reading',reading),field('Observation',observation),field('Evidence status',state),button('Record test',{onClick:()=>void save(recordTest(e,pick.value,{reading:reading.value,observation:observation.value,status:state.value}))}));
    pick.addEventListener('change',()=>{reading.value=selected().reading;observation.value=selected().observation;state.value=selected().status;});
   }
  }
  root.append(element('h4',{},'Before / After'),element('p',{},'Opening: '+(e.initialAssessment?.identity||'Unknown')+' · '+(e.initialAssessment?.valueRange||'No estimate')),element('p',{},'After: '+(e.finalAssessment?.identity||'Not assessed')+' · '+(e.finalAssessment?.valueRange||'No estimate')));
  root.append(element('p',{},'Transcript capture is not connected. This panel is reserved for show notes, prompts, evidence and future transcript tools.'),info);
 }
 return Object.freeze({node:root,connect(value){scope=value;update();},update,disconnect(){scope=null;root.replaceChildren();},dispose(){scope=null;root.replaceChildren();}});
}
