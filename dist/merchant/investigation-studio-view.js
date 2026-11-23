import {newInvestigation,setStage,recordTest,addClipMarker,INVESTIGATION_STAGES,episodeOverlay,evidenceCounts} from './investigation-episode.js';
import {element} from '../atoms/ui.js';
import {button,select,input,field} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';

const OBS_URL='http://127.0.0.1:4173/merchant/studio-overlay.html';
const ITEM_TYPES=['ring','necklace','bracelet','brooch','loose-stone','other'];
const STATUSES=[
 {value:'not-tested',label:'Not tested'},
 {value:'observation',label:'Observation recorded'},
 {value:'supports',label:'Supports a named hypothesis'},
 {value:'contradicts',label:'Contradicts a named hypothesis'},
 {value:'inconclusive',label:'Inconclusive'},
 {value:'not-applicable',label:'Not applicable'}
];
const CUES=[
 'I make and research jewelry, but I am not a certified gemologist. We are here to investigate.',
 'We observe, test and learn. An instrument reading alone is not proof.',
 'Here is today’s item. What do you think it is? Vote before we reveal the evidence.',
 'These are the tools we have and what they can actually tell us.',
 'Watch the instrument reading. We record observations before drawing conclusions.',
 'Which observations support or challenge each hypothesis? What remains unknown?',
 'Compare the starting assessment to the evidence-informed one. Did our understanding actually change?',
 'Reveal the audience poll. Tell us your reasoning and what to test next.'
];
const textBox=(value,label,maxLength=1000)=>input({value:value??'','aria-label':label,maxLength});
const heading=(value)=>element('h3',{},value);
const labelValue=(label,value)=>element('p',{},label+': '+(value||'Unknown'));
const row=(items)=>stack(items,{direction:'row',className:'studio-actions'});
const section=(title,children)=>element('section',{className:'studio-card'},[heading(title),...children]);

/** Producer workflow: one preparation wizard, then a compact live recording desk.
 * Browser-local drafts; no recording or provider activity is triggered by buttons.
 */
