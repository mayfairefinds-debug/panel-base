import {createQueueView} from './queue-view.js';
import {element} from '../atoms/ui.js';
const W='b8100000-0000-0000-0000-000000000001',U='a8100000-0000-0000-0000-000000000001';
const item=(n,title,confidence)=>({id:`c8100000-0000-0000-0000-${String(n).padStart(12,'0')}`,workspace_id:W,title,listing_title:title,status:'ready_for_review',version:1,intake_cost_minor:100,approved_price_minor:1000,suggested_price_minor:1000,inspection_results:{},research_results:[{field_name:'identification_evidence',confidence,created_at:'2026-11-15'}]});
const records=Array.from({length:50},(_,i)=>item(i+1,`Item ${i+1}`,i/100));records[0]={...records[0],title:'Unidentified item',listing_title:'Unidentified item',status:'attention'};records[1].status='attention';
const calls=[];let failMore=true,failFeedback=false,releasePublication;const client={async call(path,options={}){calls.push({path,...options});if(path==='/marketplaces/publication-preview')return {channels:[{name:'Shopify'}],plan:{destinations:['online_store']}};if(path==='/marketplaces/publish')return new Promise(resolve=>releasePublication=resolve);if(path.startsWith('/items?')){const offset=Number(new URL(path,'https://fixture.invalid').searchParams.get('offset'));if(offset&&failMore)throw Error('Fixture page unavailable');return offset?{items:[item(51,'High confidence item',.99)],hasMore:false,offset:51}:{items:structuredClone(records),hasMore:true,offset:50};}if(options.method==='PATCH'){if(failFeedback)throw Error('Fixture stale item');records[0].version++;records[0].inspection_results.research_feedback=options.body.feedback;return {item:structuredClone(records[0])};}if(path.endsWith('/research'))return {status:'researching'};if(/^\/items\/[a-f0-9-]{36}$/.test(path)){const found=records.find(row=>row.id===path.split('/')[2]);return {item:structuredClone(found),research:[],photos:[]};}throw Error('Unexpected fixture request '+path);}};
const viewer=element('section',{'aria-label':'Item viewer'});const root=createQueueView({client,detailHost:viewer}),host=document.querySelector('#fixture'),results=document.querySelector('#results');host.append(root,viewer);let passed=0,failed=0;
const assert=(value,message)=>{if(!value)throw Error(message);},wait=async test=>{for(let i=0;i<150;i++){if(test())return;await new Promise(r=>setTimeout(r,20));}throw Error('Timed out');};
function clickApprove(id){const row=root.querySelector(`[data-item-id="${id}"]`),button=row.querySelector('[aria-label^="Approve "]');row.scrollIntoView({block:'nearest'});if(!button.getBoundingClientRect().height)row.querySelector('[data-row-actions-trigger]').click();button.click();}
async function check(name,run){try{await run();passed++;results.append(element('li',{},'PASS '+name));}catch(e){failed++;results.append(element('li',{},'FAIL '+name+': '+e.message));}}
root.connect({userId:U,workspaceId:W,accessToken:'fixture'});root.setVisible(true);
await check('search leads the queue, confidence defaults high to low, and count is a footer',async()=>{
 await wait(()=>root.querySelectorAll('tbody tr').length===49);const collection=root.querySelector('[data-ui=item-collection]');
 assert(collection.firstElementChild.matches('form'),'Search is not first');assert(collection.querySelector('[data-collection-footer]').querySelector('output'),'Count not in footer');assert(root.querySelector('tbody tr').dataset.itemId===records[49].id,'Default confidence order incorrect');assert(root.querySelector('th[aria-sort=descending]').textContent==='Confidence','Header does not reflect default');
 assert(![...root.querySelectorAll('button')].some(b=>['Refresh queue','Load more queued items'].includes(b.textContent)),'Old toolbar retained');assert(calls.filter(c=>c.path.includes('offset=50')).length===0,'Unrequested later page loaded');
});
await check('shared sort selector and header agree while unknown confidence remains last',()=>{
 const sort=root.querySelector('select[aria-label="Sort queued inventory"]');sort.value='confidence:asc';sort.dispatchEvent(new Event('change'));assert(root.querySelector('tbody tr').dataset.itemId===records[1].id,'Ascending sort incorrect');
 root.querySelector('th:nth-child(2) button').click();assert(sort.value==='confidence:desc','Header and selector diverged');
});
await check('scroll loads one bounded next page and a failed page waits for explicit retry',async()=>{
 const area=root.querySelector('[data-collection-scroll]');area.scrollIntoView({block:'center'});area.scrollTop=area.scrollHeight;await wait(()=>!root.querySelector('[data-collection-footer] button').hidden);const count=calls.filter(c=>c.path.includes('offset=50')).length;await new Promise(r=>setTimeout(r,300));assert(count===1&&calls.filter(c=>c.path.includes('offset=50')).length===1,'Failed page retried automatically');
 failMore=false;root.querySelector('[data-collection-footer] button').click();await wait(()=>root.querySelectorAll('tbody tr').length===50);assert(root.querySelector('tbody tr').textContent.includes('High confidence item'),'New page not confidence-sorted');
});
await check('unchanged and unrelated diffs retain the exact focused price control and its draft',()=>{
 const row=root.querySelector(`[data-item-id="${records[3].id}"]`),price=row.querySelector('input');price.value='24.50';price.dispatchEvent(new Event('input'));price.focus();
 root.applyItem({...records[4],version:2,title:'Updated other item',listing_title:'Updated other item'});
 assert(root.querySelector(`[data-item-id="${records[3].id}"]`)===row&&row.querySelector('input')===price&&document.activeElement===price&&price.value==='24.50','An unrelated diff replaced or blurred the edit');
 root.applyItem({...records[3],version:1});assert(row.querySelector('input')===price&&price.value==='24.50','Unchanged data replaced the price draft');
});
await check('existing Shopify listings leave new reviews and have channel-only actions in a separate section',()=>{
 const existing={...records[5],version:3,shopify_product_gid:'gid://shopify/Product/fixture',inspection_results:{channel_reapproval:{pending:true}}};root.applyItem(existing);
 assert(!root.querySelector(`[data-item-id="${existing.id}"]`),'Existing listing remained in new reviews');
 root.querySelector('[role=tab]:nth-child(3)').click();const row=root.querySelector(`[data-item-id="${existing.id}"]`);assert(row?.textContent.includes('approve channels only')&&row.textContent.includes('Approve channels'),'Existing listing appears as a new-product approval');
 assert(!root.querySelector('form[aria-label="Review item"]')&&!root.querySelector('form[aria-label="Identify item"]'),'Editor mounted under queue');root.querySelector('[role=tab]').click();
});
await check('a mapped draft without pending channel approval cannot publish from either row or Item viewer',async()=>{
 records[8]={...records[8],version:3,status:'draft',shopify_product_gid:'gid://shopify/Product/saved'};root.applyItem(records[8]);root.querySelector('[role=tab]:nth-child(3)').click();
 const row=root.querySelector(`[data-item-id="${records[8].id}"]`);assert(row.querySelector(`[aria-label="Approve ${records[8].title}"]`).disabled,'Mapped draft offers new-product approval');
 await root.showItem(records[8].id);assert(viewer.querySelector('[data-approve]')?.disabled,'Mapped draft offers publication from Item viewer');assert(!root.querySelector('[data-approve]'),'Full editor returned below Queue');root.querySelector('[role=tab]').click();
});
await check('published confirmations cannot be resurrected by an older item delta',()=>{
 root.applyItem({...records[6],version:3,status:'published'});root.applyItem({...records[6],version:2});assert(!root.querySelector(`[data-item-id="${records[6].id}"]`),'Published item reappeared');
});
await check('Approve shows loading on its own row and confirmed success removes it despite a stale optional snapshot',async()=>{
 const candidate={...records[11],version:9};root.applyItem(candidate);root.querySelector('[role=tab]').click();
 const row=root.querySelector(`[data-item-id="${candidate.id}"]`);clickApprove(candidate.id);
 const loading=row.querySelector('progress')?.getBoundingClientRect().height>0&&row.getAttribute('aria-busy')==='true'&&root.textContent.includes('Preparing to publish');
 await wait(()=>releasePublication);const release=releasePublication;releasePublication=null;
 release({status:'published',destinations:[{id:'shopify',name:'Shopify'}],item:{...candidate,version:8,status:'ready_for_review'}});
 await wait(()=>root.textContent.includes('Published to Shopify.'));
 assert(!root.querySelector(`[data-item-id="${candidate.id}"]`),'Confirmed item stayed in Queue after a stale optional snapshot');
 assert(loading,'The clicked row did not show its own loading state');
 root.applyItem(candidate);assert(!root.querySelector(`[data-item-id="${candidate.id}"]`),'An older update restored the completed row');
});
await check('rejected approval stays in Queue with an inline error and no automatic retry',async()=>{
 const candidate=records[12];clickApprove(candidate.id);await wait(()=>releasePublication);const release=releasePublication;releasePublication=null;
 const count=calls.filter(call=>call.path==='/marketplaces/publish').length;release({status:'not_confirmed'});
 await wait(()=>root.textContent.includes('Publication has not been confirmed'));
 const row=root.querySelector(`[data-item-id="${candidate.id}"]`);assert(row&&!row.querySelector('progress')&&row.textContent.includes('Publication has not been confirmed'),'Failure was not visible beside its retained item');assert(row.querySelector('[data-approval-message]').getBoundingClientRect().height>0,'Inline error was hidden in the action popover');
 assert(row.getAttribute('aria-busy')==='false','Failed row remained busy');await new Promise(resolve=>setTimeout(resolve,100));assert(calls.filter(call=>call.path==='/marketplaces/publish').length===count,'Rejected publication retried itself');
});
await check('unidentified items have a separate editor without fetching images or starting AI',async()=>{
 root.querySelector('[role=tab]:nth-child(2)').click();assert(root.querySelectorAll('tbody tr').length===1,'Identification section includes identified failures');root.querySelector('[aria-label="Identify Unidentified item"]').click();assert(viewer.querySelector('form[aria-label="Identify item"]'),'Missing compact identification editor');assert(!calls.some(c=>c.path.endsWith('/research')),'Opening identification called AI');assert(!root.querySelector('img'),'Images mounted without inspection');
});
await check('rejected identification stays editable and never starts AI',async()=>{
 const input=viewer.querySelector('[aria-label="What is this item?"]');input.value='A silver-tone clip earring';input.dispatchEvent(new Event('input'));failFeedback=true;viewer.querySelector('form[aria-label="Identify item"]').requestSubmit();await wait(()=>root.textContent.includes('Your identification is kept'));assert(input.value==='A silver-tone clip earring','Feedback draft discarded');assert(!calls.some(c=>c.path.endsWith('/research')),'Rejected edit called AI');failFeedback=false;
});
await check('explicit identification saves feedback/version before exactly one research request',async()=>{
 viewer.querySelector('form[aria-label="Identify item"]').requestSubmit();await wait(()=>root.textContent.includes('Sent back to AI.'));const writes=calls.filter(c=>c.method==='PATCH');assert(writes.at(-1).body.version===1&&writes.at(-1).body.feedback==='A silver-tone clip earring','Feedback/version binding changed');assert(calls.filter(c=>c.path.endsWith('/research')).length===1,'Research replayed');
});
await check('disconnect clears drafts, rows and pending pagination',()=>{root.disconnect();assert(!root.querySelector('tbody tr')&&!viewer.querySelector('textarea'),'Private identification data remained');root.dispose();});
document.title=`${failed?'FAIL':'PASS'} Queue: ${passed} passed, ${failed} failed`;document.documentElement.dataset.checksDone='true';
