import { createMerchantWorkspace } from './workspace.js';
import { preferences } from './legacy/preferences.mjs';
import * as drafts from './legacy/src/drafts.js';

const W='b9200000-0000-0000-0000-000000000001',U='a9200000-0000-0000-0000-000000000001';
const records=[1,2].map(n=>({id:`c9200000-0000-0000-0000-${String(n).padStart(12,'0')}`,workspace_id:W,version:1,status:'ready_for_review',title:n===1?'Silver ring':'Blue pendant',listing_title:n===1?'Silver ring':'Blue pendant',description:'Synthetic item description.',condition:'Good',approved_price_minor:2500,suggested_price_minor:2500,intake_cost_minor:300,currency_code:'USD',quantity:1,weight_grams:4,inspection_results:{weight_g:'4'}}));
const calls=[],settings=preferences({inventory:{view:{stage:'all'}}}),saved=new Map();
let passed=0,failed=0;
const assert=(value,message)=>{if(!value)throw Error(message);};
async function wait(predicate){for(let n=0;n<200;n++){if(predicate())return;await new Promise(r=>setTimeout(r,20));}throw Error('Timed out');}
async function check(name,run){try{await run();passed++;document.querySelector('#results').append(Object.assign(document.createElement('li'),{textContent:'PASS '+name}));}catch(error){failed++;document.querySelector('#results').append(Object.assign(document.createElement('li'),{textContent:'FAIL '+name+': '+error.message}));}}
const client={async call(path,options={}){
  calls.push({path,method:options.method,body:options.body});
  if(path==='/preferences')return {preferences:settings};
  if(path.startsWith('/organizer'))return {items:structuredClone(records),hasMore:false};
  if(path.startsWith('/items?'))return {items:structuredClone(records),hasMore:false,offset:2};
  if(path==='/connectors/shopify'&&options.body.operation==='list')return {items:[],shop:{name:'Fixture',currencyCode:'USD'},pageInfo:{hasNextPage:false}};
  const item=records.find(item=>path===`/items/${item.id}`);if(item&&!options.method)return {item:structuredClone(item),research:[],photos:[]};
  throw Error('Unexpected fixture request '+path);
}};
const auth={async signIn(){return {accessToken:'layout-fixture',user:{id:U,email:'fixture@example.test'},expiresAt:Date.now()+3600000};},async signOut(){}};
const app=createMerchantWorkspace({auth,drafts,workflowClient:client,reader:{async read(){return [{id:W,name:'Layout fixture'}];}},repository:{async list(){return {items:[],nextOffset:null};}},panelSettings:{read:()=>null,write:(scope,value)=>saved.set(scope.userId+scope.workspaceId,structuredClone(value))}});
document.querySelector('#fixture').append(app);app.mount();
const button=(label,root=app)=>[...root.querySelectorAll('button')].find(node=>node.textContent===label),panel=id=>app.querySelector(`#merchant-${id}`),control=label=>[...app.querySelectorAll(`[aria-label="${label}"]`)].find(node=>!node.closest('[hidden]'));
const mutate=(node,value)=>{node.value=value;node.dispatchEvent(new Event('input',{bubbles:true}));};
const writes=()=>calls.filter(call=>['PATCH','PUT'].includes(call.method)||call.path==='/intake'||call.path.endsWith('/research')||call.body?.operation==='publish'||call.path==='/marketplaces/publish');
await check('primary header stays compact and Tools exposes the secondary launchers',async()=>{
  app.querySelector('[name=email]').value='fixture@example.test';app.querySelector('[name=password]').value='fixture';app.querySelector('form[aria-label="Sign in"]').requestSubmit();await wait(()=>panel('inventory').querySelectorAll('tbody tr').length===2&&control('Paid each ($)'));
  const labels=[...app.querySelector('.merchant-nav').querySelectorAll('button')].map(node=>node.textContent);assert(labels.join('|')==='Add inventory|Queue|Inventory|Shows|Tools','Too many primary launchers');
  button('Tools').click();assert(app.querySelector('.merchant-tools-menu').matches(':popover-open'),'Tools did not open in the top layer');assert(button('Compact workspace')&&button('Item viewer')&&button('Panel settings'),'Secondary tools missing');button('Tools').click();
});
await check('desktop work areas fit the visible screen with a separate viewer lane',async()=>{
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  if(innerWidth>=800){assert(Math.abs(app.getBoundingClientRect().height-innerHeight)<2,'Workspace is not screen-height');for(const id of ['intake','input','inventory','item-viewer']){const rect=panel(id).getBoundingClientRect();assert(rect.left>=-1&&rect.right<=innerWidth+1&&rect.top>=39&&rect.bottom<=innerHeight+1,id+' escaped screen');}const list=panel('inventory').getBoundingClientRect(),viewer=panel('item-viewer').getBoundingClientRect();assert(list.right<=viewer.left,'List covers viewer');}
  assert(document.documentElement.scrollWidth<=innerWidth+1,'Page overflows horizontally');assert(panel('item-viewer').textContent.includes('Hover an item'),'Empty viewer has no guidance');
});
await check('review leads with paired primary fields and keeps secondary information in disclosures',async()=>{
  button('Queue').click();await wait(()=>control('Review Silver ring'));control('Review Silver ring').click();await wait(()=>control('Title'));
  assert(control('Current item').textContent==='Silver ring','Viewer does not identify its current item');const form=panel('item-viewer').querySelector('form[aria-label="Review item"]');
  assert(form.querySelectorAll('details').length===3&&[...form.querySelectorAll('details')].every(node=>!node.open),'Advanced fields are not compact');
  if(panel('item-viewer').layoutContext.width>=340){const price=control('Selling price ($)').getBoundingClientRect(),condition=control('Condition').getBoundingClientRect();assert(Math.abs(price.top-condition.top)<2,'Primary fields waste separate full rows');}
  assert(!panel('queue').querySelector('form[aria-label="Review item"]'),'Review returned beneath Queue');
});
await check('Compact workspace retains native controls and drafts while reflowing geometry',async()=>{
  const title=control('Title'),cost=control('Paid each ($)'),price=control('Queue price for Silver ring');mutate(title,'Cached review draft');mutate(cost,'7');mutate(price,'99.00');
  button('Tools').click();button('Compact workspace',app.querySelector('.merchant-tools-menu')).click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  assert(control('Title')===title&&title.value==='Cached review draft'&&control('Paid each ($)')===cost&&cost.value==='7'&&control('Queue price for Silver ring')===price&&price.value==='99.00','Reflow replaced a control or discarded a draft');assert(writes().length===0,'Reflow committed an item');assert(saved.size>0,'Layout was not persisted');
});
await check('pinned work panels reject reflow atomically with visible feedback',()=>{
  const viewer=panel('item-viewer'),style=viewer.getAttribute('style');viewer.setAttribute('pinned','');button('Tools').click();button('Compact workspace',app.querySelector('.merchant-tools-menu')).click();assert(viewer.getAttribute('style')===style,'Pinned panel moved');assert(app.querySelector('.merchant-tools-menu').matches(':popover-open')&&app.querySelector('.merchant-tools-menu').textContent.includes('Unpin'),'Rejection feedback is not visible');viewer.removeAttribute('pinned');button('Tools').click();
});
if(new URLSearchParams(location.search).has('compact-preview')){
  window.compactNativeSetup=()=>{const title=control('Title');title.focus({preventScroll:true});title.setSelectionRange(0,title.value.length);const row=panel('queue').querySelector(`tr[data-item-id="${records[1].id}"] .collection-title`);if(innerWidth<800)return null;const rect=row.getBoundingClientRect();return window.compactPoint={x:rect.left+Math.min(30,rect.width/2),y:rect.top+rect.height/2};};
  window.compactShowPreview=()=>{const row=panel('queue').querySelector(`tr[data-item-id="${records[1].id}"] .collection-title`);row.closest('tr').dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));};
  window.compactEnterPreview=()=>{panel('queue').querySelector(`tr[data-item-id="${records[1].id}"] .collection-title`).closest('tr').dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));panel('item-viewer').dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));};
  window.compactDismissPreview=()=>control('Title').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  window.compactTitlePoint=()=>{const rect=control('Title').getBoundingClientRect();return {x:rect.left+30,y:rect.top+rect.height/2};};
  window.compactNativeState=()=>({documentFocused:document.hasFocus(),text:control('Title').value,focused:document.activeElement===control('Title'),preview:!app.querySelector('[aria-label="Hovered item information"]').hidden,previewText:app.querySelector('[aria-label="Hovered item information"]').textContent,writes:writes().length,hit:window.compactPoint?document.elementFromPoint(window.compactPoint.x,window.compactPoint.y)?.outerHTML.slice(0,250):null});
  window.compactPreviewPoint=()=>{const rect=app.querySelector('[aria-label="Hovered item information"]').getBoundingClientRect();return {x:rect.left+20,y:rect.top+20};};
  document.documentElement.dataset.compactPreviewReady='true';
  await check('hover overlays information while retaining the selected draft and focus',async()=>{await wait(()=>document.documentElement.dataset.compactPreviewContinue);assert(document.documentElement.dataset.compactPreviewContinue==='pass',document.documentElement.dataset.compactPreviewError||'Native scenario failed');});
}
await check('invalid controls inside collapsed sections are revealed without a request',()=>{
  const stamp=control('Jewelry stamps / hallmarks'),section=stamp.closest('details');stamp.setCustomValidity('Fixture observation needs correction');panel('item-viewer').querySelector('form[aria-label="Review item"]').requestSubmit();assert(section.open,'Invalid section stayed collapsed');assert(writes().length===0,'Invalid form wrote data');stamp.setCustomValidity('');section.open=false;
});
await check('scope clearing closes tools and clears the current identity and cached forms',async()=>{button('Tools').click();button('Sign out').click();await wait(()=>app.hasAttribute('data-signed-out'));assert(!app.querySelector('.merchant-tools-menu').matches(':popover-open')&&!app.textContent.includes('Cached review draft'),'Private scope remained');app.dispose();assert(!app.childElementCount,'Disposed workspace retained nodes');});
document.title=`${failed?'FAIL':'PASS'} Compact workspace: ${passed} passed, ${failed} failed`;
