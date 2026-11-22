import {test} from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';
import {createShowsSource} from '../dist/merchant/shows-source.js';
import {showPreferences} from '../dist/merchant/legacy/src/show-plan.mjs';
import {preparedSessions,movePreparedItem,combineSessions,reorderSession,placePreparedItem} from '../dist/merchant/legacy/src/show-preparations.mjs';
import {completeLineups} from '../dist/merchant/legacy/src/inventory-lineups.mjs';
import {changeShowChannel,runningOrderCsv,planForWhatnotShow} from '../dist/merchant/show-tools.js';
import {createApp} from '../server/merchant/router.mjs';
const W='b8000000-0000-0000-0000-000000000001',U='a8000000-0000-0000-0000-000000000001',I='c8000000-0000-0000-0000-000000000001',J='c8000000-0000-0000-0000-000000000002';
const scope={workspaceId:W,userId:U,accessToken:'fixture-token'};
const item={id:I,workspace_id:W,title:'Fixture ring',listing_title:'Fixture ring',status:'published',quantity:1,shopify_available_quantity:1,intake_cost_minor:200,approved_price_minor:4000,currency_code:'USD',inspection_results:{weight_g:'8.5'}};
const base=()=>showPreferences({preparations:{sessions:[{id:'main',name:'Main fixture',startMinor:1500,channel:'whatnot',itemIds:[I,J]}]}});
function fixture(){let saved=base(),version=0;const calls=[];const f={calls,hook:null,client:{async call(path,options={}){calls.push({path,...options});if(path.startsWith('/organizer'))return {items:[item],hasMore:false};if(path==='/connectors/shopify')throw Error('Fixture disconnected');if(path==='/shows'&&options.method==='PUT'){if(f.hook)return f.hook(options);saved=options.body.shows;version++;return {shows:saved,version};}if(path==='/shows')return {shows:saved,version};throw Error('Unexpected route');}}};return f;}
test('show plans load per account and save planning settings without inventory or publication writes',async()=>{
 const f=fixture(),source=createShowsSource({...f,saveDelay:10000});await source.connect(scope);assert.equal(source.state.config.preparations.sessions[0].name,'Main fixture');assert.equal(source.state.items.length,1);assert.ok(source.state.items[0].shopify_sync_warning);
 source.edit({...source.state.config,target:40});await source.save();assert.equal(source.state.version,1);assert.equal(source.state.dirty,false);assert.ok(f.calls.filter(c=>c.method==='PUT').every(c=>c.path==='/shows'&&c.workspaceId===W));source.dispose();
});
test('lost acknowledgement retries its exact frozen request, then saves newer pending edits',async()=>{
 const f=fixture(),source=createShowsSource({...f,saveDelay:10000});await source.connect(scope);let held;const gate=new Promise(r=>held=r);let count=0;
 f.hook=async options=>{count++;if(count===1){await gate;throw Error('Lost acknowledgement');}return {shows:options.body.shows,version:options.body.version+1};};
 source.edit({...source.state.config,target:40});const first=source.save();await new Promise(r=>setImmediate(r));source.edit({...source.state.config,target:45});held();await first;assert.equal(source.state.dirty,true);
 await source.save();const writes=f.calls.filter(c=>c.method==='PUT');assert.deepEqual(writes[0].body,writes[1].body);assert.equal(writes[2].body.version,1);assert.equal(writes[2].body.shows.target,45);assert.equal(source.state.version,2);source.dispose();
});
test('conflicts retain the show draft and do not automatically retry on further edits',async()=>{
 const f=fixture(),source=createShowsSource({...f,saveDelay:10});await source.connect(scope);f.hook=async()=>{throw Error('Shows changed in another session');};source.edit({...source.state.config,target:40});await source.save();source.edit({...source.state.config,target:45});await new Promise(r=>setTimeout(r,30));assert.equal(f.calls.filter(c=>c.method==='PUT').length,1);assert.equal(source.state.config.target,45);assert.match(source.state.error,/draft is kept/);source.dispose();
});
test('account switch clears pending shows and rejects late acknowledgements',async()=>{
 const f=fixture(),source=createShowsSource({...f,saveDelay:10000});await source.connect(scope);let release;const hold=new Promise(r=>release=r);f.hook=async o=>{await hold;return {shows:o.body.shows,version:1};};source.edit({...source.state.config,target:40});const pending=source.save();await new Promise(r=>setImmediate(r));source.disconnect();release();await pending;assert.equal(source.state.phase,'disconnected');assert.equal(source.state.config,null);source.dispose();
});
test('channel-scoped moves preserve the other channel and manual starts during combine/reorder',()=>{
 const config=showPreferences({preparations:{sessions:[{id:'main',name:'Main',channel:'whatnot',startMinor:1000,itemIds:[I]},{id:'second',name:'Second',channel:'whatnot',startMinor:1500,itemIds:[J]},{id:'ebay',name:'eBay',channel:'ebay',startMinor:500,itemIds:[I]}]}});
 const moved=changeShowChannel(config,p=>movePreparedItem(p,I,'second'));assert.deepEqual(moved.preparations.sessions.find(s=>s.id==='ebay').itemIds,[I]);assert.equal(moved.preparations.sessions.find(s=>s.id==='second').itemStarts[I],1000);
 const combined=changeShowChannel(config,p=>combineSessions(p,'main','second'));const main=combined.preparations.sessions.find(s=>s.id==='main');assert.equal(main.itemStarts[J],1500);
 const ordered=reorderSession(combined.preparations,'main',J,-1);assert.deepEqual(ordered.sessions.find(s=>s.id==='main').itemIds,[J,I]);assert.deepEqual(placePreparedItem(ordered,J,'main').sessions.find(s=>s.id==='main').itemIds,[I,J]);
});
test('automatic groups retain curated membership and do not change inventory status or stock',()=>{
 const rows=[item,{...item,id:J,status:'attention'}],before=structuredClone(rows),config=base();config.preparations.sessions[0].itemIds=[I];const result=completeLineups(rows,config);assert.deepEqual(result.sessions.find(s=>s.id==='main').itemIds,[I]);assert.ok(result.sessions.some(s=>s.itemIds.includes(J)));assert.deepEqual(rows,before);
});
test('running order export requires measured facts and fresh checks and escapes spreadsheet formulas',()=>{
 const config=base();config.preparations.sessions[0].itemIds=[I];let show=preparedSessions([{...item,title:'=formula',listing_title:'=formula'}],config)[0];assert.throws(()=>runningOrderCsv(show),/competing offers/);show.cleared={[I]:Date.now()};const csv=runningOrderCsv(show);assert.ok(csv.includes("'=formula"));assert.ok(!csv.includes('Purchase cost'));assert.throws(()=>runningOrderCsv({...show,cleared:{[I]:Date.now()-4*60*60*1000}}),/competing offers/);
 const missing=preparedSessions([{...item,inspection_results:{estimated_weight_g:'8.5'}}],config)[0];assert.throws(()=>runningOrderCsv({...missing,cleared:show.cleared}),/item checks/);
});
test('Shows HTTP requests verify membership and send only normalized own-user plans to the atomic RPC',async()=>{
 let member=true;const writes=[];
 const app=createApp({config:{url:'https://fixture.supabase.co',key:'sb_publishable_fixture'},fetchImpl:async(url,options)=>{const u=new URL(url);let value=[];
  if(u.pathname==='/auth/v1/user')value={id:U};else if(u.pathname==='/rest/v1/workspace_members')value=member?[{workspace_id:W,role:'member'}]:[];
  else if(u.pathname==='/rest/v1/mayfaire_preferences')value=[{preferences:{shows:base()},shows_version:1}];
  else if(u.pathname==='/rest/v1/rpc/merchant_save_shows'){const body=JSON.parse(options.body);writes.push(body);value={shows:body.p_shows,version:2};}
  return new Response(JSON.stringify(value));
 }});app.listen(0,'127.0.0.1');await once(app,'listening');const origin=`http://127.0.0.1:${app.address().port}`,headers={Authorization:'Bearer fixture-token','X-Workspace-ID':W,'X-Mayfaire':'1','Content-Type':'application/json'};
 try{const get=await fetch(origin+'/api/merchant/shows',{headers});assert.equal((await get.json()).version,1);const linked=planForWhatnotShow(base(),{id:'e8000000-0000-0000-0000-000000000001',title:'Connected',status:'scheduled'});const body={shows:linked.config,version:1,requestId:crypto.randomUUID()};assert.equal((await fetch(origin+'/api/merchant/shows',{method:'PUT',headers,body:JSON.stringify(body)})).status,200);assert.equal(writes[0].p_workspace_id,W);assert.equal(writes[0].p_request_id,body.requestId);assert.equal(writes[0].p_actor_id,undefined);assert.equal(writes[0].p_shows.preparations.sessions[1].whatnotShowId,'e8000000-0000-0000-0000-000000000001');member=false;assert.equal((await fetch(origin+'/api/merchant/shows',{headers})).status,403);}finally{await new Promise(r=>app.close(r));}
});