export function createInvestigationStudio(){
 const root=element('section',{className:'merchant-investigation-studio','aria-label':'Investigation Studio'});
 const status=element('output',{'aria-live':'polite',className:'studio-status'});
 let episode=null,episodes=[],scope=null,mode='home',prepStep=0,settings={showCues:true,showRecap:true};
 const scopedKey=()=>scope?'merchant-studio-episodes-v1:'+scope.userId+':'+scope.workspaceId:null;
 const legacyKey=()=>scope?'merchant-studio-draft-v1:'+scope.userId+':'+scope.workspaceId:null;
 const settingsKey=()=>scope?'merchant-studio-settings-v1:'+scope.userId+':'+scope.workspaceId:null;
 async function sendOverlay(){
  try{
   const response=await fetch('/merchant/studio-live',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(episode?{overlay:episodeOverlay(episode)}:{clear:true})});
   if(!response.ok)throw Error('Local OBS bridge unavailable');
  }catch{status.textContent='Draft saved. Live OBS graphics are unavailable on this server.';}
 }
 function persist(){
  if(!episode||!scope)return;
  try{
   const i=episodes.findIndex(e=>e.id===episode.id);
   if(i>=0)episodes[i]=episode;else episodes.push(episode);
   localStorage.setItem(scopedKey(),JSON.stringify(episodes));status.textContent='Saved on this device';
  }
  catch{status.textContent='Unable to save locally; leave Studio open.';}
  void sendOverlay();
 }
 function change(patch){episode={...episode,...patch};persist();render();}
 function stageTo(n){episode=setStage(episode,n);persist();render();}
 function storeTest(test,patch){episode=recordTest(episode,test.id,patch);persist();render();}
 function saveSettings(){try{localStorage.setItem(settingsKey(),JSON.stringify(settings));status.textContent='Studio preferences saved on this device.';}catch{status.textContent='Unable to save Studio preferences.';}}
 function create(){
  const numberInput=root.querySelector('[aria-label="Mystery number"]'),type=root.querySelector('[aria-label="Item type"]');
  const title=root.querySelector('[aria-label="Item title"]');
  try{
   episode=newInvestigation({number:Number(numberInput.value),itemType:type.value,title:title.value});
   mode='prepare';prepStep=0;persist();render();
  }catch(error){status.textContent=error.message;}
 }
 function render(){
  root.replaceChildren();
  if(!scope){root.append(element('p',{},'Sign in and select a workspace to use Studio.'));return;}
  const header=element('header',{className:'studio-header'},[
   element('div',{},[element('strong',{},'STUDIO'),element('p',{},episode?'Selected · Mystery #'+String(episode.number).padStart(3,'0')+' · '+(episode.title||episode.itemType):'Explore your production workspace. No episode required.')])
  ]);
  root.append(header);
  const nav=[
   ['home','Overview'],['library','Investigations'],['templates','Templates'],['obs','OBS & Preview'],['settings','Settings'],
   ...(episode?[['prepare','Prepare'],['record','Recording desk']]:[])
  ];
  root.append(element('nav',{className:'studio-tabs','aria-label':'Studio areas'},nav.map(([id,label])=>button(label,{
   'aria-current':mode===id?'page':undefined,'aria-pressed':mode===id,
   variant:mode===id?'primary':undefined,onClick:()=>{mode=id;render();}
  }))));
  if(mode==='home')renderHome();
  else if(mode==='library')renderLibrary();
  else if(mode==='templates')renderTemplates();
  else if(mode==='obs')renderObs();
  else if(mode==='settings')renderSettings();
  else if(mode==='create')renderCreate();
  else if(!episode){mode='home';renderHome();}
  else if(mode==='prepare')renderPreparation();
  else if(mode==='record')renderDesk();
  root.append(status);
 }
 function renderHome(){
  root.append(section('Your Studio',[
   element('p',{},'This is your production workspace, not a required setup wizard. Explore the tools, graphics, and preferences before making an episode.'),
   element('p',{},episodes.length+' locally saved investigation'+(episodes.length===1?'':'s')+' · OBS uses your existing cameras'),
   row([
    button('Browse investigations',{onClick:()=>{mode='library';render();}}),
    button('Explore templates',{onClick:()=>{mode='templates';render();}}),
    button('OBS setup & preview',{onClick:()=>{mode='obs';render();}}),
    button('Studio settings',{onClick:()=>{mode='settings';render();}})
   ])
  ]));
  if(episode)root.append(section('Continue current mystery',[
   labelValue('Selected',episode.title||episode.itemType),
   element('p',{},'Stage '+episode.stage+' of 8 · '+INVESTIGATION_STAGES[episode.stage-1]),
   row([
    button('Open recording desk',{variant:'primary',onClick:()=>{mode='record';render();}}),
    button('Edit preparation',{onClick:()=>{mode='prepare';render();}})
   ])
  ]));
  root.append(section('Start when you are ready',[
   element('p',{},'Creating a mystery is optional. You can come back to Studio without starting a show.'),
   button('Create a new investigation',{onClick:()=>{mode='create';render();}})
  ]));
 }
 function renderLibrary(){
  const list=element('div',{className:'studio-library'});
  if(!episodes.length)list.append(element('p',{},'No investigations yet. You can still inspect all Studio tools and settings.'));
  for(const item of episodes){
   list.append(element('div',{className:'studio-library-item'},[
    element('strong',{},'#'+String(item.number).padStart(3,'0')+' · '+(item.title||item.itemType)),
    element('small',{},'Stage '+item.stage+' · '+item.tests.filter(t=>!['not-tested','not-applicable'].includes(t.status)).length+' tests recorded'),
    row([
     button(item.id===episode?.id?'Selected':'Select',{disabled:item.id===episode?.id,onClick:()=>{episode=item;mode='home';void sendOverlay();render();}}),
     button('Prepare',{onClick:()=>{episode=item;mode='prepare';prepStep=0;void sendOverlay();render();}}),
     button('Recording desk',{onClick:()=>{episode=item;mode='record';void sendOverlay();render();}})
    ])
   ]));
  }
  root.append(section('Saved investigations',[list,button('Create another mystery',{variant:'primary',onClick:()=>{mode='create';render();}})]));
 }
 function renderTemplates(){
  const content=element('div',{className:'studio-library'});
  for(const type of ITEM_TYPES){
   const sample=newInvestigation({itemType:type});
   content.append(element('div',{className:'studio-library-item'},[
    element('strong',{},type.replace('-',' ').replace(/^./,x=>x.toUpperCase())),
    element('small',{},sample.tests.length+' suggested tools: '+sample.tests.map(t=>t.label).join(' · ')),
    button('Use this template',{onClick:()=>{mode='create';render();const choice=root.querySelector('[aria-label="Item type"]');if(choice)choice.value=type;}})
   ]));
  }
  root.append(section('Explore investigation templates',[
   element('p',{},'See what each template includes without creating an investigation. Tests are suggestions, not a guarantee of identification.'),
   content
  ]));
 }
 function renderObs(){
  const frame=element('iframe',{title:'Local OBS overlay preview',src:'/merchant/studio-overlay.html',loading:'lazy',className:'studio-obs-frame'});
  root.append(section('OBS browser overlay',[
   element('p',{},'The preview below shows the current local overlay feed. It does not create an episode, start recording, or change an OBS scene.'),
   frame,labelValue('Browser Source URL',OBS_URL),
   labelValue('Recommended source size','1920 × 1080 · transparent background'),
   row([
    button('Copy OBS URL',{onClick:()=>navigator.clipboard?.writeText(OBS_URL).then(()=>status.textContent='OBS URL copied').catch(()=>status.textContent='Copy unavailable')}),
    button('Open overlay in new tab',{onClick:()=>window.open('/merchant/studio-overlay.html','_blank','noopener,noreferrer')})
   ]),
   element('p',{},'Camera scenes stay in OBS. This Browser Source sits above your cameras and updates when the selected episode changes. The local overlay can be blank until you select an investigation.'),
   element('p',{},'Use the same PC for Studio and OBS. The local bridge is disabled on the published site.')
  ]));
 }
 function renderSettings(){
  const cue=element('input',{type:'checkbox',checked:settings.showCues,'aria-label':'Show host script cues'});
  const recap=element('input',{type:'checkbox',checked:settings.showRecap,'aria-label':'Show evidence recap on recording desk'});
  const apply=()=>{settings={showCues:cue.checked,showRecap:recap.checked};saveSettings();render();};
  root.append(section('Recording desk preferences',[
   element('p',{},'These options change your Studio control desk, not your recorded video. You can change them without starting an episode.'),
   element('label',{className:'studio-setting'},[cue,element('span',{},'Show speaking/script cues on Recording Desk')]),
   element('label',{className:'studio-setting'},[recap,element('span',{},'Show the full testing recap during recording')]),
   button('Save Studio preferences',{variant:'primary',onClick:apply})
  ]));
  root.append(section('Current connection details',[
   labelValue('OBS graphics','Local transparent Browser Source'),
   labelValue('OBS address',OBS_URL),
   labelValue('Draft storage','This browser, separated by signed-in user and workspace'),
   labelValue('Recording control','OBS handles recording and cameras. Studio does not start or stop OBS.'),
   element('p',{},'Planned, not yet available: scene-switching integration, remotely synced drafts, automatic clip timestamps, and actual viewer vote collection.')
  ]));
 }
 function renderCreate(){
  const nextNumber=episodes.reduce((n,e)=>Math.max(n,e.number||0),0)+1;
  const num=input({type:'number',min:1,max:999999,value:String(Math.min(nextNumber,999999)),'aria-label':'Mystery number'});
  const type=select(ITEM_TYPES.map(v=>({value:v,label:v.replace('-',' ')})),{label:'Item type',value:'ring'});
  type.setAttribute('aria-label','Item type');
  const title=textBox('','Item title',120);
  root.append(section('Create a new investigation',[
   element('p',{},'Only create one when you have an item to prepare. Browse the other Studio areas at any time.'),
   field('Mystery number',num),field('Item type',type),field('Item title',title),
   row([
    button('Create investigation',{variant:'primary',onClick:create}),
    button('Cancel',{onClick:()=>{mode='home';render();}})
   ])
  ]));
 }
 function renderPreparation(){
  const names=['1 · Item and story','2 · Testing plan','3 · Before we begin'];
  root.append(row(names.map((name,i)=>button(name,{'aria-pressed':prepStep===i,onClick:()=>{prepStep=i;render();}}))));
  if(prepStep===0){
   const title=textBox(episode.title,'Item title',120),claim=textBox(episode.claim,'What were you told?',500),price=textBox(episode.purchasePrice,'What you paid',80);
   const notes=element('textarea',{'aria-label':'Private preparation notes',rows:3,maxLength:2000});notes.value=episode.notes||'';
   root.append(section('What is the mystery?',[
    element('p',{},'The object and the story are what make an episode different. No need to fill everything in.'),
    field('Item title',title),field('Claim or previous opinion',claim),field('Purchase price (as entered)',price),field('Private notes — never on OBS',notes),
    button('Save item details',{onClick:()=>change({title:title.value,claim:claim.value,purchasePrice:price.value,notes:notes.value})})
   ]));
  }else if(prepStep===1){
   const list=element('div',{className:'studio-test-list'});
   for(const t of episode.tests){
    const chosen=element('input',{type:'checkbox','aria-label':'Include '+t.label});
    chosen.checked=t.status!=='not-applicable';
    chosen.addEventListener('change',()=>storeTest(t,{status:chosen.checked?'not-tested':'not-applicable'}));
    list.append(element('label',{className:'studio-test-option'},[chosen,element('span',{},[element('strong',{},t.label),element('small',{},t.measures)])]));
   }
   root.append(section('Choose your test lineup',[
    element('p',{},'Uncheck tests you are skipping. Record actual measurements during the show. Acid testing is optional and can damage jewelry.'),
    list
   ]));
  }else{
   const a=episode.initialAssessment,id=textBox(a.identity,'Opening identification'),value=textBox(a.valueRange,'Initial price range'),confidence=textBox(a.confidence,'Confidence');
   root.append(section('Lock in your starting point',[
    element('p',{},'This is an early hypothesis, not an appraisal. Leaving a field unknown is fine.'),
    field('Starting identification',id),field('Initial price estimate / range',value),field('Confidence or uncertainty',confidence),
    button('Save opening assessment',{onClick:()=>change({initialAssessment:{...a,identity:id.value,valueRange:value.value,confidence:confidence.value}})})
   ]));
  }
  root.append(row([
   button('Back',{disabled:prepStep===0,onClick:()=>{prepStep--;render();}}),
   button(prepStep===2?'Open recording desk':'Next setup step',{variant:'primary',onClick:()=>{if(prepStep<2)prepStep++;else mode='record';render();}})
  ]));
 }
 function renderDesk(){
  root.append(section('ON AIR · Host controls',[
   ...(settings.showCues?[element('p',{className:'studio-cue'},CUES[episode.stage-1])]:[]),
   element('p',{},'Stage '+episode.stage+' of 8 — '+INVESTIGATION_STAGES[episode.stage-1]),
   row([
    button('← Previous',{disabled:episode.stage===1,onClick:()=>stageTo(episode.stage-1)}),
    button('Next stage →',{variant:'primary',disabled:episode.stage===8,onClick:()=>stageTo(episode.stage+1)})
   ])
  ]));
  const stageSelect=select(INVESTIGATION_STAGES.map((s,i)=>({value:String(i+1),label:String(i+1)+' · '+s})),{label:'Jump to stage',value:String(episode.stage)});
  stageSelect.addEventListener('change',()=>stageTo(Number(stageSelect.value)));
  root.append(field('Jump to stage',stageSelect));
  if(episode.stage===4||episode.stage===5||episode.stage===6)renderTestDesk();
  if(episode.stage===3||episode.stage===7)renderComparison();
  if(episode.stage===3||episode.stage===8)renderPoll();
  root.append(section('Recording and clips',[
   element('p',{},'These buttons do not start OBS recording. Start and stop recording in OBS.'),
   ...clipControls()
  ]));
  root.append(section('OBS display',[
   labelValue('Browser Source',OBS_URL),
   row([
    button('Copy OBS URL',{onClick:()=>navigator.clipboard?.writeText(OBS_URL).then(()=>status.textContent='OBS URL copied').catch(()=>status.textContent='Copy unavailable')}),
    button('Refresh on-screen panels',{onClick:()=>void sendOverlay()})
   ])
  ]));
 }
 function renderTestDesk(){
  const available=episode.tests.filter(t=>t.status!=='not-applicable');
  if(!available.length){root.append(section('Testing bench',[element('p',{},'No tests selected. Open Prepare → Testing plan to add one.')]));return;}
  const current=available.find(t=>t.id===episode.activeTestId)||available[0];
  const testPicker=select(available.map(t=>({value:t.id,label:t.label})),{label:'Current test',value:current.id});
  testPicker.addEventListener('change',()=>change({activeTestId:testPicker.value}));
  const reading=textBox(current.reading,'Instrument reading',250),unit=textBox(current.unit,'Measurement unit',30),obs=textBox(current.observation,'Observed result',1000),hypothesis=textBox(current.hypothesis,'Hypothesis',250);
  const state=select(STATUSES,{label:'Evidence status',value:current.status});
  const apply=()=>storeTest(current,{reading:reading.value,unit:unit.value,observation:obs.value,hypothesis:hypothesis.value,status:state.value});
  const counts=evidenceCounts(episode);
  root.append(section('Testing bench · '+counts.tested+' of '+available.length+' recorded',[
   field('Current test',testPicker),
   element('p',{},current.measures),
   field('Instrument reading',reading),field('Units (if needed)',unit),field('What you observed',obs),
   field('Hypothesis being evaluated',hypothesis),field('Relationship to that hypothesis',state),
   button('Record result and update OBS',{variant:'primary',onClick:apply})
  ]));
  const summary=element('ol',{className:'studio-summary'});
  for(const t of episode.tests)summary.append(element('li',{},t.label+' — '+t.status+(t.reading?' · '+t.reading:'')));
  if(settings.showRecap)root.append(section('Evidence recap',[summary]));
 }
 function renderComparison(){
  const side=episode.stage===3?'initialAssessment':'finalAssessment';
  const a=episode[side],id=textBox(a.identity,'Identity'),value=textBox(a.valueRange,'Price range'),confidence=textBox(a.confidence,'Confidence');
  root.append(section(side==='initialAssessment'?'Opening hypothesis':'After the evidence',[
   labelValue('Original identification',episode.initialAssessment.identity),
   labelValue('Original value range',episode.initialAssessment.valueRange),
   field('Current assessment',id),field('Price estimate / range',value),field('Certainty',confidence),
   button('Save assessment',{onClick:()=>change({[side]:{...a,identity:id.value,valueRange:value.value,confidence:confidence.value}})})
  ]));
 }
 function renderPoll(){
  const hidden=episode.poll.votesHidden;
  root.append(section('Audience prediction',[
   element('p',{},'Real · Fake · Who Knows? Ask for reasoning, not just guesses.'),
   element('p',{},hidden?'Results hidden on OBS':'Poll reveal enabled on OBS'),
   button(hidden?'Reveal poll on OBS':'Hide poll results',{onClick:()=>change({poll:{...episode.poll,votesHidden:!hidden}})})
  ]));
 }
 function clipControls(){
  const label=textBox('','Clip note',120),seconds=input({type:'number',min:0,max:86400,value:'0','aria-label':'Seconds since OBS recording began'});
  return [field('Clip note',label),field('Elapsed recording seconds (manual)',seconds),
   button('Mark clip',{onClick:()=>{try{episode=addClipMarker(episode,{label:label.value,atSeconds:Number(seconds.value)});persist();render();}catch(error){status.textContent=error.message;}}}),
   element('p',{},episode.clips.length+' saved clip markers (timing entered manually)')
  ];
 }
 function disconnect(){
  if(scope)void fetch('/merchant/studio-live',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clear:true})}).catch(()=>{});
  episode=null;episodes=[];scope=null;mode='home';render();
 }
 return Object.freeze({node:root,connect(value){
  scope={userId:value.userId,workspaceId:value.workspaceId};episode=null;episodes=[];mode='home';prepStep=0;settings={showCues:true,showRecap:true};
  try{
   const saved=localStorage.getItem(scopedKey());
   const parsed=saved?JSON.parse(saved):[];
   if(Array.isArray(parsed))episodes=parsed.filter(e=>e?.schemaVersion===1&&Array.isArray(e.tests)&&Number.isInteger(e.stage)&&e.stage>=1&&e.stage<=8).slice(0,250);
   if(!episodes.length){
    const old=localStorage.getItem(legacyKey()),prior=old?JSON.parse(old):null;
    if(prior?.schemaVersion===1&&Array.isArray(prior.tests))episodes=[prior];
   }
   episode=episodes[0]||null;
  }catch{}
  try{const savedSettings=JSON.parse(localStorage.getItem(settingsKey())||'null');if(savedSettings&&typeof savedSettings==='object'){settings.showCues=savedSettings.showCues!==false;settings.showRecap=savedSettings.showRecap!==false;}}catch{}
  render();if(episode)void sendOverlay();
 },disconnect,dispose(){disconnect();root.replaceChildren();}});
}
