import {sanitizeLayout} from '../../dist/merchant/studio-layout.js';
/** Local OBS bridge: presentation-only memory, never inventory, notes, or credentials. */
const empty=Object.freeze({title:'Real, Fake, or Who Knows?',subtitle:'No active mystery',stage:0,stageLabel:'Studio offline',test:null,evidence:{tested:0,supports:0,contradicts:0,inconclusive:0},poll:{question:'Real, Fake, or Who Knows?',choices:['Real','Fake','Who Knows?'],votesHidden:true}});
const short=(v,n=160)=>typeof v==='string'?v.slice(0,n):'';
const safeCount=v=>Number.isSafeInteger(v)&&v>=0&&v<=100? v:0;
export function createStudioBridge(){
 let current=empty,revision=0;
 const json=(res,code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':'none'});res.end(JSON.stringify(data));};
 return function handle(req,res,path,{publicOrigin}={}){
  if(path!=='/merchant/studio-live')return false;
  if(publicOrigin){json(res,404,{error:'Local Studio is not available on published sites.'});return true;}
  const local=/^(127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress||'');
  if(!local){json(res,403,{error:'Local only'});return true;}
  if(req.method==='GET'){json(res,200,{revision,overlay:current});return true;}
  if(req.method!=='POST'){json(res,405,{error:'Method not allowed'});return true;}
  const origin=req.headers.origin;
  const expected=`http://127.0.0.1:${req.socket.localPort}`;
  if(origin!==expected||req.headers['content-type']?.split(';')[0]?.trim()!=='application/json'){
   json(res,403,{error:'Use the local Studio page.'});return true;
  }
  (async()=>{
   let size=0,parts=[];
   for await(const part of req){size+=part.length;if(size>65536){json(res,413,{error:'Overlay too large'});return;}parts.push(part);}
   let payload;try{payload=JSON.parse(Buffer.concat(parts).toString());}catch{json(res,400,{error:'Bad JSON'});return;}
   if(payload?.clear===true){current=empty;revision++;json(res,200,{revision});return;}
   if(!payload?.overlay||typeof payload.overlay!=='object'){json(res,400,{error:'Missing overlay'});return;}
   const o=payload.overlay;
   const stage=Number.isInteger(o.stage)&&o.stage>=1&&o.stage<=8?o.stage:0;
   current={
    layout:o.layout?sanitizeLayout(o.layout):null,
    title:short(o.title,80),subtitle:short(o.subtitle,120),stage,scene:['mystery','bench','evidence','verdict'].includes(o.scene)?o.scene:'mystery',
    stageLabel:short(o.stageLabel,80),
    display:{logo:o.display?.logo!==false,title:o.display?.title!==false,details:o.display?.details!==false,scene:['auto','mystery','bench','evidence','verdict'].includes(o.display?.scene)?o.display.scene:'auto',brand:['finds','fire','plain'].includes(o.display?.brand)?o.display.brand:'finds'},
    test:o.test&&typeof o.test==='object'?{
     label:short(o.test.label,100),reading:short(o.test.reading,80),
     unit:short(o.test.unit,30),observation:short(o.test.observation,240)
    }:null,
    evidence:o.evidence&&typeof o.evidence==='object'?Object.fromEntries(['tested','supports','contradicts','inconclusive'].map(key=>[key,safeCount(o.evidence?.[key])])):null,
    comparison:o.comparison&&typeof o.comparison==='object'?{before:short(o.comparison.before,120),beforeValue:short(o.comparison.beforeValue,120),after:short(o.comparison.after,120),afterValue:short(o.comparison.afterValue,120)}:null,
    poll:o.poll&&typeof o.poll==='object'?{question:short(o.poll.question,120),choices:Array.isArray(o.poll.choices)?o.poll.choices.slice(0,3).map(x=>short(x,50)):[],votesHidden:o.poll.votesHidden!==false}:null
   };
   revision++;json(res,200,{revision});
  })().catch(()=>{if(!res.headersSent)json(res,400,{error:'Invalid request'});});
  return true;
 };
}
