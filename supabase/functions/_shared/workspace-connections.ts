import {exchangeShopifyToken} from './shopify-app.mjs';
import {openCredential,sealCredential,shopDomain,verifiedSessionId} from './connection-crypto.mjs';
import {readShopifyJson} from './shopify_http.ts';
export {shopDomain,verifiedSessionId};
export const requiredShopifyScopes=['write_products','write_inventory','read_locations','write_publications'];
function keys(){try{return JSON.parse(Deno.env.get('CONNECTOR_ENCRYPTION_KEYS')||'{}');}catch{throw new Error('Connector encryption is not configured');}}
export const encryptConnection=(value:unknown,scope:any)=>sealCredential(value,scope,keys(),Deno.env.get('CONNECTOR_ENCRYPTION_VERSION')||'1');
export async function connectionRpc(admin:any,name:string,params:any){
 const {data,error}=await admin.rpc(name,params);
 if(error){const status=error.code==='42501'?403:error.code==='40001'||error.code==='23505'?409:error.code==='P0002'?409:502;
 const message=error.code==='23505'?'This store is already linked to another business workspace.':error.code==='42501'?'An active authorized workspace session is required.':error.code==='40001'?'The connection changed. Refresh before trying again.':error.code==='P0002'?'Connect this workspace to its store first.':'The connection could not be saved or loaded.';
 throw Object.assign(new Error(message),{status});}return data;
}
export async function tokenFor(shop:string,credential:any,requiredScopes:string[]=[]){
 if(credential.authMethod==='client_credentials'){
 const response=await fetch(`https://${shop}/admin/oauth/access_token`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Accept':'application/json'},redirect:'error',signal:AbortSignal.timeout(20000),body:new URLSearchParams({client_id:credential.clientId,client_secret:credential.clientSecret,grant_type:'client_credentials'})});
 const result=await readShopifyJson(response,'Shopify connection',shop);
 if(!response.ok||typeof result.access_token!=='string')throw Object.assign(new Error('Shopify rejected these credentials. Check the app installation and reconnect.'),{status:409});
 const scopes=String(result.scope||'').split(',');checkScopes(scopes,requiredScopes);return result.access_token;
 }
 if(credential.authMethod==='access_token'&&typeof credential.accessToken==='string')return credential.accessToken;
 throw new Error('Reconnect this Shopify store.');
}
export function checkScopes(scopes:string[],required:string[]){const have=new Set(scopes);const missing=required.filter(s=>!have.has(s)&&!(s.startsWith('read_')&&have.has(s.replace('read_','write_'))));if(missing.length)throw Object.assign(new Error(`Shopify app permissions required: ${missing.join(', ')}.`),{status:409});}
export const identityQuery=`query MerchantConnectionIdentity { shop { id name myshopifyDomain } currentAppInstallation { accessScopes { handle } } }`;
export async function inspectShopify(shop:string,token:string){
 const response=await fetch(`https://${shop}/admin/api/2026-10/graphql.json`,{method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Access-Token':token},body:JSON.stringify({query:identityQuery}),redirect:'error',signal:AbortSignal.timeout(20000)});
 const result=await readShopifyJson(response,'Shopify connection check',shop);
 if(!response.ok||result.errors?.length||!/^gid:\/\/shopify\/Shop\/\d+$/.test(result.data?.shop?.id||''))throw Object.assign(new Error('Shopify could not verify this store and token. Check the app installation.'),{status:409});
 shopDomain(result.data.shop.myshopifyDomain);
 const scopes=result.data.currentAppInstallation?.accessScopes?.map((s:any)=>s.handle)||[];
 return {externalId:result.data.shop.id,label:result.data.shop.name,scopes};
}
export async function workspaceShopify(admin:any,req:Request,userId:string,workspaceId:string,required:string[]=requiredShopifyScopes){
 const actor={p_actor_id:userId,p_workspace_id:workspaceId,p_session_id:verifiedSessionId(req),p_provider:'shopify'};
 let saved=await connectionRpc(admin,'merchant_connection_read',actor);const c=saved.connection;
 const shop=shopDomain(c.domain),scope={workspaceId,provider:'shopify',externalId:c.external_account_id};
 let credential=await openCredential(saved.envelope,scope,keys());
 if(credential.authMethod==='oauth' && credential.expiresAt<=Date.now()+60000){
  const lease=crypto.randomUUID();
  saved=await connectionRpc(admin,'merchant_connection_refresh_claim',{p_actor_id:userId,p_workspace_id:workspaceId,p_session_id:actor.p_session_id,p_expected_version:saved.credential_version,p_lease:lease});
  try{
   if(credential.clientId!==Deno.env.get('SHOPIFY_APP_CLIENT_ID')||credential.refreshExpiresAt<=Date.now())throw Error('Reconnect this Shopify store.');
   credential=await exchangeShopifyToken({shop,clientId:credential.clientId,clientSecret:Deno.env.get('SHOPIFY_APP_CLIENT_SECRET'),refreshToken:credential.refreshToken});
   const envelope=await encryptConnection(credential,scope);
   saved.credential_version=await connectionRpc(admin,'merchant_connection_refresh_finish',{p_actor_id:userId,p_workspace_id:workspaceId,p_session_id:actor.p_session_id,p_expected_version:saved.credential_version,p_lease:lease,p_envelope:envelope});
  }catch{
   await connectionRpc(admin,'merchant_connection_refresh_finish',{p_actor_id:userId,p_workspace_id:workspaceId,p_session_id:actor.p_session_id,p_expected_version:saved.credential_version,p_lease:lease,p_envelope:null,p_failed:true}).catch(()=>{});
   throw Object.assign(Error('Shopify authorization could not be renewed. Reconnect before continuing.'),{status:409});
  }
 }
 checkScopes(c.scopes,required);
 const token=credential.authMethod==='oauth'?credential.accessToken:await tokenFor(shop,credential,required);
 async function assertCurrent(){const current=await connectionRpc(admin,'merchant_connection_read',actor);if(current.connection.id!==c.id||current.connection.version!==c.version||current.credential_version!==saved.credential_version)throw Object.assign(new Error('The store connection changed. Refresh before continuing.'),{status:409});}
 await assertCurrent();return {shop,token,assertCurrent};
}

export async function workspaceCredential(admin:any,req:Request,userId:string,workspaceId:string,provider:string){
 if(!['whatnot','shopify'].includes(provider))throw new Error('Unsupported connector.');
 const actor={p_actor_id:userId,p_workspace_id:workspaceId,p_session_id:verifiedSessionId(req),p_provider:provider};
 const saved=await connectionRpc(admin,'merchant_connection_read',actor),c=saved.connection;
 const credential=await openCredential(saved.envelope,{workspaceId,provider,externalId:c.external_account_id},keys());
 async function assertCurrent(){const current=await connectionRpc(admin,'merchant_connection_read',actor);if(current.connection.id!==c.id||current.connection.version!==c.version||current.credential_version!==saved.credential_version)throw Object.assign(new Error('The connection changed. Refresh before continuing.'),{status:409});}
 return {credential,connection:c,assertCurrent};
}
