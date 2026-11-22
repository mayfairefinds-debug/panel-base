import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createApp} from '../server/merchant/router.mjs';
import {createWorkflowClient} from '../dist/merchant/platform/workflow.js';
const workspace='b6000000-0000-0000-0000-000000000001',other='b6000000-0000-0000-0000-000000000002',user='a6000000-0000-0000-0000-000000000001';
test('connection routes derive actor and workspace, deny members and revoked access, and preserve write-only credentials',async()=>{
 let role='owner';const calls=[];
 const server=createApp({config:{url:'https://fixture.invalid',key:'fixture-public'},fetchImpl:async(url,options)=>{
  const path=new URL(url).pathname;calls.push({path,options});
  if(path==='/auth/v1/user')return Response.json({id:user,email:'fixture@example.invalid'});
  if(path==='/rest/v1/workspace_members')return Response.json(role?[{workspace_id:workspace,role}]:[]);
  if(path==='/functions/v1/store-connections')return Response.json({connections:[],canManage:true});
  throw Error('Unexpected upstream');
 }});server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const origin=`http://127.0.0.1:${server.address().port}`,headers={Authorization:'Bearer fixture','X-Workspace-ID':workspace,'X-Mayfaire':'1','Content-Type':'application/json'};
  const send=()=>fetch(origin+'/api/merchant/connections',{method:'POST',headers,body:JSON.stringify({action:'save',workspace_id:other,client_secret:'fixture-secret',expected_version:0})});
  let response=await send();assert.equal(response.status,200);assert.equal(JSON.stringify(await response.json()).includes('fixture-secret'),false);
  const request=JSON.parse(calls.find(c=>c.path==='/functions/v1/store-connections').options.body);assert.equal(request.workspace_id,workspace);
  role='member';assert.equal((await send()).status,403);role=null;assert.equal((await send()).status,403);
  assert.equal(calls.filter(c=>c.path==='/functions/v1/store-connections').length,1);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
test('workspace onboarding allows no selected workspace without weakening other routes',async()=>{
 const client=createWorkflowClient({fetch:async(url,options)=>{assert.equal(url,'/api/merchant/workspaces');assert.equal('X-Workspace-ID' in options.headers,false);return Response.json({workspaceId:workspace});}});
 assert.equal((await client.call('/workspaces',{accessToken:'fixture',method:'POST',body:{name:'Fixture'}})).workspaceId,workspace);
 await assert.rejects(client.call('/connections',{accessToken:'fixture'}),/choose your workspace/);
});
test('personal wallet remains readable without a selected business; purchases still require one',async()=>{
 const paths=[];const server=createApp({config:{url:'https://fixture.invalid',key:'fixture-public'},fetchImpl:async(url)=>{
  const path=new URL(url).pathname;paths.push(path);
  if(path==='/auth/v1/user')return Response.json({id:user,email:'fixture@example.test'});
  if(path==='/rest/v1/rpc/merchant_token_status')return Response.json({configured:true,enabled:true,balance:3});throw Error('Unexpected wallet request');
 }});server.listen(0,'127.0.0.1');await once(server,'listening');
 try{const origin=`http://127.0.0.1:${server.address().port}`,headers={Authorization:'Bearer fixture','X-Mayfaire':'1','Content-Type':'application/json'};
 const read=await fetch(origin+'/api/merchant/tokens',{headers});assert.equal(read.status,200);assert.equal((await read.json()).balance,3);
 assert.equal(paths.includes('/rest/v1/workspace_members'),false);
 const buy=await fetch(origin+'/api/merchant/tokens',{method:'POST',headers,body:JSON.stringify({action:'buy',packId:'fixture'})});assert.equal(buy.status,400);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
