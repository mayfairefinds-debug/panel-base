import {createMerchantWorkspace} from './workspace.js';
import {preferences} from './legacy/preferences.mjs';
import {showPreferences} from './legacy/src/show-plan.mjs';
const result=document.querySelector('#results');let passed=0,failed=0;
const assert=(v,m)=>{if(!v)throw Error(m);};
const wait=async fn=>{for(let n=0;n<150;n++){if(fn())return;await new Promise(r=>setTimeout(r,20));}throw Error('Timed out waiting for Shows');};
async function check(name,fn){try{await fn();passed++;result.append(Object.assign(document.createElement('li'),{textContent:`PASS ${name}`}));}catch(e){failed++;result.append(Object.assign(document.createElement('li'),{textContent:`FAIL ${name}: ${e.message}`}));}}
const W='b9000000-0000-0000-0000-000000000001',U='a9000000-0000-0000-0000-000000000001',I='c9000000-0000-0000-0000-000000000001',J='c9000000-0000-0000-0000-000000000002',K='c9000000-0000-0000-0000-000000000003';
const rows=[I,J,K].map((id,i)=>({id,workspace_id:W,title:['Fixture bracelet','Fixture ring','Unfinished fixture'][i],listing_title:['Fixture bracelet','Fixture ring','Unfinished fixture'][i],status:i===2?'attention':'published',sku:'SKU'+i,quantity:1,currency_code:'USD',intake_cost_minor:200,approved_price_minor:i===2?null:4000,suggested_price_minor:4000,version:1,shopify_variant_gid:i===2?null:`gid://shopify/ProductVariant/${i+1}`,inspection_results:i===2?{}:{weight_g:'8.5'},created_at:'2026-11-12T12:00:00Z'}));
const variants=rows.slice(0,2).map((item,i)=>({id:item.shopify_variant_gid,sku:item.sku,price:'40.00',inventoryQuantity:1,product:{id:`gid://shopify/Product/${i+1}`,title:item.title,status:'ACTIVE'}}));
let settings=preferences({}),saved=showPreferences({preparations:{sessions:[{id:'main',name:'Main fixture',channel:'whatnot',startMinor:1000,itemIds:[I,J]},{id:'ebay',name:'eBay fixture',channel:'ebay',startMinor:500,itemIds:[I]}]}}),version=1,failSave=false,holdSave,releaseSave;
const remoteShows=['Friday fixtures','Combine source'].map((title,i)=>({id:`e9000000-0000-0000-0000-00000000000${i+1}`,title,status:'scheduled',scheduledStartAt:'2099-01-02T18:00:00Z',url:`https://www.whatnot.com/live/fixture-${i}`}));
const calls=[],client={async call(path,options={}){
 calls.push({path,method:options.method,body:structuredClone(options.body)});
 if(path==='/shows'){
  if(options.method==='PUT'){
   if(holdSave)await new Promise(r=>releaseSave=r);
   if(failSave){const e=Error('Fixture save conflict. Your draft is kept.');e.status=409;throw e;}
   assert(options.body.version===version,'Stale fixture version');saved=showPreferences(options.body.shows);version++;return {shows:saved,version};
  }return {shows:saved,version};
 }
 if(path==='/connectors/whatnot')return {shows:structuredClone(remoteShows),nextCursor:null};
 if(path==='/preferences')return {preferences:settings};
 if(path.startsWith('/organizer'))return {items:structuredClone(rows),hasMore:false};
 if(path.startsWith('/items?'))return {items:[rows[2]],hasMore:false,offset:1};
 if(path==='/connectors/shopify'){
  assert(options.body.operation==='list','Shows attempted a provider write');return {items:structuredClone(variants),shop:{name:'Fixture store',currencyCode:'USD'},pageInfo:{hasNextPage:false}};
 }
 const id=path.split('/')[2];return {item:rows.find(i=>i.id===id),photos:[],research:[]};
}};
const auth={async signIn(){return {user:{id:U,email:'fixture@example.test'},accessToken:'synthetic-session',expiresAt:Date.now()+3600000};},async signOut(){}};
const app=createMerchantWorkspace({panelSettings:{read:()=>null,write(){}},auth,reader:{async read(){return [{id:W,name:'Shows fixture workspace'}];}},repository:{async list(){return {items:[],nextOffset:null};}},workflowClient:client});document.querySelector('#fixture').append(app);app.mount();
const shows=app.querySelector('#merchant-shows');
const button=(label,root=shows)=>[...root.querySelectorAll('button')].find(b=>b.textContent===label),control=label=>shows.querySelector(`[aria-label="${label}"]`);
function enter(label,value){const n=control(label);assert(n,'Missing '+label);n.value=value;n.dispatchEvent(new Event('input',{bubbles:true}));}
function change(label,value){const n=control(label);n.value=value;n.dispatchEvent(new Event('change',{bubbles:true}));}
const order=()=>[...shows.querySelectorAll('ol[aria-label="Show running order"]>li')];
await check('Shows opens from navigation and restores account lineups with current catalog',async()=>{
 app.querySelector('[name=email]').value='fixture@example.test';app.querySelector('[name=password]').value='fixture-password';app.querySelector('form').requestSubmit();await wait(()=>app.querySelector('[aria-label="Business workspace"]'));
 button('Shows',app).click();await wait(()=>shows.textContent.includes('Main fixture · running order')&&shows.textContent.includes('3 inventory items loaded'));assert(order().length===2,'Saved lineup missing');assert(shows.textContent.includes('Add items from the Inventory panel')&&shows.textContent.includes('Choose an available event'),'Planning boundary missing');await wait(()=>shows.querySelector('[aria-label="Existing Whatnot shows"] li'));assert(calls.filter(call=>call.path==='/connectors/whatnot').length===1,'Navigation did not query available shows');assert(!control('New show name'),'Unbound Whatnot creation still offered');
});
await check('creating a show and moving inventory preserves other-channel membership',async()=>{
 button('Set up running order',shows.querySelector('[aria-label="Existing Whatnot shows"] li')).click();await wait(()=>shows.textContent.includes('Friday fixtures · running order'));
 assert(shows.textContent.includes('This show is empty.'),'Empty running order has no instructions');assert(!control('Show name').closest('details'),'Basic setup is hidden');
 const inventory=app.querySelector('#merchant-inventory');assert(!shows.querySelector('[aria-label="Available show inventory"]'),'Duplicate inventory remains');
 const targets=inventory.querySelector('[aria-label="Show for Fixture bracelet"]'),target=[...targets.options].find(o=>o.textContent==='Friday fixtures').value;
 targets.value=target;button('Add to show',targets.closest('tr')).click();
 inventory.querySelector('[aria-label="loaded inventory image view"]').click();
 const card=[...inventory.querySelectorAll('[data-item-id]')].find(n=>n.dataset.itemId===J),transfer=new DataTransfer();card.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:transfer}));shows.querySelector('ol[aria-label="Show running order"]').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));
 assert(order().length===2,'Cross-panel items not added');assert(inventory.querySelectorAll('[data-item-id]').length===2,'Inventory item moved out of its source');
 button('Save show').click();await wait(()=>saved.preparations.sessions.some(s=>s.name==='Friday fixtures'&&s.itemIds.length===2));assert(saved.preparations.sessions.find(s=>s.id==='ebay').itemIds.includes(I),'Other-channel lineup changed');assert(rows[0].quantity===1,'Planning changed stock');
});
await check('selecting the same connected event reopens its list without duplicating or overwriting it',async()=>{
 const before=saved.preparations.sessions.length;button('Set up running order',shows.querySelector('[aria-label="Existing Whatnot shows"] li')).click();button('Save show').click();await wait(()=>!button('Save show').disabled);assert(order().length===2,'Reopening lost items');assert(saved.preparations.sessions.length===before,'Duplicate linked plan');assert(saved.preparations.sessions.find(s=>s.name==='Friday fixtures').whatnotShowId===remoteShows[0].id,'Event identity was not saved');
});
await check('keyboard reorder and drag placement use the same saved running order',async()=>{
 control('Move Fixture ring up').click();assert(order()[0].textContent.includes('Fixture ring'),'Move up failed');
 const transfer=new DataTransfer(),grip=control('Drag Fixture bracelet to reorder');grip.dispatchEvent(new DragEvent('dragstart',{dataTransfer:transfer,bubbles:true}));order()[0].dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true,cancelable:true}));assert(order()[0].textContent.includes('Fixture bracelet'),'Drag placement failed');
});
await check('planned starting bids require Apply and do not change the store price',async()=>{
 enter('Planned start for Fixture bracelet','7.50');assert(!saved.preparations.sessions.some(s=>s.itemStarts[I]===750),'Draft saved before Apply');const row=order().find(r=>r.textContent.includes('Fixture bracelet'));button('Apply start',row).click();button('Save show').click();await wait(()=>saved.preparations.sessions.some(s=>s.itemStarts[I]===750));assert(rows[0].approved_price_minor===4000,'Listing price changed');
});
await check('show name, local schedule and planning assumptions apply together',async()=>{
 shows.querySelector('.merchant-show-order details').open=true;enter('Show name','Friday jewelry');enter('Show date','2099-01-02');enter('Show time','18:00');enter('Start percentage','35');button('Apply show details').click();button('Save show').click();await wait(()=>saved.preparations.sessions.some(s=>s.name==='Friday jewelry'&&s.time==='18:00'));assert(saved.pricing.startPercent===35,'Pricing assumption not saved');
});
await check('pricing disclosure and unapplied setup survive running-order changes',async()=>{
 const details=shows.querySelector('[data-show-pricing]');assert(details.open,'Applied pricing disclosure collapsed');enter('Show name','Unapplied setup');control('Move Fixture ring up').click();assert(shows.querySelector('[data-show-pricing]').open,'Redraw collapsed pricing');assert(control('Show name').value==='Unapplied setup','Redraw lost pending setup');assert(!saved.preparations.sessions.some(s=>s.name==='Unapplied setup'),'Setup draft applied itself');enter('Show name','Friday jewelry');
});
await check('a failed save retains its exact request and retries only explicitly',async()=>{
 await wait(()=>!button('Save show').disabled);failSave=true;enter('Planned start for Fixture ring','12.00');button('Apply start',order().find(r=>r.textContent.includes('Fixture ring'))).click();button('Save show').click();await wait(()=>shows.textContent.includes('Fixture save conflict'));
 const attempts=calls.filter(c=>c.path==='/shows'&&c.method==='PUT'),last=attempts.at(-1);await new Promise(r=>setTimeout(r,750));assert(calls.filter(c=>c.path==='/shows'&&c.method==='PUT').length===attempts.length,'Failed save retried automatically');assert(control('Planned start for Fixture ring').value==='12.00','Failed draft lost');failSave=false;button('Save show').click();await wait(()=>saved.preparations.sessions.some(s=>s.itemStarts[J]===1200));const retry=calls.filter(c=>c.path==='/shows'&&c.method==='PUT').at(-1);assert(retry.body.requestId===last.body.requestId,'Retry used another request ID');
});
await check('Whatnot export requires explicit competing-offer checks and outcomes stay planning-only',async()=>{
 button('Download running order CSV').click();assert(shows.textContent.includes('Check competing offers'),'Unsafe export was allowed');for(const label of ['Competing offers checked for Fixture bracelet','Competing offers checked for Fixture ring']){const n=control(label);n.checked=true;n.dispatchEvent(new Event('change',{bubbles:true}));}
 change('Outcome for Fixture bracelet','sold');assert(!control('Competing offers checked for Fixture bracelet').checked,'Sold outcome retained clearance');assert(rows[0].quantity===1,'Outcome adjusted stock');change('Outcome for Fixture bracelet','rerun');
});
await check('removing an item holds it without deleting inventory and auto-group keeps curated shows',async()=>{
 enter('Planned start for Fixture ring','99.00');const row=order().find(r=>r.textContent.includes('Fixture ring'));button('Remove from show',row).click();button('Save show').click();await wait(()=>saved.preparations.held[J]);assert(rows.length===3,'Inventory item deleted');assert(button('Auto-group inventory').disabled,'Whatnot auto-group can create plans without events');
});
await check('combining shows clears removed setup drafts and select changes report pending Apply',async()=>{
 await wait(()=>!button('Save show').disabled);button('Set up running order',shows.querySelectorAll('[aria-label="Existing Whatnot shows"] li')[1]).click();
 change('Show mode','on_demand');assert(shows.querySelector('output').textContent.includes('Apply'),'Mode change was falsely reported saved');change('Show mode','auction');
 enter('Show name','Unapplied combined source');button([...shows.querySelectorAll('button')].find(b=>b.textContent.startsWith('Friday jewelry ·')).textContent).click();
 const merge=control('Show to combine');merge.value=[...merge.options].find(o=>o.textContent==='Combine source').value;button('Combine shows').click();button('Save show').click();await wait(()=>saved.preparations.sessions.some(s=>s.name==='Combined show'));assert(!saved.preparations.sessions.some(s=>s.name==='Combine source'||s.name==='Unapplied combined source'),'Removed show remained');assert(!shows.querySelector('output').textContent.includes('Apply'),'Orphan setup draft blocked Save');
});
await check('show layouts fit desktop/mobile and provider requests remain reads',async()=>{assert(document.documentElement.scrollWidth<=innerWidth+1,'Page overflow');assert(calls.filter(c=>c.path==='/connectors/shopify').every(c=>c.body.operation==='list'),'External write occurred');});
if(new URLSearchParams(location.search).has('shows-preview')){document.documentElement.dataset.showsPreviewReady='true';for(let n=0;n<300&&!document.documentElement.dataset.showsPreviewContinue;n++)await new Promise(r=>setTimeout(r,20));}
await check('sign-out during a save clears shows and ignores a late response',async()=>{
 await wait(()=>!button('Save show').disabled);holdSave=true;control('Move Fixture bracelet down')?.click();const showName=control('Show name');if(showName){enter('Show name','Private unsaved name');button('Apply show details').click();}button('Save show').click();await wait(()=>releaseSave);button('Sign out',app).click();releaseSave();await new Promise(r=>setTimeout(r,50));assert(!shows.textContent.includes('Friday jewelry')&&!shows.textContent.includes('Private unsaved name'),'Private shows remained');app.dispose();assert(!app.childElementCount,'Dispose retained owned content');
});
document.title=`${failed?'FAIL':'PASS'} Merchant shows: ${passed} passed, ${failed} failed`;document.documentElement.dataset.checksDone='true';
