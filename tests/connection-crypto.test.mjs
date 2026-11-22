import test from 'node:test';
import assert from 'node:assert/strict';
import {sealCredential,openCredential,shopDomain} from '../supabase/functions/_shared/connection-crypto.mjs';
const keys={'1':Buffer.alloc(32,42).toString('base64')},scope={workspaceId:'workspace-a',provider:'shopify',externalId:'shop-a'};
test('credential encryption binds tenant, provider, account and key version',async()=>{
 const value={accessToken:'fixture-private-token'},sealed=await sealCredential(value,scope,keys);
 assert.equal(JSON.stringify(sealed).includes(value.accessToken),false);
 assert.deepEqual(await openCredential(sealed,scope,keys),value);
 for(const next of [{...scope,workspaceId:'workspace-b'},{...scope,provider:'whatnot'},{...scope,externalId:'shop-b'}])await assert.rejects(openCredential(sealed,next,keys));
 await assert.rejects(openCredential({...sealed,version:'2'},scope,keys));
 await assert.rejects(openCredential({...sealed,ciphertext:'A'+sealed.ciphertext.slice(1)},scope,keys));
 const next=await sealCredential(value,scope,keys);assert.notEqual(next.iv,sealed.iv);assert.notEqual(next.ciphertext,sealed.ciphertext);
});
test('domains cannot redirect credential requests to arbitrary hosts',()=>{
 assert.equal(shopDomain(' My-Shop.myshopify.com '),'my-shop.myshopify.com');
 for(const domain of ['https://shop.myshopify.com','shop.myshopify.com.attacker.test','shop.myshopify.com/path','shop.myshopify.com@attacker.test','localhost','shop.myshopify.com:443','shop.myshopify.com\n.evil'])assert.throws(()=>shopDomain(domain));
});
