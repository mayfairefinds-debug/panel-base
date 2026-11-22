import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createCatalogSource} from '../dist/merchant/catalog-source.js';
import {createShopifyConnector} from '../server/merchant/shopify-connector.mjs';
import {createApp} from '../server/merchant/router.mjs';
const W='b5000000-0000-0000-0000-000000000001',U='a5000000-0000-0000-0000-000000000001';
const scope={workspaceId:W,accessToken:'fixture-token'};
const variant={id:'gid://shopify/ProductVariant/1',sku:'SAME',price:'15.00',inventoryQuantity:2,product:{id:'gid://shopify/Product/1',title:'Shop title',status:'ACTIVE'}};
const local={id:'c5000000-0000-0000-0000-000000000001',workspace_id:W,title:'Private title',status:'published',sku:'SAME',quantity:7,intake_cost_minor:100};
test('catalog pages sources independently, defers SKU matching until complete, and never duplicates mapped rows',async()=>{
 const calls=[];let storePage=0;
 const client={async call(path,options){calls.push([path,options]);if(path.startsWith('/organizer'))return {items:[local],hasMore:false};storePage++;return {items:[{...variant,id:storePage===1?variant.id:'gid://shopify/ProductVariant/2',sku:storePage===1?'SAME':'OTHER'}],shop:{currencyCode:'USD'},pageInfo:{hasNextPage:storePage===1,endCursor:`page${storePage}`}};}};
 const source=createCatalogSource({client});await source.connect(scope);assert.equal(source.state.items.length,2);assert.equal(source.state.storeMore,true);
 await source.moreStore();assert.equal(source.state.extraPages,true);assert.equal(calls.filter(([p])=>p.startsWith('/organizer')).length,1);assert.equal(source.state.items.length,2);
 const linked=source.state.items.find(i=>i.localId);assert.equal(linked.storeMatch,'sku');assert.equal(linked.intake_cost_minor,100);assert.equal(linked.shopify_available_quantity,2);
 source.disconnect();assert.deepEqual(source.state.items,[]);source.dispose();
});
test('catalog retains Shopify failure guidance while paging private items and discards late workspace replies',async()=>{
 let resolve;const held=new Promise(r=>resolve=r);let count=0;
 const source=createCatalogSource({client:{async call(path){if(path==='/connectors/shopify')throw Error('fixture disconnected');count++;if(count>2)return held;return {items:[{...local,id:count===1?local.id:'c5000000-0000-0000-0000-000000000002'}],hasMore:true};}}});
 await source.connect(scope);assert.match(source.state.warnings.join(),/Shopify is unavailable/);await source.more();assert.match(source.state.warnings.join(),/Shopify is unavailable/);
 const pending=source.refresh();source.disconnect();resolve({items:[local],hasMore:false});await pending;assert.equal(source.state.phase,'disconnected');assert.deepEqual(source.state.items,[]);source.dispose();
});
test('Shopify manual and discovered operations share trusted workspace authorization, preserve 409, and do not retry',async()=>{
 let member=true,calls=0;const seen=[];const principal={...scope,request:async(path,options)=>{calls++;seen.push([path,options]);return {items:[]};}};
 const connector=createShopifyConnector({authorize:async()=>{if(!member)throw Error('revoked');return 'owner';}});
 assert.ok((await connector.tools(principal)).some(op=>op.name==='stock'));
 await assert.rejects(connector.invoke(principal,'list',{workspace_id:'foreign'}),{code:'INVALID_INPUT'});assert.equal(calls,0);
 await connector.invoke(principal,'list',{});assert.equal(seen[0][1].body.workspace_id,W);assert.equal(calls,1);
 principal.request=async()=>{calls++;const error=Error('Stock changed. Refresh.');error.status=409;throw error;};
 const r=await connector.invoke(principal,'stock',{variantId:variant.id,locationId:'gid://shopify/Location/1',quantity:'0',expectedQuantity:1,requestId:crypto.randomUUID()});assert.equal(r.status,409);assert.equal(calls,2);
 member=false;await assert.rejects(connector.invoke(principal,'list',{}));assert.equal(calls,2);
});
test('inventory HTTP routes isolate local edits, reject stale versions and pass publication only through the connector',async()=>{
 let item={...local,version:3,inspection_results:{}},writes=0,remote=0,member=true;
 const app=createApp({config:{url:'https://fixture.supabase.co',key:'sb_publishable_fixture'},fetchImpl:async(url,options)=>{
  const u=new URL(url);let value=[];
  if(u.pathname==='/auth/v1/user')value={id:U};
  else if(u.pathname==='/rest/v1/workspace_members')value=member?[{workspace_id:W,role:'owner'}]:[];
  else if(u.pathname==='/rest/v1/inventory_items'){if(options.method==='PATCH'){writes++;item={...item,...JSON.parse(options.body),version:item.version+1};}value=[item];}
  else if(u.pathname==='/functions/v1/shopify-inventory'){remote++;const body=JSON.parse(options.body);assert.equal(body.workspace_id,W);value={items:[variant],shop:{currencyCode:'USD'}};}
  return new Response(JSON.stringify(value));
 }});app.listen(0,'127.0.0.1');await once(app,'listening');const origin=`http://127.0.0.1:${app.address().port}`;
 const headers={Authorization:'Bearer fixture-token','X-Workspace-ID':W,'X-Mayfaire':'1','Content-Type':'application/json'};
 const request=(path,body)=>fetch(origin+'/api/merchant'+path,{headers,method:'POST',body:JSON.stringify(body)});
 try{
  const stale=await fetch(origin+`/api/merchant/items/${local.id}/location`,{method:'PATCH',headers,body:JSON.stringify({version:2,location:'Tray'})});assert.equal(stale.status,409);assert.equal(writes,0);
  const moved=await fetch(origin+`/api/merchant/items/${local.id}/location`,{method:'PATCH',headers,body:JSON.stringify({version:3,location:'Tray'})});assert.equal(moved.status,200);assert.equal(item.location_bin,'Tray');assert.equal(remote,0);
  const list=await request('/connectors/shopify',{operation:'list',input:{}});assert.equal(list.status,200);assert.equal(remote,1);
  member=false;assert.equal((await request('/connectors/shopify',{operation:'list',input:{}})).status,403);assert.equal(remote,1);
  assert.equal((await request('/shopify-inventory',{action:'stock'})).status,404);
 }finally{await new Promise(resolve=>app.close(resolve));}
});

