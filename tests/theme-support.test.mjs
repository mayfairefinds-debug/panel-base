import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {handleThemeSupport} from '../deployment/theme-support-handler.mjs';
const pages={'/theme-support.html':await readFile(new URL('../deployment/theme-support/theme-support.html',import.meta.url),'utf8'),'/theme-guide.html':'Theme guide'};
const body=(overrides={})=>new URLSearchParams({name:'A merchant',email:'merchant@example.com',message:'Please help with my product page.',...overrides});
const request=(fields=body(),headers={})=>new Request('https://panel-base.site/api/theme-support',{method:'POST',headers:{Origin:'https://panel-base.site','Content-Type':'application/x-www-form-urlencoded',...headers},body:fields});
test('support form forwards only to the fixed owner inbox after validation and rate limiting',async()=>{
 const sent=[];const env={SUPPORT_RECEIPTS:{send:async()=>({messageId:'fixture-receipt'})},SUPPORT_LIMITER:{limit:async()=>({success:true})},SUPPORT_EMAIL:{send:async data=>{sent.push(data);return{messageId:'fixture-id'};}}};
 const response=await handleThemeSupport(request(),env,pages);assert.equal(response.status,200);assert.match(await response.text(),/accepted for delivery/);assert.equal(sent.length,1);assert.equal(sent[0].to,'mayfairefinds@gmail.com');assert.equal(sent[0].replyTo,'merchant@example.com');assert.equal(sent[0].from.email,'support@panel-base.site');
 for(const fields of [body({email:'bad\r\nBcc: other@example.com'}),body({message:'short'}),body({website:'spam'})])assert.equal((await handleThemeSupport(request(fields),env,pages)).status,400);
 assert.equal((await handleThemeSupport(request(body(),{Origin:'https://other.example'}),env,pages)).status,403);
 assert.equal((await handleThemeSupport(request(new URLSearchParams({message:'x'.repeat(5*1024*1024+1)})),env,pages)).status,413);assert.equal(sent.length,1);
});
test('support errors retain escaped drafts and never claim delivery; GET/HEAD are side-effect free',async()=>{
 const failedEnv={SUPPORT_RECEIPTS:{send:async()=>({messageId:'fixture-receipt'})},SUPPORT_LIMITER:{limit:async()=>({success:true})},SUPPORT_EMAIL:{send:async()=>{throw Error('fixture failure')}}};
 const failed=await handleThemeSupport(request(body({message:'<script>example problem</script>'})),failedEnv,pages);assert.equal(failed.status,502);const html=await failed.text();assert(html.includes('&lt;script&gt;example problem&lt;/script&gt;'));assert(!html.includes('<script>example problem'));assert(!html.includes('<h1>Thanks for getting in touch.</h1>'));
 assert.equal((await handleThemeSupport(request(),{...failedEnv,SUPPORT_LIMITER:{limit:async()=>({success:false})}},pages)).status,429);
 assert.equal((await handleThemeSupport(request(),{},pages)).status,503);
 const get=await handleThemeSupport(new Request('https://panel-base.site/theme-support.html'),{},pages);assert.equal(get.status,200);assert(!(await get.text()).includes('{{name}}'));
 const head=await handleThemeSupport(new Request('https://panel-base.site/theme-guide.html',{method:'HEAD'}),{},pages);assert.equal(head.status,200);assert.equal(await head.text(),'');
 assert.equal((await handleThemeSupport(new Request('https://panel-base.site/missing'),{},pages)).status,404);
});

test('support screenshots are bounded verified image attachments; receipt contains no submitted private message',async()=>{
 const sent=[],receipts=[];const env={SUPPORT_LIMITER:{limit:async()=>({success:true})},SUPPORT_EMAIL:{send:async data=>{sent.push(data);return{messageId:'owner-id'}}},SUPPORT_RECEIPTS:{send:async data=>{receipts.push(data);return{messageId:'receipt-id'}}}};
 const multipart=(file,extras=[])=>{const form=new FormData();for(const [key,value]of body())form.append(key,value);form.append('screenshots',file,'capture.png');for(const f of extras)form.append('screenshots',f,'capture.png');return new Request('https://panel-base.site/api/theme-support',{method:'POST',headers:{Origin:'https://panel-base.site'},body:form});};
 const png=new Blob([Uint8Array.from([137,80,78,71,13,10,26,10,0])],{type:'image/png'});
 const response=await handleThemeSupport(multipart(png),env,pages);assert.equal(response.status,200);assert.match(await response.text(),/automatic receipt was accepted/);assert.equal(sent[0].attachments.length,1);assert.equal(sent[0].attachments[0].filename,'screenshot-1.png');assert.equal(sent[0].attachments[0].type,'image/png');assert.equal(receipts[0].to,'merchant@example.com');assert(!receipts[0].text.includes('Please help with my product page.'));assert(!receipts[0].attachments);
 assert.equal((await handleThemeSupport(multipart(new Blob(['<svg onload=alert(1)>'],{type:'image/png'})),env,pages)).status,400);
 assert.equal((await handleThemeSupport(multipart(new Blob([new Uint8Array(2*1024*1024+1)],{type:'image/png'})),env,pages)).status,400);
 assert.equal((await handleThemeSupport(multipart(png,[png,png]),env,pages)).status,400);assert.equal(sent.length,1);
});
test('receipt failure never asks for resubmission after the owner message was accepted',async()=>{
 let owner=0;const env={SUPPORT_LIMITER:{limit:async()=>({success:true})},SUPPORT_EMAIL:{send:async()=>{owner++;return{messageId:'accepted'}}},SUPPORT_RECEIPTS:{send:async()=>{throw Error('fixture receipt failure')}}};
 const response=await handleThemeSupport(request(),env,pages);assert.equal(response.status,200);assert.match(await response.text(),/do not need to submit the request again/);assert.equal(owner,1);
 const duplicate=body();duplicate.append('email','other@example.com');assert.equal((await handleThemeSupport(request(duplicate),env,pages)).status,400);assert.equal(owner,1);
 assert.equal((await handleThemeSupport(request(body({store:'javascript:alert(1)'})),env,pages)).status,400);
});
