import { publicShare, shareDestination } from '../core/public-share.js';
import { sharePublic, copyPublicURL } from '../platform/public-sharing.js';
/** Bind explicit native markup, also used by the progressively enhanced Liquid recipe. */
export function bindPublicShare(root,source,{device=globalThis.navigator,messages={}}={}){
 const config=publicShare(source),life=new AbortController();let epoch=0,disposed=false;
 const summary=root.querySelector('summary'),status=root.querySelector('[data-share-status]'),url=root.querySelector('[data-share-url]'),native=root.querySelector('[data-share-native]'),copy=root.querySelector('[data-share-copy]');
 if(!summary||!status||!url||!native||!copy)throw new TypeError('Missing public share controls');
 url.value=config.url;native.hidden=typeof device?.share!=='function';native.disabled=false;copy.disabled=false;
 const labels={shared:'Sharing handed to your device.',cancelled:'Sharing cancelled.',failed:'Sharing could not be completed. Copy the public link or select it below.',unavailable:'Select and copy the public link below.',copied:'Public link copied.',handoff:'Destination opened. Complete sharing there; no post is confirmed.',...messages};
 for(const link of root.querySelectorAll('[data-share-destination]')){
  const id=link.dataset.shareDestination,href=config.destinations.includes(id)?shareDestination(config,id):null;
  if(!href){link.removeAttribute('href');link.hidden=true;continue;}
  link.href=href;link.hidden=false;link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';if(id!=='email')link.target='_blank';
  link.addEventListener('click',()=>{if(!disposed)status.textContent=labels.handoff;},{signal:life.signal});
 }
 const clear=()=>{++epoch;native.disabled=false;copy.disabled=false;};
 async function run(operation){
  if(disposed)return;const version=++epoch;native.disabled=true;copy.disabled=true;status.textContent='';
  const result=await operation(config,{device});
  if(disposed||version!==epoch)return;
  native.disabled=false;copy.disabled=false;status.textContent=labels[result.state];
  if(result.state==='failed'||result.state==='unavailable'){url.focus();url.select();}
 }
 native.addEventListener('click',()=>run(sharePublic),{signal:life.signal});
 copy.addEventListener('click',()=>run(copyPublicURL),{signal:life.signal});
 root.addEventListener('toggle',()=>{if(!root.open)clear();},{signal:life.signal});
 root.addEventListener('keydown',event=>{if(event.key==='Escape'&&root.open&&!event.defaultPrevented){event.preventDefault();event.stopPropagation();root.open=false;clear();summary.focus();}},{signal:life.signal});
 return {dispose(){if(disposed)return;disposed=true;clear();life.abort();native.disabled=true;copy.disabled=true;},snapshot:()=>({...config,destinations:[...config.destinations]})};
}
