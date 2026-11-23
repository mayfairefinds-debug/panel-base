import {element} from '../atoms/ui.js';
import {button,field,select,input} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';
import {episodeOverlay,INVESTIGATION_STAGES} from './investigation-episode.js';

const OVERLAY='/merchant/studio-overlay.html',OBS_URL='http://127.0.0.1:4173'+OVERLAY;
const row=items=>stack(items,{direction:'row',className:'studio-actions'});
const section=(title,children)=>element('section',{className:'studio-card'},[element('h3',{},title),...children]);
export function createStudioControl({source,onOpenInvestigations=()=>{},onOpenHost=()=>{}}){
 const root=element('section',{className:'merchant-studio-control','aria-label':'Studio control center'});
 const notice=element('output',{'aria-live':'polite'});
 let prefs={logo:true,title:true,details:true,scene:'auto',brand:'finds'},scope=null;
 const prefKey=()=>scope?'studio-control-v1:'+scope.userId+':'+scope.workspaceId:null;
 function savePrefs(){try{localStorage.setItem(prefKey(),JSON.stringify(prefs));}catch{}void broadcast();}
 async function broadcast(){
  const selected=source.state.selected;
  try{
   const payload=selected?{overlay:{...episodeOverlay(selected.episode),display:{...prefs}}}:{clear:true};
   const res=await fetch('/merchant/studio-live',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   if(!res.ok)throw Error('OBS local bridge unavailable');
   notice.textContent='Live overlay updated';
  }catch{notice.textContent='OBS bridge unavailable on this host. Studio controls are still usable.';}
 }
 function render(){
  const record=source.state.selected,episode=record?.episode;
  root.replaceChildren(
   element('header',{className:'studio-header'},[element('strong',{},'STUDIO · Production control'),element('small',{},'OBS live layout & graphics')]),
   section('Production preview',[
    element('iframe',{title:'OBS graphics preview',src:OVERLAY,loading:'lazy',className:'studio-obs-frame'}),
    row([
     button('Open Investigations',{onClick:onOpenInvestigations}),
     button('Open Host information',{onClick:onOpenHost}),
     button('Copy OBS Browser Source URL',{onClick:()=>navigator.clipboard?.writeText(OBS_URL).then(()=>notice.textContent='URL copied').catch(()=>notice.textContent='Clipboard unavailable')})
    ])
   ])
  );
  const scene=select([{value:'auto',label:'Follow show stage'},{value:'mystery',label:'Mystery graphic layout'},{value:'bench',label:'Testing bench graphic layout'},{value:'evidence',label:'Evidence graphic layout'},{value:'verdict',label:'Verdict graphic layout'}],{label:'Overlay graphics layout',value:prefs.scene});
  const brand=select([{value:'finds',label:'MayFaire Finds'},{value:'fire',label:'MayFaire Fire'},{value:'plain',label:'No brand name'}],{label:'Studio branding',value:prefs.brand});
  const logo=element('input',{type:'checkbox',checked:prefs.logo,'aria-label':'Show studio branding'});
  const title=element('input',{type:'checkbox',checked:prefs.title,'aria-label':'Show mystery title'});
  const details=element('input',{type:'checkbox',checked:prefs.details,'aria-label':'Show information panels'});
  const change=()=>{prefs={logo:logo.checked,title:title.checked,details:details.checked,scene:scene.value,brand:brand.value};savePrefs();render();};
  for(const control of [scene,brand,logo,title,details])control.addEventListener('change',change);
  root.append(section('On-screen layout & branding',[
   field('Graphics layout',scene),field('Studio brand',brand),
   element('label',{className:'studio-setting'},[logo,'Show MayFaire Studio branding']),
   element('label',{className:'studio-setting'},[title,'Show mystery/case title']),
   element('label',{className:'studio-setting'},[details,'Show stage-specific info panels']),
   element('p',{},'These options affect the OBS Browser Source graphics, not physical cameras or OBS scenes.')
  ]));
  if(episode){
   const stage=select(INVESTIGATION_STAGES.map((name,i)=>({value:String(i+1),label:String(i+1)+' · '+name})),{label:'Show stage',value:String(episode.stage)});
   root.append(section('Current production',[
    element('strong',{},record.title),
    element('p',{},'Stage '+episode.stage+' of 8 · '+INVESTIGATION_STAGES[episode.stage-1]),
    field('Current stage',stage),
    row([
     button('← Previous',{disabled:episode.stage===1,onClick:()=>setStage(episode.stage-1)}),
     button('Next stage →',{variant:'primary',disabled:episode.stage===8,onClick:()=>setStage(episode.stage+1)})
    ])
   ]));
   stage.addEventListener('change',()=>void setStage(Number(stage.value)));
  }else root.append(section('Ready when you are',[
    element('p',{},'The production layout is available without a show. Choose an investigation from the left flyout when you want to put item information on the OBS display.'),
    button('Browse investigations',{onClick:onOpenInvestigations})
  ]));
  root.append(section('Production connections',[
   element('p',{},'OBS uses its own cameras, recordings and scene collection. Studio manages the live Browser Source graphics.'),
   element('p',{},OBS_URL),
   button('Push overlay now',{onClick:()=>void broadcast()})
  ]),notice);
 }
 async function setStage(stage){
  const record=source.state.selected;if(!record)return;
  const episode={...record.episode,stage};
  try{await source.write({title:record.title,episode,sort_order:record.sort_order},{id:record.id});notice.textContent='Show stage saved to Supabase.';render();}catch(error){notice.textContent=error.message;}
 }
 return Object.freeze({node:root,connect(value){scope={userId:value.userId,workspaceId:value.workspaceId};try{const stored=JSON.parse(localStorage.getItem(prefKey())||'null');if(stored&&typeof stored==='object')prefs={logo:stored.logo!==false,title:stored.title!==false,details:stored.details!==false,scene:['auto','mystery','bench','evidence','verdict'].includes(stored.scene)?stored.scene:'auto',brand:['finds','fire','plain'].includes(stored.brand)?stored.brand:'finds'};}catch{}render();},update(){render();void broadcast();},disconnect(){scope=null;render();},dispose(){scope=null;root.replaceChildren();}});
}
