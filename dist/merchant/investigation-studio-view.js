import {newInvestigation,setStage,recordTest,addClipMarker,INVESTIGATION_STAGES,episodeOverlay} from './investigation-episode.js';
import {element} from '../atoms/ui.js';
import {button,select,input,field} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';

/** Owner-only, local first draft editor. No external publication or account writes. */
export function createInvestigationStudio(){
 const root=element('section',{className:'merchant-investigation-studio','aria-label':'Investigation Studio'});
 const status=element('output',{'aria-live':'polite'});
 let episode=null,scope=null;
 function storeKey(){return scope?`merchant-studio-draft-v1:${scope.userId}:${scope.workspaceId}`:null;}
 async function broadcast(){try{const response=await fetch('/merchant/studio-live',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(episode?{overlay:episodeOverlay(episode)}:{clear:true})});if(!response.ok)throw Error('Local Studio bridge unavailable');}catch{status.textContent='Draft saved; OBS live overlay is unavailable on this host.';}}
 function save(){const key=storeKey();if(!key||!episode)return;try{localStorage.setItem(key,JSON.stringify(episode));status.textContent='Draft saved on this device.';void broadcast();}catch{status.textContent='Local save unavailable; keep the editor open.';}}
 function update(patch){episode={...episode,...patch};save();render();}
 function render(){
  root.replaceChildren();if(!scope){root.append(element('p',{},'Select your workspace to edit a private investigation draft.'));return;}
  const itemType=select(['ring','necklace','bracelet','brooch','loose-stone','other'].map(v=>({value:v,label:v.replace('-',' ')})),{label:'Item type',value:episode?.itemType||'ring'});
  const num=input({type:'number',min:1,max:999999,value:String(episode?.number||1),'aria-label':'Mystery number'});
  const create=button('Create episode from template',{variant:'primary',onClick:()=>{const n=Number(num.value);try{episode=newInvestigation({number:n,itemType:itemType.value});save();render();}catch(err){status.textContent=err.message;}}});
  root.append(stack([element('h2',{},'Real, Fake, or Who Knows?'),element('p',{},'One item per investigation. Eight stages, repeatable tests and a recording plan.'),field('Item type',itemType),field('Mystery number',num),create],{className:'merchant-show-settings'}));
  if(!episode){root.append(status);return;}
  const heading=input({value:episode.title,'aria-label':'Mystery item title',maxLength:120});
  heading.addEventListener('change',()=>update({title:heading.value}));
  const claim=input({value:episode.claim,'aria-label':'Initial claim',maxLength:500});
  claim.addEventListener('change',()=>update({claim:claim.value}));
  const stagePicker=select(INVESTIGATION_STAGES.map((s,i)=>({value:String(i+1),label:`${i+1}. ${s}`})),{label:'Current show stage',value:String(episode.stage)});
  stagePicker.addEventListener('change',()=>{episode=setStage(episode,Number(stagePicker.value));save();render();});
  root.append(stack([field('Mystery title',heading),field('Starting claim / history',claim),field('Show stage',stagePicker)],{className:'merchant-show-settings'}));
  const stage=element('section',{},[element('h3',{},`Stage ${episode.stage}: ${INVESTIGATION_STAGES[episode.stage-1]}`)]);
  const scripts=[
   'I make and research jewelry, but I am not a certified gemologist. We are here to investigate.',
   'Observe, test, learn. A test is evidence, not proof on its own.',
   'Here is today’s item. What do you think it is? Vote before the reveal.',
   'Here are today’s tests, what they measure and what they cannot prove.',
   'Watch the instrument reading. I will record what I observe separately from my interpretation.',
   'Which observations support, contradict or leave our hypotheses unanswered?',
   'What did we actually learn? Has the original identification or estimated range changed?',
   'Reveal the poll. Tell me why you voted that way and what we should investigate next.'
  ];
  stage.append(element('p',{},scripts[episode.stage-1]));
  stage.append(stack([button('Previous stage',{disabled:episode.stage===1,onClick:()=>{episode=setStage(episode,episode.stage-1);save();render();}}),button('Next stage',{disabled:episode.stage===8,onClick:()=>{episode=setStage(episode,episode.stage+1);save();render();}})],{direction:'row'}));
  root.append(stage);
  const tests=element('section',{},element('h3',{},'Testing board'));
  for(const t of episode.tests){
   const statusSelect=select([{value:'not-tested',label:'Not tested'},{value:'observation',label:'Observation recorded'},{value:'supports',label:'Supports a hypothesis'},{value:'contradicts',label:'Contradicts a hypothesis'},{value:'inconclusive',label:'Inconclusive'},{value:'not-applicable',label:'Not applicable'}],{label:t.label,value:t.status});
   const reading=input({value:t.reading,'aria-label':t.label+' reading',maxLength:250});
   const observation=input({value:t.observation,'aria-label':t.label+' observation',maxLength:1000});
   const hypothesis=input({value:t.hypothesis,'aria-label':t.label+' hypothesis',maxLength:250});
   const apply=()=>{episode=recordTest(episode,t.id,{status:statusSelect.value,reading:reading.value,observation:observation.value,hypothesis:hypothesis.value});save();status.textContent=t.label+' recorded.';};
   tests.append(element('details',{},[element('summary',{},`${t.label} — ${t.status}`),element('p',{},t.measures),field('Status',statusSelect),field('Instrument reading',reading),field('Observation',observation),field('Hypothesis evaluated',hypothesis),button('Record test', {onClick:apply})]));
  }
  root.append(tests);
  const assessment=element('section',{},element('h3',{},'Before / After'));
  for(const [key,label] of [['initialAssessment','Opening assessment'],['finalAssessment','Evidence-informed assessment']]){
   const identity=input({value:episode[key].identity,'aria-label':label+' identification'});
   const range=input({value:episode[key].valueRange,'aria-label':label+' value range'});
   assessment.append(element('h4',{},label),field('Identity',identity),field('Estimated value / range',range),button('Save '+label,{onClick:()=>update({[key]:{...episode[key],identity:identity.value,valueRange:range.value}})}));
  }
  const markerName=input({value:'','aria-label':'Clip description'}),markerSeconds=input({type:'number',value:'0',min:0,max:86400,'aria-label':'Seconds into recording'});
  assessment.append(element('h3',{},'Recording markers'),field('Clip note',markerName),field('Seconds since start',markerSeconds),button('Mark clip',{onClick:()=>{try{episode=addClipMarker(episode,{label:markerName.value,atSeconds:Number(markerSeconds.value)});save();render();}catch(error){status.textContent=error.message;}}}),element('p',{},`${episode.clips.length} clip markers recorded`));
  root.append(assessment,element('p',{},'OBS Browser Source: http://127.0.0.1:4173/merchant/studio-overlay.html (1920 × 1080, transparent). Updates appear as you save tests and switch stages.'),button('Copy OBS overlay URL',{onClick:()=>navigator.clipboard?.writeText('http://127.0.0.1:4173/merchant/studio-overlay.html')}),button('Copy OBS overlay data',{onClick:()=>navigator.clipboard?.writeText(JSON.stringify(episodeOverlay(episode),null,2)).then(()=>status.textContent='Presentation data copied.').catch(()=>status.textContent='Clipboard unavailable.')}),status);
 }
 return Object.freeze({node:root,connect(value){scope={userId:value.userId,workspaceId:value.workspaceId};episode=null;try{const saved=localStorage.getItem(storeKey());if(saved){const parsed=JSON.parse(saved);if(parsed?.schemaVersion===1&&Array.isArray(parsed.tests)&&Number.isInteger(parsed.stage)&&parsed.stage>=1&&parsed.stage<=8)episode=parsed;}}catch{}render();if(episode)void broadcast();},disconnect(){if(scope)void fetch('/merchant/studio-live',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clear:true})}).catch(()=>{});scope=null;episode=null;render();},dispose(){scope=null;episode=null;root.replaceChildren();}});
}
