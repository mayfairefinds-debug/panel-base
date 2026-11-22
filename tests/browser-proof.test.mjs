import test from 'node:test';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';import {browserChallenges} from '../server/merchant/browser-proof.mjs';
test('native WebCrypto signatures interoperate with server verification, expiry and action/session binding',async()=>{
 let time=0;const challenges=browserChallenges({now:()=>time}),keys=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']),key=await webcrypto.subtle.exportKey('jwk',keys.publicKey),context={origin:'https://merchant.example',action:'session',sessionId:'one',key};
 const sign=async c=>({id:c.id,signature:Buffer.from(await webcrypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},keys.privateKey,Buffer.from(c.payload))).toString('base64url')});
 const first=challenges.issue(context);assert.deepEqual(challenges.consume(await sign(first),context),{kty:'EC',crv:'P-256',x:key.x,y:key.y});assert.throws(()=>challenges.consume({id:first.id},context),/original browser/);
 const expired=challenges.issue(context),proof=await sign(expired);time=60001;assert.throws(()=>challenges.consume(proof,context),/original browser/);
 for(const override of [{origin:'https://evil.example'},{action:'logout'},{sessionId:'another'}]){const c=challenges.issue(context);assert.throws(()=>challenges.consume({...proof,id:c.id},{...context,...override}),/original browser/);}
 await assert.rejects(webcrypto.subtle.exportKey('jwk',keys.privateKey),{name:'InvalidAccessError'});
});