test('saved inventory appears before a held Shopify page and confirmed rows remain during refresh',async()=>{
 let release;const held=new Promise(r=>release=r);let reads=0;
 const source=createCatalogSource({client:{async call(path){if(path.startsWith('/organizer'))return {items:[{...local,version:1}],hasMore:false};reads++;if(reads===1)return held;return {items:[variant],shop:{currencyCode:'USD'},pageInfo:{hasNextPage:false}};}}});
 const pending=source.connect(scope);for(let n=0;n<10&&!source.state.items.length;n++)await new Promise(r=>setImmediate(r));assert.equal(source.state.items[0].id,local.id);assert.equal(source.state.phase,'loading');assert.equal(source.state.storeLoading,true);release({items:[variant],shop:{currencyCode:'USD'},pageInfo:{hasNextPage:false}});await pending;
 const refresh=source.refresh();assert.ok(source.state.items.some(i=>i.localId===local.id),'Refresh blanked existing rows');await refresh;assert.equal(source.state.storeLoading,false);source.dispose();
});
test('refresh requested during an in-flight read is coalesced and fetches changes before settling',async()=>{
 let release,reads=0;const held=new Promise(r=>release=r);const source=createCatalogSource({client:{async call(path){if(path==='/connectors/shopify')return {items:[],shop:{currencyCode:'USD'},pageInfo:{hasNextPage:false}};reads++;if(reads===1)return held;return {items:[{...local,version:2,title:'Changed after send'}],hasMore:false};}}});
 const pending=source.connect(scope);source.refresh();source.refresh();release({items:[{...local,version:1}],hasMore:false});await pending;assert.equal(reads,2);assert.equal(source.state.items[0].title,'Changed after send');source.dispose();
});
test('a confirmed edit during refresh survives an older response and schedules a fresh read',async()=>{
 let release,reads=0;const source=createCatalogSource({client:{async call(path){if(path==='/connectors/shopify')return {items:[],shop:{currencyCode:'USD'},pageInfo:{hasNextPage:false}};reads++;if(reads===2)return new Promise(r=>release=r);return {items:[{...local,version:reads===1?1:3,title:reads===1?'Old':'Saved edit'}],hasMore:false};}}});
 await source.connect(scope);const pending=source.refresh();source.replace({...local,version:3,title:'Saved edit'});release({items:[{...local,version:1,title:'Old'}],hasMore:false});await pending;assert.equal(source.state.items[0].version,3);assert.equal(source.state.items[0].title,'Saved edit');assert.equal(reads,3);source.dispose();
});
