/** Shopify protocol helpers shared by the host and Edge. No credentials are logged. */
export const appScopes = Object.freeze(['write_products','write_inventory','read_locations','write_publications']);
export function canonicalShop(value) {
 if(typeof value!=='string'||!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(value)||value.length>255)throw Error('Use the store’s myshopify.com domain.');return value;
}
const bytes = value => new TextEncoder().encode(value);
async function signature(secret) {return crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);}
export async function verifyOAuthCallback(params,secret,now=Date.now()) {
 if([...params.keys()].some(key=>params.getAll(key).length!==1))throw Error('Duplicate authorization parameters.');
 const supplied=params.get('hmac'),timestamp=Number(params.get('timestamp'));
 if(!/^[a-f0-9]{64}$/.test(supplied||'')||!Number.isSafeInteger(timestamp)||Math.abs(now/1000-timestamp)>300)throw Error('Authorization expired. Connect again.');
 const message=[...params.entries()].filter(([key])=>key!=='hmac').sort(([a],[b])=>a.localeCompare(b,'en')).map(([key,value])=>`${key}=${value}`).join('&');
 const digest=Uint8Array.from(supplied.match(/../g),part=>parseInt(part,16));
 if(!await crypto.subtle.verify('HMAC',await signature(secret),digest,bytes(message)))throw Error('Invalid Shopify authorization.');
 return canonicalShop(params.get('shop'));
}
export async function verifyShopifyWebhook(raw,headers,secret) {
 const supplied=headers.get('x-shopify-hmac-sha256');if(typeof secret!=='string'||secret.length<8||!supplied||!/^[A-Za-z0-9+/]{43}=$/.test(supplied))return false;
 const digest=Uint8Array.from(atob(supplied),c=>c.charCodeAt(0));return crypto.subtle.verify('HMAC',await signature(secret),digest,raw);
}
export function expiringCredential(data,clientId,now=Date.now()) {
 if(typeof data?.access_token!=='string'||!data.access_token||data.access_token.length>12000||/\s/.test(data.access_token)||typeof data.refresh_token!=='string'||!data.refresh_token||data.refresh_token.length>12000||/\s/.test(data.refresh_token)||
 !Number.isSafeInteger(data.expires_in)||data.expires_in<1||data.expires_in>86400||!Number.isSafeInteger(data.refresh_token_expires_in)||data.refresh_token_expires_in<1||data.refresh_token_expires_in>31536000)throw Error('Shopify did not return a usable expiring authorization. Reconnect.');
 return {authMethod:'oauth',clientId,accessToken:data.access_token,refreshToken:data.refresh_token,expiresAt:now+data.expires_in*1000,refreshExpiresAt:now+data.refresh_token_expires_in*1000};
}
export async function exchangeShopifyToken({shop,clientId,clientSecret,code,refreshToken,fetch:request=fetch,now=Date.now()}) {
 canonicalShop(shop);const body={client_id:clientId,client_secret:clientSecret,...(refreshToken?{grant_type:'refresh_token',refresh_token:refreshToken}:{code,expiring:1})};
 let response;try{response=await request(`https://${shop}/admin/oauth/access_token`,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});}catch{throw Error('Shopify authorization could not be confirmed. Reconnect before continuing.');}
 if(!response.ok)throw Error('Shopify authorization expired or was revoked. Reconnect.');
 return expiringCredential(await response.json(),clientId,now);
}
export const purchaseCreate = `mutation MerchantTokenPurchase($name:String!,$price:MoneyInput!,$returnUrl:URL!,$test:Boolean!){appPurchaseOneTimeCreate(name:$name,price:$price,returnUrl:$returnUrl,test:$test){appPurchaseOneTime{id name status test price{amount currencyCode}} confirmationUrl userErrors{field message}}}`;
export const purchaseRead = `query MerchantTokenPurchase($id:ID!){node(id:$id){... on AppPurchaseOneTime{id name status test price{amount currencyCode}}}}`;
export const purchaseList = `query MerchantTokenPurchases($after:String){currentAppInstallation{oneTimePurchases(first:100,after:$after){nodes{id name status test price{amount currencyCode}} pageInfo{hasNextPage endCursor}}}}`;
export const purchaseName=p=>`Merchant’s Square: ${p.tokens} tokens (${p.id})`;
export function purchaseState(node,purchase,{allowTest=false}={}) {
 if(!node||!/^gid:\/\/shopify\/AppPurchaseOneTime\/\d+$/.test(node.id||'')||node.name!==purchaseName(purchase)||node.price?.currencyCode!=='USD'||
 typeof node.price.amount!=='string'||!/^\d+(?:\.\d{1,2})?$/.test(node.price.amount)||Math.round(Number(node.price.amount)*100)!==purchase.price_minor||(!allowTest&&node.test))throw Error('The Shopify purchase does not match this token pack. Contact support.');
 const state={PENDING:'pending',ACTIVE:'active',DECLINED:'declined',EXPIRED:'expired'}[node.status];if(!state)throw Error('The Shopify payment needs review.');return state;
}
export function confirmationURL(value,shop) {
 const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||![canonicalShop(shop),'admin.shopify.com'].includes(url.hostname)||url.port)throw Error('Invalid Shopify approval address.');return url.href;
}
/** Bound provider/customer request bytes before parsing or signature verification. */
export async function readLimitedBody(req,max=64000) {
 if(Number(req.headers.get('content-length')||0)>max)throw Object.assign(Error('Request too large.'),{status:413});
 if(!req.body)return new Uint8Array();const reader=req.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Object.assign(Error('Request too large.'),{status:413});}chunks.push(value);}}
 finally{reader.releaseLock();}
 const raw=new Uint8Array(size);let offset=0;for(const chunk of chunks){raw.set(chunk,offset);offset+=chunk.byteLength;}return raw;
}
