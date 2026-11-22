import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readWhatnotShows,showListInput,showListResult} from '../supabase/functions/_shared/whatnot-shows.mjs';
import {createWhatnotConnector} from '../server/merchant/whatnot-connector.mjs';
import {createWhatnotShowsSource} from '../dist/merchant/whatnot-shows-source.js';
import {createApp} from '../server/merchant/router.mjs';
const id='e7000000-0000-0000-0000-000000000001',workspace='b7000000-0000-0000-0000-000000000001',user='a7000000-0000-0000-0000-000000000001';
const scope={workspaceId:workspace,userId:user,accessToken:'fixture-user'};
const row={id,title:'<Show>',status:'scheduled',scheduled_start_at:'2026-11-20T12:00:00Z',url:'https://www.whatnot.com/dashboard/lives/edit/'+id,privateToken:'NEVER RELEASE'};
const page={data:[row],next_cursor:'opaque+/='};
const projected=showListResult(page,{cursor:null});
test('Whatnot reads fixed provider host, bounded page, opaque encoded cursor and minimal projection',async()=>{
 let checked=0;const result=await readWhatnotShows({accessToken:'fixture-secret',input:{status:'scheduled',cursor:'abc&status=ended'},authorize:async()=>checked++,fetch:async(url,options)=>{
 assert.equal(url.origin,'https://api.whatnot.com');assert.equal(url.pathname,'/seller-api/rest/v2/shows');assert.equal(url.searchParams.get('limit'),'20');assert.equal(url.searchParams.get('cursor'),'abc&status=ended');assert.equal(url.searchParams.get('status'),'scheduled');assert.equal(options.headers.Authorization,'Bearer fixture-secret');assert.equal(options.redirect,'error');return Response.json(page);}});
 assert.equal(checked,2);assert.equal(result.shows[0].title,'<Show>');assert.equal(JSON.stringify(result).includes('NEVER RELEASE'),false);
});
test('invalid input, malformed pages, executable links and repeated cursors fail safely',()=>{
 for(const input of [{status:'all'},{cursor:'x'.repeat(2049)},{workspace_id:workspace},{cursor:''}])assert.throws(()=>showListInput(input));
 assert.throws(()=>showListResult({...page,next_cursor:'repeat'},{cursor:'repeat'}));assert.throws(()=>showListResult({data:[row,row]},{cursor:null}));
 for(const url of ['javascript:alert(1)','https://www.whatnot.com.attacker.test','https://user:secret@www.whatnot.com'])assert.equal(showListResult({data:[{...row,url}]},{}).shows[0].url,null);
});
test('revocation after a provider response blocks output and provider errors never expose bodies',async()=>{
 let checked=0;await assert.rejects(readWhatnotShows({accessToken:'fixture',input:{},authorize:async()=>{if(++checked===2)throw Error('Revoked');},fetch:async()=>Response.json(page)}),/Revoked/);
 for(const status of [401,403,429,500])await assert.rejects(readWhatnotShows({accessToken:'fixture',input:{},authorize:async()=>{},fetch:async()=>new Response('PRIVATE TOKEN BODY',{status})}),error=>!error.message.includes('PRIVATE')&&[401,403,429,502].includes(error.status));
});
test('read-only connector fixes tenant scope, rejects write/override inputs and shares its tools executor',async()=>{
 let allowed=true;const calls=[];const connector=createWhatnotConnector({authorize:async()=>{if(!allowed)throw Error('Revoked');}}),principal={...scope,request:async(path,options)=>{calls.push({path,options});return projected;}};
 const tools=await connector.tools(principal);assert.equal(tools.length,1);assert.equal(tools[0].annotations.readOnlyHint,true);
 const result=await connector.invoke(principal,'shows',{status:'scheduled'});assert.equal(result.ok,true);assert.equal(calls[0].options.body.workspace_id,workspace);
 await assert.rejects(connector.invoke(principal,'shows',{workspace_id:'another'}));await assert.rejects(connector.invoke(principal,'publish',{}));allowed=false;await assert.rejects(connector.invoke(principal,'shows',{}));assert.equal(calls.length,1);
});
test('remote shows stay read-only, page/dedupe explicitly, reset filters and reject late scopes',async()=>{
 const calls=[];let reply=projected;const source=createWhatnotShowsSource({client:{call:async(path,options)=>{calls.push({path,options});return reply;}}});
 source.connect(scope);assert.equal(calls.length,0);await source.load();assert.equal(source.state.shows.length,1);assert.equal(calls[0].options.body.operation,'shows');assert.equal(calls[0].options.method,'POST');
 reply={shows:[{...projected.shows[0],title:'Updated'}],nextCursor:null};await source.load({append:true});assert.equal(source.state.shows.length,1);assert.equal(source.state.shows[0].title,'Updated');
 let finish;reply=new Promise(r=>finish=r);const pending=source.load({status:'ended'});assert.equal(source.state.shows.length,0);source.disconnect();finish(projected);await pending;assert.equal(source.state.phase,'disconnected');assert.equal(source.state.shows.length,0);source.dispose();
});
test('connection errors clear remote data and never save personal plans',async()=>{
 let fail=false;const source=createWhatnotShowsSource({client:{call:async path=>{assert.equal(path,'/connectors/whatnot');if(fail)throw Object.assign(Error('Reconnect'),{status:403});return projected;}}});source.connect(scope);await source.load();fail=true;await source.load({append:true});assert.equal(source.state.shows.length,0);assert.equal(source.state.nextCursor,null);assert.equal(source.state.phase,'error');source.dispose();
});
test('Whatnot HTTP route verifies membership and overwrites model/browser workspace arguments',async()=>{
 let allowed=true;const calls=[];const server=createApp({config:{url:'https://fixture.invalid',key:'fixture'},fetchImpl:async(url,options)=>{
 const path=new URL(url).pathname;if(path==='/auth/v1/user')return Response.json({id:user});if(path==='/rest/v1/workspace_members')return Response.json(allowed?[{workspace_id:workspace,role:'member'}]:[]);calls.push({path,options});return Response.json(projected);
 }});server.listen(0,'127.0.0.1');await once(server,'listening');
 try{const url=`http://127.0.0.1:${server.address().port}/api/merchant/connectors/whatnot`,headers={Authorization:'Bearer fixture','X-Workspace-ID':workspace,'X-Mayfaire':'1','Content-Type':'application/json'};
 const send=()=>fetch(url,{method:'POST',headers,body:JSON.stringify({operation:'shows',input:{status:'scheduled'},workspace_id:'another'})});assert.equal((await send()).status,200);assert.equal(JSON.parse(calls[0].options.body).workspace_id,workspace);allowed=false;assert.equal((await send()).status,403);assert.equal(calls.length,1);
 }finally{await new Promise(r=>server.close(r));}
});
