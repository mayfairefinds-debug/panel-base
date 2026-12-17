/**
 * Local investigation-episode model. No account, provider, OBS or inventory writes.
 * Designed for a future Merchant Studio panel without altering auction Shows.
 */
export const INVESTIGATION_STAGES=Object.freeze([
  'Who I am','What we do','Today’s mystery','Testing lineup',
  'Run and record tests','Review evidence','What did we learn?','Poll and next mystery'
]);
export const TEST_CATALOG=Object.freeze([
  {id:'visual',label:'Visual and hallmark inspection',applies:['ring','necklace','bracelet','brooch','other'],measures:'Markings, construction and surface clues'},
  {id:'magnet',label:'Magnet',applies:['ring','necklace','bracelet','brooch','other'],measures:'Magnetic response, not metal purity'},
  {id:'weight',label:'Scale and dimensions',applies:['ring','necklace','bracelet','brooch','loose-stone','other'],measures:'Mass and dimensions'},
  {id:'uv',label:'UV light',applies:['ring','necklace','bracelet','brooch','loose-stone','other'],measures:'Fluorescence, not gemstone authenticity'},
  {id:'magnify',label:'Loupe or microscope',applies:['ring','necklace','bracelet','brooch','loose-stone','other'],measures:'Inclusions, wear and tool marks'},
  {id:'diamond',label:'Diamond tester (if appropriate)',applies:['ring','necklace','bracelet','brooch','loose-stone'],measures:'Instrument response only; validate tester and settings'},
  {id:'acid',label:'Precious-metal acid test (optional, destructive)',applies:['ring','necklace','bracelet','brooch','other'],measures:'Reaction of tested metal surface; requires safety precautions'}
]);
const ITEM_TYPES=new Set(['ring','necklace','bracelet','brooch','loose-stone','other']);
const RESULT_TYPES=new Set(['not-tested','observation','supports','contradicts','inconclusive','unavailable','not-applicable']);
const str=(v,max=500)=>String(v??'').trim().slice(0,max);
const number=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max?v:null;
export function newInvestigation({number:episodeNumber=1,itemType='ring',title='',itemId=null}={}){
 if(!ITEM_TYPES.has(itemType))throw Error('Unknown item type.');
 if(number(episodeNumber,1,999999)===null)throw Error('Invalid mystery number.');
 return {
  schemaVersion:1,id:globalThis.crypto?.randomUUID?.()??`mystery-${episodeNumber}`,
  series:'Real, Fake, or Who Knows?',number:episodeNumber,itemType,title:str(title,120),
  itemId:itemId==null?null:str(itemId,100),stage:1,activeTestId:'visual',
  claim:'',purchasePrice:'',intro:'I make and research jewelry. I am not a certified gemologist.',
  initialAssessment:{identity:'',valueRange:'',confidence:'',sources:[]},
  finalAssessment:{identity:'',valueRange:'',confidence:'',sources:[]},
  hypotheses:[],notes:'',tests:TEST_CATALOG.filter(t=>t.applies.includes(itemType)).map(t=>({
   id:t.id,label:t.label,measures:t.measures,status:'not-tested',reading:'',unit:'',conditions:'',reference:'',observation:'',interpretation:'',hypothesis:'',confidence:'',followUp:'',safetyNote:''
  })),
  poll:{question:'Real, Fake, or Who Knows?',choices:['Real','Fake','Who Knows?'],votesHidden:true,results:null},
  clips:[],nextMystery:''
 };
}
export function setStage(episode,stage){
 if(number(stage,1,8)===null)throw Error('Use a stage from 1 to 8.');
 return {...episode,stage};
}
export function recordTest(episode,id,change){
 const target=episode.tests.find(t=>t.id===id);
 if(!target)throw Error('Unknown test.');
 if(change.status!==undefined&&!RESULT_TYPES.has(change.status))throw Error('Invalid result status.');
 const patch={};
 for(const key of ['status','reading','unit','conditions','reference','observation','interpretation','hypothesis','confidence','followUp','safetyNote']){
  if(change[key]!==undefined)patch[key]=key==='status'?change[key]:str(change[key],2000);
 }
 return {...episode,activeTestId:id,tests:episode.tests.map(t=>t.id===id?{...t,...patch}:t)};
}
export function addClipMarker(episode,{label='',atSeconds=0,stage=episode.stage}={}){
 if(!Number.isFinite(atSeconds)||atSeconds<0||atSeconds>86400)throw Error('Invalid clip time.');
 if(number(stage,1,8)===null)throw Error('Invalid clip stage.');
 return {...episode,clips:[...episode.clips,{label:str(label,120),atSeconds,stage}]};
}
export function evidenceCounts(episode){
 const counts={tested:0,supports:0,contradicts:0,inconclusive:0};
 for(const test of episode.tests){
  if(!['not-tested','unavailable','not-applicable'].includes(test.status))counts.tested++;
  if(test.status in counts)counts[test.status]++;
 }
 return counts;
}
export function episodeOverlay(episode){
 const active=episode.tests.find(t=>t.id===episode.activeTestId)??episode.tests[0]??null;
 const stage=episode.stage;
 const scene=stage<=3?'mystery':stage<=5?'bench':stage<=7?'evidence':'verdict';
 const initial=episode.initialAssessment||{},final=episode.finalAssessment||{};
 const comparison=stage===7?{
  before:initial.identity||'Unknown',beforeValue:initial.valueRange||'Not estimated',
  after:final.identity||'Unknown',afterValue:final.valueRange||'Not estimated'
 }:null;
 return {
  title:`Mystery #${String(episode.number).padStart(3,'0')}`,
  subtitle:episode.title||episode.itemType,stage,scene,
  stageLabel:INVESTIGATION_STAGES[stage-1],
  test:stage>=4&&stage<=6&&active?{label:active.label,reading:active.reading,unit:active.unit,observation:active.observation}:null,
  evidence:stage>=6?evidenceCounts(episode):null,
  comparison,poll:(stage===3||stage===8)?{
   question:episode.poll.question,choices:episode.poll.choices,votesHidden:episode.poll.votesHidden
  }:null
 };
}
