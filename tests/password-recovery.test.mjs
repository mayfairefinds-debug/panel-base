import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {passwordRecovery} from '../server/merchant/password-recovery.mjs';
async function fixture({failReset=false}={}){let now=1763300000000,weak=false;const calls=[],revoked=[];
 const recovery=passwordRecovery({config:{url:'https://auth.invalid',key:'fixture-public'},now:()=>now,onReset:async id=>{revoked.push(id);if(failReset)throw Error('Fixture secure storage unavailable');},fetch:async(url,options)=>{
  const body=JSON.parse(options.body);calls.push({url,body,options});
  if(url.includes('/recover?'))return Response.json({});
  if(url.includes('grant_type=pkce'))return Response.json({access_token:'private-recovery-token',refresh_token:'private-refresh',user:{id:'a9600000-0000-0000-0000-000000000001',email:'fixture@example.test',email_confirmed_at:'2026-01-01'}});
  if(url.endsWith('/user'))return weak?Response.json({error:'weak'},{status:400}):Response.json({id:'a9600000-0000-0000-0000-000000000001'});
  if(url.includes('/logout?scope=global'))return new Response(null,{status:204});throw Error('Unexpected Auth request');
 }});
 const server=http.createServer((req,res)=>recovery.handle(req,res,{path:new URL(req.url,'http://local').pathname,origin:`http://127.0.0.1:${server.address().port}`}));server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin=`http://127.0.0.1:${server.address().port}`;
 return {calls,revoked,expire(){now+=1800001;},weak(value){weak=value;},send:(action,body,options={})=>fetch(origin+'/api/auth/recovery/'+action,{method:'POST',headers:{Origin:options.origin||origin,'X-Mayfaire':'1','Content-Type':'application/json',...(options.cookie?{Cookie:options.cookie}:{})},body:JSON.stringify(body)}),close:()=>new Promise(resolve=>server.close(resolve))};
}
test('recovery uses PKCE and browser-bound HttpOnly cookies; password update grants no application login',async()=>{
 const f=await fixture();try{
  assert.equal((await f.send('start',{email:'fixture@example.test'},{origin:'https://evil.invalid'})).status,403);assert.equal(f.calls.length,0);
  const begin=await f.send('start',{email:'fixture@example.test'});assert.equal(begin.status,200);const cookie=begin.headers.get('set-cookie').split(';')[0];assert.match(begin.headers.get('set-cookie'),/HttpOnly; SameSite=Lax/);
  assert.equal(f.calls[0].body.code_challenge_method,'s256');assert.equal(f.calls[0].body.code_verifier,undefined);
  assert.equal((await f.send('finish',{code:'fixture-code',password:'fixture-password'})).status,400);assert.equal(f.calls.length,1);
  const response=await f.send('finish',{code:'fixture-code',password:'fixture-password'},{cookie});assert.equal(response.status,200);const data=await response.json();assert.deepEqual(data,{passwordChanged:true,sessionsRevoked:true});assert.equal(JSON.stringify(data).includes('private'),false);assert.equal(f.revoked.length,1);
  assert.equal(f.calls[1].body.code_verifier.length,43);assert.equal(f.calls[2].options.headers.Authorization,'Bearer private-recovery-token');
  assert.match(response.headers.get('set-cookie'),/Max-Age=0/);assert.equal((await f.send('finish',{code:'fixture-code',password:'another-password'},{cookie})).status,400);
 }finally{await f.close();}
});
test('a password rejected by Auth can retry without reusing the one-time PKCE code',async()=>{
 const f=await fixture();try{const start=await f.send('start',{email:'fixture@example.test'}),cookie=start.headers.get('set-cookie').split(';')[0];f.weak(true);
 assert.equal((await f.send('finish',{code:'fixture-code',password:'weak'},{cookie})).status,400);f.weak(false);
 assert.equal((await f.send('finish',{code:'fixture-code',password:'strong-fixture-password'},{cookie})).status,200);
 assert.equal(f.calls.filter(c=>c.url.includes('grant_type=pkce')).length,1);
 }finally{await f.close();}
});
test('recovery limits repeated mail requests and expires unfinished grants',async()=>{
 const f=await fixture();try{const start=await f.send('start',{email:'fixture@example.test'}),cookie=start.headers.get('set-cookie').split(';')[0];assert.equal((await f.send('start',{email:'fixture@example.test'})).status,429);f.expire();
 assert.equal((await f.send('finish',{code:'fixture-code',password:'fixture-password'},{cookie})).status,400);assert.equal(f.calls.length,1);
 }finally{await f.close();}
});

test('provider sign-out is still attempted when local session cleanup fails',async()=>{
 const f=await fixture({failReset:true});try{const start=await f.send('start',{email:'fixture@example.test'}),cookie=start.headers.get('set-cookie').split(';')[0];
 const response=await f.send('finish',{code:'fixture-code',password:'fixture-password'},{cookie});assert.equal(response.status,200);assert.deepEqual(await response.json(),{passwordChanged:true,sessionsRevoked:false});
 assert.equal(f.calls.some(call=>call.url.includes('/logout?scope=global')),true);
 }finally{await f.close();}
});
