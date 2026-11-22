import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { marketplaceSettings, marketplaceSelection, productClassification } from '../dist/merchant/marketplace-policy.js';
import { intakeValues, reviewValues } from '../dist/merchant/legacy/domain.mjs';
import { preferences } from '../dist/merchant/legacy/preferences.mjs';
import { workingItemFromSaved } from '../dist/merchant/legacy/src/working-item.mjs';
import { createMarketplaceManager } from '../server/merchant/marketplace-manager.mjs';
import { createApp } from '../server/merchant/router.mjs';

const workspace='b6000000-0000-0000-0000-000000000001',user='a6000000-0000-0000-0000-000000000001',id='c6000000-0000-0000-0000-000000000001';
const product=()=>({id,workspace_id:workspace,version:2,status:'ready_for_review',title:'Fixture handmade necklace',listing_title:'Fixture handmade necklace',description:'Seller-reviewed description',condition:'New',quantity:1,intake_cost_minor:100,approved_price_minor:2000,inspection_results:{product_classification:'handmade'}});
const principal={workspaceId:workspace,userId:user};
const connection=provider=>({id:`fixture-${provider}`,provider,status:'connected',version:1});
const definition=id=>({id,name:id,capabilities:['createListing']});

test('classification is explicit and preserved through intake, review and return; no age/title inference',()=>{
  const values=intakeValues({classification:'handmade',photoCount:1,cost:'1',quantity:1});
  assert.equal(values.inspection_results.product_classification,'handmade');
  const item={...product(),...values};
  assert.equal(productClassification(item),'handmade');
  const reviewed=reviewValues({classification:'vintage',marketplacePlan:{destinations:['shopify','etsy']}},item);
  assert.equal(reviewed.inspection_results.product_classification,'vintage');
  assert.deepEqual(reviewed.inspection_results.marketplace_plan.destinations,['shopify','etsy']);
  assert.equal(workingItemFromSaved({item:{...item,...reviewed},photos:[]}).classification,'vintage');
  assert.equal(productClassification({title:'Handmade vintage ring',inspection_results:{pricing_details:{origin:'antique_store'}}}),'other');
  assert.equal(productClassification({inspection_results:{pricing_details:{origin:'seller_made'}}}),'handmade');
  assert.throws(()=>intakeValues({classification:'automatic',photoCount:1,cost:'1'}),/Choose Handmade/);
});
test('rules route handmade to available Shopify/Etsy while vintage and explicit exclusions remain distinct',()=>{
  const adapters=['shopify','etsy'].map(definition),connections=['shopify','etsy'].map(connection);
  let result=marketplaceSelection(product(),{},connections,adapters);
  assert.deepEqual(result.destinations.filter(d=>d.selected).map(d=>d.id),['shopify','etsy']);
  const vintage={...product(),inspection_results:{product_classification:'vintage'}};
  assert.deepEqual(marketplaceSelection(vintage,{},connections,adapters).destinations.map(d=>d.id),['shopify']);
  assert.deepEqual(marketplaceSelection(vintage,{rules:{vintage:['etsy']}},connections,adapters).destinations.map(d=>d.id),['etsy']);
  const overridden={...product(),inspection_results:{product_classification:'handmade',marketplace_plan:{destinations:['shopify']}}};
  assert.deepEqual(marketplaceSelection(overridden,{},connections,adapters).destinations.map(d=>d.id),['shopify']);
  result=marketplaceSelection(product(),{enabled:{etsy:false}},connections,adapters);
  assert.equal(result.destinations[1].reason,'disabled');
  assert.equal(marketplaceSelection(product(),{},[connection('shopify')],adapters).destinations[1].reason,'not_connected');
  assert.equal(marketplaceSelection(product(),{},connections,[definition('shopify')]).destinations[1].reason,'unsupported');
  assert.deepEqual(marketplaceSettings({rules:{handmade:[]}}).rules.handmade,[]);
  assert.throws(()=>marketplaceSettings({rules:{handmade:['__proto__']}}),/identifier/);
  const saved=preferences({marketplaces:{rules:{handmade:['etsy']},enabled:{shopify:false}},defaults:{cost:'3'}});
  assert.deepEqual(saved.marketplaces.rules.handmade,['etsy']);assert.equal(saved.defaults.cost,'3');
});

