import {adminClient,authorizedUser,corsHeaders,jsonResponse} from '../_shared/http.ts';
import {workspaceCredential} from '../_shared/workspace-connections.ts';
import {readWhatnotShows,showListInput} from '../_shared/whatnot-shows.mjs';
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return jsonResponse({error:'Use POST.'},405);
 try{
 const {user}=await authorizedUser(req);const raw=await req.text();if(raw.length>6000)return jsonResponse({error:'Request too large.'},413);
 const body=JSON.parse(raw),workspaceId=body.workspace_id;
 if(typeof workspaceId!=='string'||!/^[0-9a-f-]{36}$/i.test(workspaceId))return jsonResponse({error:'Choose a workspace.'},400);
 let input;try{input=showListInput(body.input);}catch{return jsonResponse({error:'Choose a valid show status and page.'},400);}
 const resolved=await workspaceCredential(adminClient(),req,user.id,workspaceId,'whatnot');
 if(resolved.connection.auth_method!=='personal_token'||typeof resolved.credential.accessToken!=='string')throw new Error('Reconnect Whatnot.');
 const result=await readWhatnotShows({accessToken:resolved.credential.accessToken,input,authorize:resolved.assertCurrent});
 return jsonResponse(result);
 }catch(error){if(error instanceof Response)return jsonResponse({error:'Sign in to view Whatnot shows.'},error.status);
 const status=(error as any)?.status||502;
 return jsonResponse({error:[401,403,409,429].includes(status)?(error as Error).message:'Whatnot shows could not load. Check the connection and try again.'},status);}
});