test('available Whatnot events create normalized personal plans once without changing existing lists',()=>{
 const config=base(),event={id:'e8000000-0000-0000-0000-000000000001',title:'Connected show',status:'scheduled',scheduledStartAt:'2099-01-02T18:00:00Z',url:'https://www.whatnot.com/live/fixture'};
 const result=planForWhatnotShow(config,event),normalized=showPreferences(result.config),plan=normalized.preparations.sessions.find(s=>s.id===result.id);
 assert.equal(plan.whatnotShowId,event.id);assert.equal(plan.showLink,event.url);assert.equal(plan.name,event.title);assert.equal(plan.date.length,10);assert.equal(plan.time.length,5);assert.deepEqual(plan.itemIds,[]);assert.equal(config.preparations.sessions.length,1);
 plan.itemIds=[I];plan.name='Personal title';const repeated=planForWhatnotShow(normalized,{...event,title:'Remote renamed'});assert.equal(repeated.id,plan.id);assert.equal(repeated.config.preparations.sessions.length,2);assert.equal(repeated.config.preparations.sessions[1].name,'Personal title');assert.deepEqual(repeated.config.preparations.sessions[1].itemIds,[I]);
 for(const status of ['ended','cancelled','unknown'])assert.throws(()=>planForWhatnotShow(config,{...event,status}),/available/);
 assert.throws(()=>planForWhatnotShow(config,{...event,id:'not-an-id'}),/available/);assert.throws(()=>planForWhatnotShow(config,{...event,scheduledStartAt:'bad'}),/schedule/);
 assert.equal(planForWhatnotShow(config,{...event,status:'live',scheduledStartAt:null}).config.preparations.sessions[1].date,'');
 assert.equal(showPreferences({preparations:{sessions:[{...plan,channel:'ebay'}]}}).preparations.sessions[0].whatnotShowId,undefined);
});

test('Shows marks retained store stock unverified during refresh and clears the marker after current data arrives',async()=>{
 const f=fixture(),source=createShowsSource({...f,sharedInventory:true});await source.connect(scope);const loaded={...item,storeLink:true};source.setInventory({items:[loaded],phase:'loading',storeLoading:true,warnings:[]});assert.match(source.state.items[0].shopify_sync_warning,/refreshing/);assert.ok(preparedSessions(source.state.items,source.state.config)[0].rows[0].checks.blockers.some(b=>b.includes('Shopify')));source.setInventory({items:[loaded],phase:'ready',storeLoading:false,warnings:[]});assert.equal(source.state.items[0].shopify_sync_warning,undefined);assert.equal(source.state.inventoryLoading,false);source.dispose();
});