function managerFixture({providers=['shopify'],connections=providers.map(connection)}={}){
  const calls=[];let item=product(),settings={},authorized=true;
  const manager=createMarketplaceManager({authorize:async()=>{if(!authorized)throw Object.assign(Error('Revoked'),{status:403});},load:async()=>({item,settings,connections}),adapters:providers.map(provider=>({...definition(provider),
    preview:async(_principal,{input})=>{calls.push({kind:'preview',provider,input});return {plan:{provider,version:item.version},channels:[{name:provider}]};},
    invoke:async(_principal,operation,input)=>{calls.push({kind:'write',provider,operation,input});return {status:'published'};},
  }))});
  return {manager,calls,set settings(value){settings=value;},set item(value){item=value;},set authorized(value){authorized=value;}};
}
test('the manager extends with a provider registration and explicitly rejects unsupported operations',async()=>{
  const f=managerFixture({providers:['etsy']});
  const preview=await f.manager.preview(principal,{item_id:id,expected_version:2});
  assert.deepEqual(preview.plan.destinations.map(d=>d.id),['etsy']);
  const result=await f.manager.publish(principal,{item_id:id,expected_version:2,expected_plan:JSON.stringify(preview.plan)});
  assert.equal(result.destinations[0].id,'etsy');assert.equal(f.calls.filter(c=>c.kind==='write').length,1);
  assert.deepEqual(await f.manager.invoke(principal,'etsy','reserveForAuction',{}),{ok:false,code:'UNSUPPORTED',connectorId:'etsy',operation:'reserveForAuction'});
  assert.equal(f.calls.filter(c=>c.kind==='write').length,1);
});
test('changed product, connection or rules prevent dispatch; multi-provider work cannot partially fan out',async()=>{
  const f=managerFixture(),input={item_id:id,expected_version:2};
  const before=await f.manager.preview(principal,input);
  f.settings={rules:{handmade:['shopify']}};
  await assert.rejects(f.manager.publish(principal,{...input,expected_plan:JSON.stringify(before.plan)}),/changed/);
  f.item={...product(),version:3};await assert.rejects(f.manager.preview(principal,input),/changed/);
  assert.equal(f.calls.filter(c=>c.kind==='write').length,0);
  const multi=managerFixture({providers:['shopify','etsy']});const plan=await multi.manager.preview(principal,input);
  await assert.rejects(multi.manager.publish(principal,{...input,expected_plan:JSON.stringify(plan.plan)}),/durable/);
  assert.equal(multi.calls.filter(c=>c.kind==='write').length,0);
  multi.authorized=false;await assert.rejects(multi.manager.preview(principal,input),/Revoked/);
});
test('HTTP marketplace approval derives workspace, preserves the Shopify plan and rechecks current membership/connections',async()=>{
  let member=true,connectionVersion=1;const writes=[];
  const server=createApp({config:{url:'https://fixture.invalid',key:'fixture-public'},fetchImpl:async(url,options)=>{
    const path=new URL(url).pathname;
    if(path==='/auth/v1/user')return Response.json({id:user});
    if(path==='/rest/v1/workspace_members')return Response.json(member?[{workspace_id:workspace,role:'owner'}]:[]);
    if(path==='/rest/v1/mayfaire_preferences')return Response.json([{preferences:{marketplaces:{rules:{vintage:['etsy']}}}}]);
    if(path==='/rest/v1/workspace_preferences')return Response.json([{preferences:{marketplaces:{enabled:{whatnot:false}}}}]);
    if(path==='/rest/v1/store_connections')return Response.json([{...connection('shopify'),version:connectionVersion}]);
    if(path==='/rest/v1/inventory_items')return Response.json([product()]);
    if(path==='/functions/v1/shopify-inventory')return Response.json({plan:{destinations:['online_store']},channels:[{name:'Shopify Online Store'}]});
    if(path==='/functions/v1/create-shopify-draft'){writes.push(JSON.parse(options.body));return Response.json({status:'published'});}
    throw Error('Unexpected upstream');
  }});server.listen(0,'127.0.0.1');await once(server,'listening');
  try{
    const origin=`http://127.0.0.1:${server.address().port}/api/merchant`,headers={Authorization:'Bearer fixture','X-Workspace-ID':workspace,'X-Mayfaire':'1','Content-Type':'application/json'};
    const post=(path,body)=>fetch(origin+path,{method:'POST',headers,body:JSON.stringify(body)});
    assert.equal((await fetch(origin+'/marketplaces')).status,403);
    const metadata=await (await fetch(origin+'/marketplaces',{headers})).json();
    assert.deepEqual(metadata.settings.rules.vintage,['etsy']);assert.equal(metadata.settings.enabled.whatnot,false);
    const input={item_id:id,expected_version:2,workspace_id:'b6000000-0000-0000-0000-000000000099'};
    const preview=await post('/marketplaces/publication-preview',input);assert.equal(preview.status,200);const checked=await preview.json();
    assert.equal(checked.destinations.find(d=>d.id==='etsy').reason,'not_connected');
    const body={...input,expected_plan:JSON.stringify(checked.plan)};
    connectionVersion=2;assert.equal((await post('/marketplaces/publish',body)).status,409);assert.equal(writes.length,0);
    connectionVersion=1;const published=await post('/marketplaces/publish',body);assert.equal(published.status,200);
    assert.equal((await published.json()).destinations[0].name,'Shopify');
    assert.deepEqual(writes,[{item_id:id,expected_version:2,expected_plan:'{"destinations":["online_store"]}',workspace_id:workspace}]);
    member=false;assert.equal((await post('/marketplaces/publish',body)).status,403);assert.equal(writes.length,1);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
