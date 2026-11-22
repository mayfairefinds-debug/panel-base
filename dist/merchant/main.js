import {createInventoryEvents} from './platform/inventory-events.js';
import {createRecoveryView} from './recovery-view.js';
import {element} from '../atoms/ui.js';
import '../components/panels.js';
import {createPersistentAuth} from './platform/persistent-auth.js';
import { PROJECT } from './config.js';
import { createPasswordAuth } from './platform/auth.js';
import { createSupabaseReader } from './platform/supabase-rest.js';
import { createInventoryRepository } from './inventory-repository.js';
import { createPrivatePhotoReader } from './platform/storage.js';
import { createPhotoRepository } from './photo-repository.js';
import { createMerchantWorkspace } from './workspace.js';
import { createWorkflowClient } from './platform/workflow.js';
import * as drafts from './legacy/src/drafts.js';

const status = document.querySelector('#merchant-startup');
try {
  const route=new URL(location.href),purchase=route.searchParams.get('token_purchase');
  const initialPurchaseId=/^[0-9a-f-]{36}$/i.test(purchase||'')?purchase:null,shopifyConnected=route.searchParams.get('shopify')==='connected';
  const recovering=route.searchParams.get('recovery')==='1',recoveryCode=recovering?route.searchParams.get('code'):null;
  if(recovering){route.searchParams.delete('code');route.searchParams.delete('recovery');}
  const returnWorkspace=route.searchParams.get('workspace'),initialWorkspaceId=(initialPurchaseId||shopifyConnected)&&/^[0-9a-f-]{36}$/i.test(returnWorkspace||'')?returnWorkspace:null;
  if(initialPurchaseId||shopifyConnected)route.searchParams.delete('workspace');
  route.searchParams.delete('token_purchase');route.searchParams.delete('shopify');history.replaceState(null,'',route.pathname+route.search+route.hash);
  const auth=createPersistentAuth({signUp:createPasswordAuth(PROJECT).signUp,backendOrigin:PROJECT.url});
  if(recovering){
    const view=createRecoveryView({auth,code:recoveryCode,onClose:()=>location.replace('/merchant.html')});
    document.querySelector('#merchant-root').append(element('base-panel',{title:'Account recovery',style:{'--x':'20px','--y':'20px','--w':'360px','--h':'480px'}},view));status.hidden=true;
    window.addEventListener('pagehide',()=>{view.dispose();auth.dispose();},{once:true});
  }else{
  const reader = createSupabaseReader({...PROJECT,fetch:auth.fetch});
  const workspace = createMerchantWorkspace({commercial:true,initialWorkspaceId,initialPurchaseId,shopifyConnected, eventsFactory:options=>createInventoryEvents({...PROJECT,...options}),auth, reader, repository: createInventoryRepository({ reader }),
    photoRepository: createPhotoRepository({ reader, storage: createPrivatePhotoReader({...PROJECT,fetch:auth.fetch}) }), workflowClient: createWorkflowClient({fetch:auth.fetch}), drafts });
  document.querySelector('#merchant-root').append(workspace); workspace.mount(); status.hidden = true;
  document.documentElement.dataset.merchantReady = 'true';
  window.addEventListener('pagehide', () => {workspace.dispose();auth.dispose();}, { once: true });
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  }
} catch {
  status.textContent = 'Merchant’s Square could not start. Refresh this page to try again.';
}
