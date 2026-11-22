import {element} from '../atoms/ui.js';
import {button} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';
import {banner} from '../atoms/overlays.js';
import {tokenPack} from './token-policy.js';

/** Account wallet UI. The server owns balances, packs and every grant/debit. */
export function createTokensView({client}) {
 let scope,epoch=0,request,busy=false,purchaseId=null,purchaseWorkspace=null;
 const status=element('div',{'aria-live':'polite'}),body=element('div',{className:'merchant-token-options'}),history=element('div',{style:{overflowX:'auto',maxWidth:'100%'}});
 const root=stack([element('p',{},'One token covers an item’s AI draft and one successful rerun. Another token covers the next run and its rerun. Technical failures return the reserved allowance.'),
  element('p',{},'Tokens belong to your account. Earned tokens and purchased tokens fund the same item allowance.'),button('Refresh tokens',{onClick:()=>refresh()}),status,body,history],{className:'merchant-token-wallet'});
 function clear(){epoch++;request?.abort();scope=null;busy=false;purchaseId=purchaseWorkspace=null;body.replaceChildren();history.replaceChildren();status.replaceChildren();}
 async function call(path,options={}){return client.call(path,{...scope,...options,signal:request.signal});}
 async function buy(pack){if(!scope||busy)return;busy=true;const own=epoch;purchaseWorkspace=scope.workspaceId;
  status.replaceChildren(element('p',{role:'status'},'Preparing Shopify approval…'));
  try{const data=await call('/tokens',{method:'POST',body:{action:'buy',packId:pack.id}});if(own!==epoch)return;purchaseId=data.purchaseId;showPurchase(data);}
  catch(error){if(own===epoch)status.replaceChildren(banner(error.message,{tone:'warning'}),button('Check purchase status',{onClick:()=>purchaseId?reconcile(purchaseId,purchaseWorkspace):refresh()}));}
  finally{if(own===epoch)busy=false;}
 }
 function showPurchase(data){
  status.replaceChildren();
  if(data.state==='active'){status.append(element('p',{role:'status'},'Shopify confirmed the purchase. Your tokens are available.'));queueMicrotask(()=>refresh());return;}
  if(data.confirmationUrl){const url=new URL(data.confirmationUrl);if(url.protocol!=='https:'||url.username||url.password||!(url.hostname==='admin.shopify.com'||/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(url.hostname)))throw Error('Invalid Shopify approval address.');
   status.append(element('a',{href:url.href,target:'_blank',rel:'noopener noreferrer','data-ui':'button'},'Approve token purchase in Shopify'),element('p',{},'Approval opens in another tab. Your current item stays here.'));
  }else status.append(element('p',{},data.state==='creating'?'Purchase confirmation is uncertain. Check its status before starting another purchase.':`Shopify purchase: ${data.state}.`));
  if(purchaseId)status.append(button('Check purchase status',{onClick:()=>reconcile(purchaseId,purchaseWorkspace)}));
 }
 async function reconcile(id,workspaceId=scope?.workspaceId){if(!scope||busy)return;busy=true;const own=epoch;status.replaceChildren(element('p',{role:'status'},'Checking Shopify purchase…'));
  try{const data=await call('/tokens',{method:'POST',body:{action:'reconcile',purchaseId:id},workspaceId});if(own!==epoch)return;purchaseId=id;purchaseWorkspace=workspaceId;showPurchase(data);}catch(error){if(own===epoch)status.replaceChildren(banner(error.message,{tone:'warning'}));}finally{if(own===epoch)busy=false;}
 }
 async function refresh(){if(!scope||busy)return;const own=++epoch;request?.abort();request=new AbortController();busy=false;body.replaceChildren();history.replaceChildren();status.replaceChildren(element('p',{role:'status'},'Loading your tokens…'));
  try{const data=await call('/tokens');if(own!==epoch)return;
   if(data.configured===false){status.replaceChildren(element('p',{},'Token purchases aren’t available yet. Your inventory remains available.'));return;}
   if(!data.configured||![data.balance,data.reserved].every(n=>Number.isSafeInteger(n)&&n>=0)||!Array.isArray(data.packs)||!Array.isArray(data.history))throw Error('Token access returned an invalid response.');
   const packs=data.packs.map(pack=>tokenPack({...pack,active:true}));status.replaceChildren();
   body.append(element('strong',{},data.unlimited?'Operator account · unlimited access':`${data.balance} tokens available · ${data.reserved} reserved`));
   if(!data.enabled)body.append(element('p',{},'Token charging is off; purchases aren’t available yet.'));
   body.append(...packs.map(pack=>button(`${pack.tokens} tokens · $${(pack.priceMinor/100).toFixed(2)} USD`,{disabled:busy||!data.enabled||data.unlimited||!data.canBuy,onClick:()=>buy(pack)})));
   for(const pending of data.purchases||[]){if(['creating','pending'].includes(pending.state))body.append(button(`Check ${pending.tokens}-token purchase`,{onClick:()=>reconcile(pending.id,pending.workspace_id)}));}
   if(!packs.length)body.append(element('p',{},'No token packs are available yet.'));
   if(data.canBuy===false)body.append(element('p',{},'Shopify purchase approval requires a business owner or admin.'));
   const rows=data.history.map(row=>{if(!['purchase','reward','reserve','settle','release','reversal'].includes(row.kind)||!Number.isSafeInteger(row.delta)||!Number.isSafeInteger(row.held_delta))throw Error('Invalid token history.');return element('tr',{},[element('td',{},row.kind),element('td',{},String(row.delta)),element('td',{},String(row.held_delta)),element('td',{},new Date(row.created_at).toLocaleString())]);});
   history.append(element('table',{'data-ui':'table'},[element('caption',{},'Recent token activity'),element('thead',{},element('tr',{},['Activity','Available change','Reserved change','When'].map(text=>element('th',{scope:'col'},text)))),element('tbody',{},rows)]));
  }catch(error){if(own===epoch)status.replaceChildren(banner(error.status===404?'Token purchases aren’t available yet. Your inventory remains available.':error.message,{tone:'warning'}));}
 }
 root.connect=value=>{clear();scope={...value};request=new AbortController();};root.disconnect=clear;root.dispose=clear;root.refresh=refresh;root.reconcile=reconcile;return root;
}
