import {createConnectionsView} from './connections-view.js';
import {marketplaceSettings} from './marketplace-policy.js';
import {preferences} from './legacy/preferences.mjs';
let passed=0,failed=0;const results=document.querySelector('#results'),fixture=document.querySelector('#fixture');
const assert=(value,message)=>{if(!value)throw Error(message);};
const wait=async predicate=>{for(let n=0;n<100;n++){if(predicate())return;await new Promise(r=>setTimeout(r,10));}throw Error('Timed out');};
async function check(label,run){try{await run();results.append(Object.assign(document.createElement('li'),{textContent:'PASS '+label}));passed++;}catch(error){results.append(Object.assign(document.createElement('li'),{textContent:`FAIL ${label}: ${error.message}`}));failed++;}}
const scope={workspaceId:'b6000000-0000-0000-0000-000000000001',accessToken:'fixture'},calls=[];
let saved=null,canManage=true,pending,settings=preferences({defaults:{cost:'4.00'}}),holdRules=null;
const client={call:async(path,options)=>{calls.push({path,options:structuredClone({...options,signal:undefined})});if(path==='/marketplaces'){if(holdRules)return holdRules;return {settings:structuredClone(settings.marketplaces),connectors:[{id:'shopify',name:'Shopify',capabilities:['createListing'],connection:saved}]};}if(path==='/preferences'){if(options.method==='PUT')settings=preferences(options.body);return {preferences:structuredClone(settings)};}if(options.method==='POST'){await new Promise(r=>pending=r);saved={provider:'shopify',label:'Fixture business',domain:'fixture.myshopify.com',status:'connected',version:1};return {connection:saved};}return {connections:saved?[saved]:[],canManage};}};
const view=createConnectionsView({client});fixture.append(view);
const storage={local:JSON.stringify(localStorage),session:JSON.stringify(sessionStorage)};
await check('disconnected UI never fetches credentials',async()=>{assert(calls.length===0,'Fetched without scope');view.connect(scope);await wait(()=>view.querySelector('form[aria-label="Shopify connection"]'));assert(calls[0].path==='/connections','Wrong endpoint');});
await check('known provider dropdown requests only required fields and clears secrets',async()=>{const picker=view.querySelector('[aria-label="Connector provider"]');assert(picker.options.length===2,'Unsupported provider listed');const secret=view.querySelector('[name=client_secret]');secret.value='fixture-secret';picker.value='whatnot';picker.dispatchEvent(new Event('change'));assert(secret.value==='','Provider switch retained secret');assert(view.querySelector('[name=access_token]')&&!view.querySelector('[name=domain]'),'Wrong provider fields');picker.value='shopify';picker.dispatchEvent(new Event('change'));});
await check('native form validation prevents empty connection submission',async()=>{view.querySelector('form[aria-label="Shopify connection"]').requestSubmit();assert(calls.length===1,'Invalid form sent');});
await check('save clears credential controls immediately and waits for server verification',async()=>{
 const form=view.querySelector('form[aria-label="Shopify connection"]');form.elements.domain.value='fixture.myshopify.com';form.elements.client_id.value='fixture-client';form.elements.client_secret.value='fixture-secret';form.requestSubmit();await wait(()=>pending);
 assert(form.elements.client_secret.value===''&&form.elements.client_id.value==='','Credentials retained');const call=calls.at(-1);assert(call.options.body.expected_version===0&&call.options.body.provider==='shopify','Missing revision/provider');
 pending();await wait(()=>view.textContent.includes('Fixture business'));assert(!view.textContent.includes('fixture-secret'),'Secret displayed');assert(view.querySelector('table caption').textContent==='Saved business connections'&&view.querySelectorAll('tbody tr').length===1,'Saved connection table missing');
});
await check('role-limited members see metadata without credential inputs',async()=>{canManage=false;await view.refresh();assert(!view.querySelector('form[aria-label="Shopify connection"]'),'Member credential form exposed');assert(view.textContent.includes('Fixture business'),'Member metadata missing');});
await check('scope changes clear secrets and ignore a late old response',async()=>{
 canManage=true;await view.refresh();view.querySelector('[name=client_secret]').value='fixture-secret';view.disconnect();assert(!view.querySelector('[name=client_secret]'),'Old form mounted');assert(!view.textContent.includes('Fixture business'),'Old account metadata retained');
});
await check('credentials never enter browser storage and mobile layout fits',async()=>{assert(JSON.stringify(localStorage)===storage.local&&JSON.stringify(sessionStorage)===storage.session,'Browser storage changed');view.connect(scope);await wait(()=>view.querySelector('form[aria-label="Shopify connection"]'));assert(document.documentElement.scrollWidth<=innerWidth+1,'Horizontal overflow');});
await check('publishing rules load explicitly, validate and preserve other settings on Apply',async()=>{
 assert(!calls.some(c=>c.path==='/marketplaces'),'Rules fetched before intent');const section=view.querySelector('details');section.open=true;
 [...section.querySelectorAll('button')].find(b=>b.textContent==='Load publishing rules').click();await wait(()=>section.querySelector('form'));
 const handmade=section.querySelector('[aria-label="Handmade destinations"]');assert(handmade.value==='shopify, etsy','Handmade defaults missing');
 const writes=()=>calls.filter(c=>c.path==='/preferences'&&c.options.method==='PUT');const count=writes().length;
 handmade.value='__proto__';handmade.dispatchEvent(new Event('input'));section.querySelector('form').requestSubmit();await wait(()=>section.textContent.includes('Invalid marketplace identifier'));assert(writes().length===count,'Invalid rules saved');
 handmade.value='etsy';handmade.dispatchEvent(new Event('input'));section.querySelector('form').requestSubmit();await wait(()=>section.textContent.includes('Publishing rules saved'));
 assert(settings.defaults.cost==='4.00'&&settings.marketplaces.rules.handmade.join(',')==='etsy','Rules lost other preferences');assert(writes().length===count+1,'Rules wrote more than once');
});
await check('changed rules reject a stale editor without losing its draft',async()=>{
 const section=view.querySelector('details'),handmade=section.querySelector('[aria-label="Handmade destinations"]');handmade.value='shopify, etsy';handmade.dispatchEvent(new Event('input'));
 settings.marketplaces=marketplaceSettings({rules:{handmade:['shopify']}});const before=calls.filter(c=>c.options.method==='PUT').length;
 section.querySelector('form').requestSubmit();await wait(()=>section.textContent.includes('Publishing rules changed'));
 assert(handmade.value==='shopify, etsy'&&calls.filter(c=>c.options.method==='PUT').length===before,'Stale rules overwrote data or lost draft');
});
await check('disconnect clears private rule drafts and rejects late loads',async()=>{
 let resolve;holdRules=new Promise(r=>resolve=r);const section=view.querySelector('details');[...section.querySelectorAll('button')].find(b=>b.textContent==='Load publishing rules').click();await wait(()=>section.textContent.includes('Loading publishing rules'));
 view.disconnect();resolve({settings:marketplaceSettings(),connectors:[]});await new Promise(r=>setTimeout(r,20));assert(!section.querySelector('form')&&!section.open,'Old rule scope returned');holdRules=null;
});
await check('Whatnot defaults preserve BIN prices, save only preferences and keep a copyable checklist',async()=>{
 view.connect(scope);const section=view.querySelector('[data-whatnot-defaults]');section.open=true;
 [...section.querySelectorAll('button')].find(b=>b.textContent==='Load Whatnot defaults').click();await wait(()=>section.querySelector('form'));
 const control=label=>section.querySelector(`[aria-label="${label}"]`);
 assert(control('Enable flash-sale configuration').checked&&control('Flash-sale discount (%)').value==='75'&&control('Flash-sale duration (seconds)').value==='30','Requested sale defaults missing');
 assert(control('Allow full-price purchases outside flash sales').checked&&control('Purchase limit per buyer').value==='1'&&!control('Reserve for Live').checked,'Purchase settings missing');
 const before=calls.length;section.querySelector('form').requestSubmit();await wait(()=>section.textContent.includes('Whatnot defaults saved'));
 assert(calls.slice(before).every(c=>c.path==='/preferences'),'Defaults called a provider');
 assert(settings.defaults.cost==='4.00'&&settings.whatnot.preserveBinPrice&&!settings.whatnot.startFlashSales,'Save lost cost or price/start invariants');
 assert(control('Whatnot setup checklist').value.includes('Do not start any flash sales'),'Checklist can start sales');
 control('Flash-sale discount (%)').value='60';control('Flash-sale discount (%)').dispatchEvent(new Event('input'));
 settings.whatnot.durationSeconds=45;const writes=calls.filter(c=>c.options.method==='PUT').length;
 section.querySelector('form').requestSubmit();await wait(()=>section.textContent.includes('Whatnot defaults changed'));
 assert(control('Flash-sale discount (%)').value==='60'&&calls.filter(c=>c.options.method==='PUT').length===writes,'Stale defaults lost draft or wrote');
 view.disconnect();assert(!section.querySelector('form')&&!section.open,'Private Whatnot draft survived disconnect');
});
view.dispose();document.title=`${failed?'FAIL':'PASS'} Merchant connectors: ${passed} passed, ${failed} failed`;
