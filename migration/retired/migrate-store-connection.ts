// Temporary operator endpoint: fixed destination workspace, encryption before persistence,
// no credential values in responses. Removed after the single-store transition.
import {adminClient,jsonResponse} from '../_shared/http.ts';
import {encryptConnection,tokenFor,inspectShopify,shopDomain,checkScopes,requiredShopifyScopes,connectionRpc} from '../_shared/workspace-connections.ts';
Deno.serve(async req=>{
 if(req.method!=='POST')return jsonResponse({error:'Not found'},404);
 const expected=Deno.env.get('CONNECTOR_MIGRATION_TOKEN')||'';
 const provided=req.headers.get('x-connector-migration')||'';
 if(expected.length<40||provided.length!==expected.length)return jsonResponse({error:'Not found'},404);
 let different=0;for(let i=0;i<expected.length;i++)different|=expected.charCodeAt(i)^provided.charCodeAt(i);
 if(different)return jsonResponse({error:'Not found'},404);
 let phase='binding';
 try{
 const workspace=Deno.env.get('SHOPIFY_WORKSPACE_ID')||'';
 if(workspace!=='81278246-a40f-4a09-9aa3-40db637eb05e')throw Error('binding');
 phase='domain';const shop=shopDomain(Deno.env.get('SHOPIFY_SHOP_DOMAIN'));
 const credential={authMethod:'client_credentials',clientId:Deno.env.get('SHOPIFY_CLIENT_ID'),clientSecret:Deno.env.get('SHOPIFY_CLIENT_SECRET')};
 if(!credential.clientId||!credential.clientSecret)throw Error('missing');
 phase='token';const token=await tokenFor(shop,credential,requiredShopifyScopes);phase='identity';const identity=await inspectShopify(shop,token);phase='permissions';checkScopes(identity.scopes,requiredShopifyScopes);
 phase='encryption';const envelope=await encryptConnection(credential,{workspaceId:workspace,provider:'shopify',externalId:identity.externalId});
 phase='database';const connection=await connectionRpc(adminClient(),'merchant_import_connection',{p_workspace_id:workspace,p_provider:'shopify',p_external_account_id:identity.externalId,p_domain:shop,p_label:identity.label,p_auth_method:'client_credentials',p_scopes:identity.scopes,p_envelope:envelope});
 return jsonResponse({ok:true,connectionId:connection.id,workspaceId:connection.workspace_id,status:connection.status});
 }catch(error){return jsonResponse({error:'Migration validation failed; existing secrets preserved.',phase,status:(error as any)?.status||null},409);}
});
