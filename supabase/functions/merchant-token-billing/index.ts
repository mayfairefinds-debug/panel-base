import {adminClient,authorizedUser,corsHeaders,jsonResponse} from '../_shared/http.ts';
import {openCredential} from '../_shared/connection-crypto.mjs';
import {workspaceShopify} from '../_shared/workspace-connections.ts';
import {shopifyGraphql} from '../_shared/shopify_api.ts';
import {purchaseCreate,purchaseRead,purchaseList,purchaseName,purchaseState,confirmationURL,verifyShopifyWebhook,canonicalShop,readLimitedBody} from '../_shared/shopify-app.mjs';
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
async function rpc(client:any,name:string,args:any){const {data,error}=await client.rpc(name,args);if(error)throw Object.assign(Error(error.code==='42501'?'This account cannot perform that token operation.':'Token operation could not finish.'),{status:error.code==='42501'?403:['40001','23505','P0002'].includes(error.code)?409:502});return data;}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return jsonResponse({error:'Use POST.'},405);
 try{
 const admin=adminClient(),secret=Deno.env.get('SHOPIFY_APP_CLIENT_SECRET')||'',raw=await readLimitedBody(req);
 // Shopify webhook requests authenticate the original bytes, not a user JWT or query flag.
 if(new URL(req.url).searchParams.get('webhook')==='1'){
  if(!await verifyShopifyWebhook(raw,req.headers,secret))return jsonResponse({error:'Invalid Shopify delivery.'},401);
  const body=JSON.parse(new TextDecoder().decode(raw)),topic=req.headers.get('x-shopify-topic');
  if(topic==='app/uninstalled'){
   if(!Number.isSafeInteger(body.id))throw Error('Invalid shop identity');
   const shop=canonicalShop(body.myshopify_domain),externalId=`gid://shopify/Shop/${body.id}`;
   const saved=await rpc(admin,'merchant_shopify_webhook_connection',{p_shop:shop,p_external_id:externalId});if(!saved)return jsonResponse({ok:true});
   const credential=await openCredential(saved.envelope,{workspaceId:saved.connection.workspace_id,provider:'shopify',externalId},JSON.parse(Deno.env.get('CONNECTOR_ENCRYPTION_KEYS')||'{}'));
   if(credential.expiresAt<=Date.now()+60000)return jsonResponse({error:'Authorization needs reconciliation before uninstall cleanup.'},503);
   const probe=await fetch(`https://${shop}/admin/api/2026-10/graphql.json`,{method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Access-Token':credential.accessToken},body:JSON.stringify({query:'query { shop { id } }'}),redirect:'error',signal:AbortSignal.timeout(20000)});
   if(probe.ok)return jsonResponse({ok:true,stale:true});
   if(probe.status!==401)return jsonResponse({error:'Shopify revocation could not be confirmed.'},503);
   await rpc(admin,'merchant_shopify_uninstalled',{p_shop:shop,p_external_id:externalId,p_version:saved.connection.version,p_credential_version:saved.credential_version});return jsonResponse({ok:true});
  }
  if(topic!=='app_purchases_one_time/update')return jsonResponse({error:'Unsupported Shopify delivery.'},400);
  const purchase=body.app_purchase_one_time||body,id=purchase.admin_graphql_api_id;
  if(typeof id!=='string'||!/^gid:\/\/shopify\/AppPurchaseOneTime\/\d+$/.test(id))throw Error('Purchase identity required');
  const saved=await rpc(admin,'merchant_token_purchase_find',{p_provider_id:id});
  if(!saved)return jsonResponse({ok:true,unmatched:true}); // Authenticated reconciliation recovers a lost create response.
  if(purchase.status!=='ACTIVE')return jsonResponse({ok:true,needsReconcile:true});
  // The signed provider status references a globally unique charge bound to this exact purchase.
  await rpc(admin,'merchant_token_purchase_update',{p_id:saved.id,p_provider_id:id,p_state:'active',p_shop:saved.shop,p_tokens:saved.tokens,p_price_minor:saved.price_minor});return jsonResponse({ok:true});
 }
 const {client,user}=await authorizedUser(req),body=JSON.parse(new TextDecoder().decode(raw));
 if(secret.length<8||!Deno.env.get('SHOPIFY_APP_CLIENT_ID'))return jsonResponse({error:'Purchases are not configured.'},503);
 if(!uuid(body.workspace_id))return jsonResponse({error:'Choose a workspace.'},400);
 const origin=Deno.env.get('MERCHANT_PUBLIC_ORIGIN');if(!origin||new URL(origin).origin!==origin||!origin.startsWith('https://'))return jsonResponse({error:'Purchases are not configured.'},503);
 const allowTest=Deno.env.get('MERCHANT_BILLING_TEST')==='1';let saved,created=false;
 if(body.action==='buy'){
  if(typeof body.packId!=='string')return jsonResponse({error:'Choose a token pack.'},400);
  const intent=await rpc(client,'merchant_token_purchase_start',{p_pack_id:body.packId,p_workspace_id:body.workspace_id});saved=intent.purchase;created=intent.created;
 }else if(body.action==='reconcile'&&uuid(body.purchaseId))saved=await rpc(client,'merchant_token_purchase_get',{p_id:body.purchaseId});
 else return jsonResponse({error:'Choose a token operation.'},400);
 if(saved.user_id!==user.id||saved.workspace_id!==body.workspace_id)throw Object.assign(Error('Purchase belongs to another account or workspace.'),{status:403});
 const store=await workspaceShopify(admin,req,user.id,body.workspace_id);
 if(store.shop!==saved.shop)throw Object.assign(Error('The purchase store changed.'),{status:409});
 async function graphql(query:string,variables:any){await store.assertCurrent();return shopifyGraphql<any>(store.shop,store.token,query,variables,store.assertCurrent);}
 let node,approval=saved.confirmation_url;
 if(saved.provider_id){const data=await graphql(purchaseRead,{id:saved.provider_id});node=data.node;}
 else if(created){
  // No automatic retry of this mutation: an unknown response requires reconciliation.
  const result=await graphql(purchaseCreate,{name:purchaseName(saved),price:{amount:(saved.price_minor/100).toFixed(2),currencyCode:'USD'},returnUrl:`${origin}/merchant.html?token_purchase=${saved.id}&workspace=${saved.workspace_id}`,test:allowTest});
  const value=result.appPurchaseOneTimeCreate;if(value?.userErrors?.length||!value?.appPurchaseOneTime)throw Error('Shopify could not create the approval. Contact support before retrying.');
  node=value.appPurchaseOneTime;approval=value.confirmationUrl?confirmationURL(value.confirmationUrl,saved.shop):null;
  if(node.status==='PENDING'&&!approval)throw Error('Shopify did not return an approval address. Reconcile before trying again.');
 }else{
  let after=null;for(let page=0;page<20;page++){
   const data=await graphql(purchaseList,{after});const list=data.currentAppInstallation?.oneTimePurchases;if(!list)throw Error('Could not reconcile Shopify purchases.');
   node=list.nodes.find((p:any)=>p.name===purchaseName(saved));if(node||!list.pageInfo.hasNextPage)break;after=list.pageInfo.endCursor;
  }
  if(!node)return jsonResponse({purchaseId:saved.id,state:'creating',message:'Approval could not be confirmed. No tokens have been granted. Contact support before starting another purchase.'},409);
 }
 const state=purchaseState(node,saved,{allowTest});
 await rpc(admin,'merchant_token_purchase_update',{p_id:saved.id,p_provider_id:node.id,p_state:state,p_shop:saved.shop,p_tokens:saved.tokens,p_price_minor:saved.price_minor,p_confirmation_url:approval});
 return jsonResponse({purchaseId:saved.id,state,...(state==='pending'&&approval?{confirmationUrl:confirmationURL(approval,saved.shop)}:{})});
 }catch(error){if(error instanceof Response)return jsonResponse({error:'Sign in again.'},error.status);return jsonResponse({error:'The token operation could not be confirmed. Your existing balance is retained; refresh before trying again.'},(error as any)?.status||502);}
});
