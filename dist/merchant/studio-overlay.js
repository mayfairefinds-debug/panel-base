import {CANVAS,elementLabel,sanitizeLayout} from './studio-layout.js';
// OBS Browser Source has a separate browser profile; sync via the local host, not localStorage.
const el=id=>document.getElementById(id);
let revision=-1;
async function refresh(){
 try{
  const response=await fetch('/merchant/studio-live',{cache:'no-store'});
  if(!response.ok)throw Error('Disconnected');
  const {overlay:o,revision:rev}=await response.json();
  if(rev===revision)return;revision=rev;
  const display=o.display||{};
  const layer=el('studio-dynamic-layer');
  if(o.layout?.version===1){
   const layout=sanitizeLayout(o.layout);
   const widgets=layout.scenes[layout.activeScene]||[];
   const content=[];
   for(const widget of [...widgets].sort((a,b)=>a.z-b.z)){
    if(!widget.visible)continue;
    const w=document.createElement('div');
    w.className='live-widget';w.dataset.type=widget.type;
    w.textContent=elementLabel(widget,o);
    w.style.left=widget.x/CANVAS.width*100+'%';w.style.top=widget.y/CANVAS.height*100+'%';
    w.style.width=widget.w/CANVAS.width*100+'%';w.style.height=widget.h/CANVAS.height*100+'%';
    w.style.zIndex=String(widget.z+1);
    content.push(w);
   }
   layer.replaceChildren(...content);layer.hidden=false;
   el('brand').hidden=true;el('case').hidden=true;el('bottom').hidden=true;
   return;
  }
  layer.hidden=true;layer.replaceChildren();
  el('overlay').dataset.scene=display.scene&&display.scene!=='auto'?display.scene:o.scene||'mystery';
  el('brand').hidden=display.logo===false||display.brand==='plain';
  el('brand-name').textContent=display.brand==='fire'?'MAYFAIRE FIRE · STUDIO':'MAYFAIRE FINDS · STUDIO';
  el('case').hidden=display.title===false;
  el('bottom').hidden=display.details===false;
  el('case').textContent=o.title||'STUDIO';
  el('stage').textContent=o.stageLabel||'Ready for an investigation';
  const test=o.test,comparison=o.comparison,poll=o.poll,evidence=o.evidence;
  el('test-panel').hidden=!test;
  el('evidence-panel').hidden=!(evidence||comparison||poll);
  if(test){
   el('test-label').textContent=test.label||'Current test';
   el('reading').textContent=[test.reading,test.unit].filter(Boolean).join(' ')||o.subtitle||'Not tested yet';
   el('observation').textContent=test.observation||'';
  }
  if(comparison){
   el('evidence-label').textContent='Before → After';
   el('evidence').textContent=(comparison.before||'Unknown')+' → '+(comparison.after||'Unknown');
   el('poll').textContent=(comparison.beforeValue||'')+' / '+(comparison.afterValue||'');
  }else if(evidence){
   el('evidence-label').textContent='Evidence recap';
   el('evidence').textContent=(evidence.tested||0)+' tests recorded · '+(evidence.inconclusive||0)+' inconclusive';
   el('poll').textContent='';
  }else if(poll){
   el('evidence-label').textContent=poll.votesHidden?'Your prediction':'Audience prediction';
   el('evidence').textContent=(poll.choices||[]).join(' · ');
   el('poll').textContent=poll.votesHidden?'Results hidden — explain your reasoning':'Reveal enabled (no vote tally connected)';
  }
 }catch{el('stage').textContent='Studio disconnected';}
}
await refresh();setInterval(refresh,500);
