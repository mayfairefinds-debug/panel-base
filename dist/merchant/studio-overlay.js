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
