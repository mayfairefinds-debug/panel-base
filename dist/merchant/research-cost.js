import {element} from '../atoms/ui.js';
/** Read-only quote before an explicit paid action. Database reservations remain authoritative. */
export function createResearchCost({client}) {
 const node=element('p',{'aria-label':'AI token cost','aria-live':'polite',hidden:true});let scope,epoch=0,request,shown=null,itemId=null,lastKey;
 async function read(id,signal){
  const wallet=await client.call('/tokens',{...scope,signal});
  if(wallet.enabled===false)return {enabled:false};if(wallet.enabled!==true)throw Error('Token access is not available.');
  const q=await client.call('/tokens/quote',{...scope,method:'POST',body:{itemId:id},signal});
  if(![0,1].includes(q.tokens)||!Number.isSafeInteger(wallet.balance)||wallet.balance<0)throw Error('Invalid token quote.');
  return {...q,balance:wallet.balance,enabled:true};
 }
 function paint(q){node.hidden=!q.enabled;if(!q.enabled){node.textContent='';return;}
  node.textContent=q.unlimited?'Operator account: unlimited AI access.':q.pending?'This item’s AI allowance is already reserved.':q.tokens===0?`Free rerun for this item · ${q.balance} tokens available.`:`AI costs 1 token and includes one successful rerun · ${q.balance} tokens available.`;
 }
 async function inspect(id){if(!scope)return;const key=id??'new';if(lastKey===key)return;lastKey=key;itemId=id;const own=++epoch;request?.abort();request=new AbortController();shown=null;node.hidden=false;node.textContent='Checking AI token cost…';
  try{const q=await read(id,request.signal);if(own!==epoch)return;shown=q;paint(q);}catch{if(own===epoch){node.hidden=false;node.textContent='Token cost could not be checked. Retry before sending to AI.';}}
 }
 async function confirm(id){if(!scope)return false;const own=epoch;request?.abort();request=new AbortController();
  try{const q=await read(id,request.signal);if(own!==epoch)return false;const previous=shown;shown=q;paint(q);
   if(!q.enabled)return true;
   if(q.pending)return true;
   if(!previous?.enabled||previous.tokens!==q.tokens||previous.unlimited!==q.unlimited){node.textContent+=' Cost updated; check it and send again.';return false;}
   if(!q.unlimited&&q.balance<q.tokens){node.textContent+=' Buy or earn tokens before sending.';return false;}return true;
  }catch{if(own===epoch){node.hidden=false;node.textContent='Token cost could not be checked. Your item is retained.';}return false;}
 }
 function clear(){epoch++;request?.abort();scope=null;shown=null;lastKey=undefined;itemId=null;node.hidden=true;node.textContent='';}
 return {node,inspect,confirm,connect(value){clear();scope={...value};},clear,dispose:clear,refresh(){lastKey=undefined;return inspect(itemId);}};
}
