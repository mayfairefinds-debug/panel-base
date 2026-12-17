import {fileURLToPath} from 'node:url';
import {createStaticHost} from '../../server/static-host.mjs';
import {isKitAsset} from '../../server/kit-assets.mjs';
import {isMain,listenPreview} from '../../server/preview.mjs';
import {createApp} from '../../server/merchant/router.mjs';
import {encryptedSessionStore} from '../../server/merchant/session-store.mjs';
import {PROJECT} from '../../dist/merchant/config.js';
import {createStudioBridge} from '../../server/merchant/studio-bridge.mjs';

export const isMerchantAsset=path=>isKitAsset(path)||path.startsWith('/merchant/')||/^\/merchant(?:-[a-z-]+)?\.html$/.test(path)||/^\/browser-proof-checks\.(?:html|js)$/.test(path);
export function createMerchantServer({config={url:PROJECT.url,key:PROJECT.publishableKey},publicOrigin=process.env.MERCHANT_PUBLIC_ORIGIN,
 authSessionStore=encryptedSessionStore(fileURLToPath(new URL('../../.local/',import.meta.url)),{context:'merchant-sessions:v1:'+config.url}),fetchImpl,
 shopifyApp={clientId:process.env.MERCHANT_SHOPIFY_CLIENT_ID,clientSecret:process.env.MERCHANT_SHOPIFY_CLIENT_SECRET}}={}){
 let server;
 const studioBridge=createStudioBridge();
 const api=createApp({config,publicOrigin,authSessionStore,fetchImpl,getAddress:()=>server.address(),shopifyApp});
 const csp=`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ${config.url} ${config.url.replace('https:','wss:')}; img-src 'self' data: blob: https:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
 server=createStaticHost({root:fileURLToPath(new URL('../../dist/',import.meta.url)),entry:'merchant.html',allow:isMerchantAsset,
  handle:(request,response,path)=>{if(studioBridge(request,response,path,{publicOrigin}))return true;if(!path.startsWith('/api/merchant/'))return false;api.emit('request',request,response);return true;},
  headers:path=>path==='/merchant.html'?{'Content-Security-Policy':csp,'Referrer-Policy':'no-referrer'}:{},
 });return server;
}
export const startMerchant=()=>listenPreview(createMerchantServer(),{port:process.env.MERCHANT_PORT||4173,name:'Merchant’s Square'});
if(isMain(import.meta.url))startMerchant();
