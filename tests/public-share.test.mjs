import test from 'node:test';
import assert from 'node:assert/strict';
import {publicShare,shareDestination} from '../dist/core/public-share.js';
import {copyPublicURL,sharePublic} from '../dist/platform/public-sharing.js';
import {validateManifest} from '../dist/embed/manifest.js';
const source={url:'https://shop.example/products/a?variant=2&x=✓',title:'A & B',text:'Public description',image:'https://shop.example/a.jpg',destinations:['pinterest','facebook','email'],facebookAppId:'123'};
test('sharing roundtrips only through the existing public record/addon schema',()=>{
 const manifest=validateManifest({version:1,features:[{id:'public',type:'panel',catalogId:'workspace-panels-3',title:'Public item',text:'',placement:'floating',record:{fields:[],values:{},sharing:source}}]});
 assert.deepEqual(validateManifest(JSON.stringify(manifest)),manifest);
 assert.throws(()=>validateManifest({...manifest,features:[{...manifest.features[0],record:{fields:[],values:{},sharing:{...source,private:'secret'}}}]}));
});
test('sharing accepts only bounded explicit public fields, never an arbitrary record',()=>{
 const normalized=publicShare(source);assert(Object.isFrozen(normalized.destinations));assert.notEqual(normalized.destinations,source.destinations);
 for(const patch of [{url:'javascript:alert(1)'},{url:'http://shop.example'},{url:'https://user:pass@shop.example'},{url:'/products/a'},{image:'data:image/svg+xml,x'},{title:'x\r\nBcc: secret'},{title:'x'.repeat(201)},{privateRecord:{}},{destinations:['unknown']},{destinations:['email','email']},{facebookAppId:'bad'}])assert.throws(()=>publicShare({...source,...patch}));
});
test('destination handoffs encode exact canonical data and require configured destinations/media/app ID',()=>{
 const p=new URL(shareDestination(source,'pinterest'));assert.equal(p.origin,'https://www.pinterest.com');assert.equal(p.searchParams.get('url'),publicShare(source).url);assert.equal(p.searchParams.get('media'),source.image);
 const f=new URL(shareDestination(source,'facebook'));assert.equal(f.searchParams.get('app_id'),'123');assert.equal(f.searchParams.get('href'),publicShare(source).url);assert.equal(f.searchParams.get('redirect_uri'),publicShare(source).url);
 const e=new URL(shareDestination(source,'email'));assert.equal(e.searchParams.get('subject'),source.title);assert(e.searchParams.get('body').endsWith(publicShare(source).url));assert.equal(e.pathname,'');
 assert.equal(shareDestination({...source,image:null},'pinterest'),null);assert.equal(shareDestination({...source,facebookAppId:null},'facebook'),null);assert.throws(()=>shareDestination({...source,destinations:[]},'email'));
});
test('native sharing sends only URL/title/text; cancel/error/unsupported do not copy or retry',async()=>{
 let calls=0;
 const device={share:async value=>{calls++;assert.deepEqual(Object.keys(value).sort(),['text','title','url']);assert.equal(value.url,publicShare(source).url);},clipboard:{writeText:()=>assert.fail('No implicit copy')}};
 assert.equal((await sharePublic(source,{device})).state,'shared');assert.equal(calls,1);
 for(const [error,state]of [[new DOMException('Cancel','AbortError'),'cancelled'],[new Error('Denied'),'failed']]){device.share=async()=>{throw error;};assert.equal((await sharePublic(source,{device})).state,state);}
 assert.equal((await sharePublic(source,{device:{}})).state,'unavailable');
});
test('clipboard copies canonical URL only and reports denial/unavailability honestly',async()=>{
 assert.equal((await copyPublicURL(source,{device:{clipboard:{writeText:async value=>assert.equal(value,publicShare(source).url)}}})).state,'copied');
 assert.equal((await copyPublicURL(source,{device:{clipboard:{writeText:async()=>{throw Error('Denied');}}}})).state,'failed');
 assert.equal((await copyPublicURL(source,{device:{}})).state,'unavailable');
});
