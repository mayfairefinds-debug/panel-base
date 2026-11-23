// OBS Browser Source has a separate browser profile; sync via the local host, not localStorage.
const el=id=>document.getElementById(id);
let revision=-1;
async function refresh(){
 try{
  const response=await fetch('/merchant/studio-live',{cache:'no-store'});
  if(!response.ok)throw Error('Disconnected');
  const {overlay:o,revision:rev}=await response.json();
  if(rev===revision)return;revision=rev;
  el('case').textContent=o.title||'STUDIO';
  el('stage').textContent=o.stageLabel||'Ready for an investigation';
  el('test-label').textContent=o.test?.label||'Current test';
  el('reading').textContent=[o.test?.reading,o.test?.unit].filter(Boolean).join(' ')||o.subtitle||'Waiting for Studio';
  el('observation').textContent=o.test?.observation||'';
  el('evidence').textContent=`${o.evidence?.tested||0} tested · ${o.evidence?.inconclusive||0} inconclusive`;
  el('poll').textContent=o.poll?.votesHidden?'Prediction poll: results hidden':'Prediction poll: reveal enabled';
 }catch{el('stage').textContent='Studio disconnected';}
}
await refresh();setInterval(refresh,500);
