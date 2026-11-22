import {ConnectorService} from '../connectors.mjs';
import {showListInput} from '../../supabase/functions/_shared/whatnot-shows.mjs';
export const whatnotDefinition={id:'whatnot',title:'Whatnot',operations:[{id:'shows',title:'Read seller shows',description:'Read one page of existing shows owned by this workspace’s connected Whatnot seller. Makes no provider writes.',effect:'read',inputSchema:{type:'object',properties:{status:{type:'string',enum:['scheduled','live','stopped','ended','cancelled']},cursor:{type:['string','null'],maxLength:2048}},additionalProperties:false},outputSchema:{type:'object'}}]};
export function createWhatnotConnector({authorize}){
 const service=new ConnectorService({enabled:['whatnot'],allowWrites:false,timeoutMs:35000,authorize:async({connectionId,principal})=>{
  if(connectionId!==`whatnot:${principal.workspaceId}`)return null;await authorize(principal);return {connectorId:'whatnot',allowedOperations:['shows']};
 },registrations:[{definition:whatnotDefinition,operations:{shows:{validateInput:input=>{try{showListInput(input);return true;}catch{return false;}},validateOutput:value=>value!==null&&typeof value==='object'&&!Array.isArray(value),execute:async({principal,input,signal})=>{
 try{return {ok:true,data:await principal.request('/functions/v1/whatnot-shows',{method:'POST',signal,timeout:30000,body:{input,workspace_id:principal.workspaceId}})};}catch(error){return {ok:false,error:error.message,status:error.status||502};}
 }}}}]});
 return Object.freeze({invoke:(s,operation,input,options)=>service.invoke({connectionId:`whatnot:${s.workspaceId}`,operation,input},s,options),tools:s=>service.tools(`whatnot:${s.workspaceId}`,s)});
}
