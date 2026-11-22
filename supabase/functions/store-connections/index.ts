import {expiringCredential} from '../_shared/shopify-app.mjs';
import {adminClient,authorizedUser,corsHeaders,jsonResponse} from '../_shared/http.ts';
import {connectionRpc,encryptConnection,shopDomain,verifiedSessionId,tokenFor,inspectShopify,requiredShopifyScopes,checkScopes} from '../_shared/workspace-connections.ts';
function secret(value:unknown){if(typeof value!=='string'||value.trim().length<8||value.length>12000||/[\r\n]/.test(value))throw new Error('Enter a valid credential.');return value.trim();}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return jsonResponse({error:'Use POST.'},405);
 try{
 const {user}=await authorizedUser(req),admin=adminClient();
 if(Number(req.headers.get('content-length')||0)>24000)return jsonResponse({error:'Request too large.'},413);
 const raw=await req.text();if(raw.length>24000)return jsonResponse({error:'Request too large.'},413);
 const body=JSON.parse(raw),workspace=String(body.workspace_id||'');
 if(!/^[0-9a-f-]{36}$/i.test(workspace))return jsonResponse({error:'Choose a workspace.'},400);
 const actor={p_actor_id:user.id,p_workspace_id:workspace,p_session_id:verifiedSessionId(req)};
 // The same private authorization check protects metadata, writes and credential use.
 const {data:member,error}=await admin.from('workspace_members').select('role').eq('workspace_id',workspace).eq('user_id',user.id).maybeSingle();
 if(error||!member)return jsonResponse({error:'Workspace access required.'},403);
 if(body.action==='list'){
 const {data,error}=await admin.from('store_connections').select('*').eq('workspace_id',workspace);if(error)throw error;
 return jsonResponse({connections:data,canManage:['owner','admin'].includes(member.role),shopifyOAuthReady:Boolean(Deno.env.get('SHOPIFY_APP_CLIENT_ID')&&Deno.env.get('SHOPIFY_APP_CLIENT_SECRET'))});
 }
 if(!['owner','admin'].includes(member.role))return jsonResponse({error:'Only business owners and admins can manage connections.'},403);
 if(!Number.isSafeInteger(body.expected_version)||body.expected_version<0)return jsonResponse({error:'Refresh the connection before changing it.'},400);
 if(body.action==='disconnect'){
 if(!['shopify','whatnot'].includes(body.provider))return jsonResponse({error:'Unsupported connector.'},400);
 await connectionRpc(admin,'merchant_connection_disconnect',{...actor,p_provider:body.provider,p_expected_version:body.expected_version});return jsonResponse({ok:true});
 }
 if(body.action==='save'&&body.provider==='whatnot'){
 const token=secret(body.access_token);
 if(!/^wn_pat_tk_\S+$/.test(token))return jsonResponse({error:'Enter a Whatnot personal access token.'},400);
 const response=await fetch('https://api.whatnot.com/seller-api/rest/v2/users/me',{headers:{Authorization:`Bearer ${token}`},redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Object.assign(new Error('Whatnot rejected this token. Check its expiration and permissions.'),{status:409});
 const me=await response.json();if(typeof me.id!=='string'||!me.id||me.id.length>300||typeof me.username!=='string')throw Error('Invalid provider identity');
 const credential={authMethod:'personal_token',accessToken:token};
 const envelope=await encryptConnection(credential,{workspaceId:workspace,provider:'whatnot',externalId:me.id});
 const connection=await connectionRpc(admin,'merchant_connection_save',{...actor,p_provider:'whatnot',p_external_account_id:me.id,p_domain:'api.whatnot.com',p_label:me.username,p_auth_method:'personal_token',p_scopes:[],p_envelope:envelope,p_expected_version:body.expected_version});
 return jsonResponse({connection});
 }
 if(body.action==='oauth_save'&&body.provider==='shopify'){
 const shop=shopDomain(body.domain),incoming=body.credential,clientId=Deno.env.get('SHOPIFY_APP_CLIENT_ID');
 if(!clientId||!Deno.env.get('SHOPIFY_APP_CLIENT_SECRET'))return jsonResponse({error:'Shopify app authorization is not configured.'},503);
 if(incoming?.authMethod!=='oauth'||incoming.clientId!==clientId||!Number.isSafeInteger(incoming.expiresAt)||!Number.isSafeInteger(incoming.refreshExpiresAt))return jsonResponse({error:'Invalid Shopify authorization.'},400);
 const now=Date.now(),credential=expiringCredential({access_token:incoming.accessToken,refresh_token:incoming.refreshToken,expires_in:Math.floor((incoming.expiresAt-now)/1000),refresh_token_expires_in:Math.floor((incoming.refreshExpiresAt-now)/1000)},clientId,now);
 const identity=await inspectShopify(shop,credential.accessToken);checkScopes(identity.scopes,requiredShopifyScopes);
 // The token must belong to this platform app, not a merchant's unrelated custom app.
 const response=await fetch(`https://${shop}/admin/api/2026-10/graphql.json`,{method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Access-Token':credential.accessToken},body:JSON.stringify({query:'query { currentAppInstallation { app { apiKey } } }'}),redirect:'error',signal:AbortSignal.timeout(20000)});
 const data=await response.json();if(!response.ok||data.errors?.length||data.data?.currentAppInstallation?.app?.apiKey!==credential.clientId)throw Error('Shopify app identity mismatch');
 const envelope=await encryptConnection(credential,{workspaceId:workspace,provider:'shopify',externalId:identity.externalId});
 const connection=await connectionRpc(admin,'merchant_connection_save',{...actor,p_provider:'shopify',p_external_account_id:identity.externalId,p_domain:shop,p_label:identity.label,p_auth_method:'oauth',p_scopes:identity.scopes,p_envelope:envelope,p_expected_version:body.expected_version});
 return jsonResponse({connection});
 }
 if(body.action!=='save'||body.provider!=='shopify')return jsonResponse({error:'Unsupported connector action.'},400);
 const shop=shopDomain(body.domain),method=body.auth_method;
 const credential=method==='client_credentials'?{authMethod:method,clientId:secret(body.client_id),clientSecret:secret(body.client_secret)}:method==='access_token'?{authMethod:method,accessToken:secret(body.access_token)}:null;
 if(!credential)return jsonResponse({error:'Choose a supported credential type.'},400);
 // All credential validation is read-only: no products, stock, events or publications change.
 const token=await tokenFor(shop,credential,requiredShopifyScopes),identity=await inspectShopify(shop,token);
 checkScopes(identity.scopes,requiredShopifyScopes);
 const envelope=await encryptConnection(credential,{workspaceId:workspace,provider:'shopify',externalId:identity.externalId});
 const connection=await connectionRpc(admin,'merchant_connection_save',{...actor,p_provider:'shopify',p_external_account_id:identity.externalId,p_domain:shop,p_label:identity.label,p_auth_method:method,p_scopes:identity.scopes,p_envelope:envelope,p_expected_version:body.expected_version});
 return jsonResponse({connection});
 }catch(error){if(error instanceof Response)return jsonResponse({error:'Sign in again.'},error.status);
 // Never return provider bodies, tokens or database details.
 const status=(error as any)?.status||400;return jsonResponse({error:status===409||status===403?(error as Error).message:'The connection could not be verified or saved. Check the store domain, app installation and credentials.'},status);}
});
