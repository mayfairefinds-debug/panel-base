import { ConnectorService } from '../connectors.mjs';

const operations = ['publication-preview','list','get','sync','product','seo','variant','stock','repair','publish'];
const text={type:'string'},version={type:'integer',minimum:1};
const fields={
 'publication-preview':{item_id:text,expected_version:version},list:{after:{type:['string','null']},search:text},get:{variantId:text},sync:{itemIds:{type:'array',maxItems:20,items:text}},
 product:{variantId:text,productUpdatedAt:text,variantUpdatedAt:text,title:text,description:text,vendor:text,productType:text},
 seo:{variantId:text,productUpdatedAt:text,variantUpdatedAt:text,seoTitle:text,seoDescription:text},
 variant:{variantId:text,productUpdatedAt:text,variantUpdatedAt:text,price:text,sku:text,weight:text},
 stock:{variantId:text,locationId:text,quantity:text,expectedQuantity:{type:'integer'},requestId:text},repair:{itemId:text},publish:{item_id:text,expected_version:version,expected_plan:text},
};
export const shopifyDefinition = {
  id:'shopify',title:'Shopify',operations:operations.map(id=>({id,title:({'publication-preview':'Preview publication destinations',list:'Browse store inventory',get:'Inspect store variant',sync:'Refresh linked snapshots',product:'Save product details',seo:'Save search listing metadata',variant:'Save price, SKU and weight',stock:'Save stock correction',repair:'Repair a saved link',publish:'Publish reviewed item'})[id],
    // get refreshes a linked local snapshot, so it requires host write permission too.
    description:`${id} using the workspace's server-side Shopify connection. Writes require an explicit user action; uncertain saves must be refreshed before retrying.`,
    effect:['list','publication-preview'].includes(id)?'read':'write',inputSchema:{type:'object',properties:fields[id],required:id==='list'?[]:Object.keys(fields[id]),additionalProperties:false},outputSchema:{type:'object'}})),
};
const uuid=value=>typeof value==='string'&&/^[0-9a-f-]{36}$/i.test(value);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
function valid(operation,input) {
  if(operation!=='list'&&Object.keys(fields[operation]).some(key=>!Object.hasOwn(input,key)))return false;
  for(const [key,value] of Object.entries(input)){
    const type=fields[operation][key]?.type;
    if(type==='string'&&(typeof value!=='string'||value.length>30000))return false;
    if(type==='integer'&&!Number.isSafeInteger(value))return false;
  }
  if(Object.keys(input).some(key=>!Object.hasOwn(fields[operation],key)))return false;
  if(Object.hasOwn(input,'workspace_id')||Object.hasOwn(input,'action'))return false;
  if(operation==='list')return (input.after==null||typeof input.after==='string'&&input.after.length<=1000)&&(input.search==null||typeof input.search==='string'&&input.search.length<=300);
  if(operation==='sync')return Array.isArray(input.itemIds)&&input.itemIds.length<=20&&input.itemIds.every(uuid);
  if(operation==='publication-preview')return uuid(input.item_id)&&Number.isSafeInteger(input.expected_version)&&input.expected_version>0;
  if(operation==='publish')return typeof input.expected_plan==='string'&&input.expected_plan.length<2000&& uuid(input.item_id)&&Number.isSafeInteger(input.expected_version)&&input.expected_version>0;
  if(operation==='repair')return uuid(input.itemId);
  return /^gid:\/\/shopify\/ProductVariant\/\d+$/.test(input.variantId||'');
}
/** Host supplies an Auth-verified principal; all invocations recheck database membership. */
export function createShopifyConnector({ authorize }) {
  const service=new ConnectorService({enabled:['shopify'],allowWrites:true,timeoutMs:120000,
    authorize:async ({connectionId,principal})=>{
      if(connectionId!==`shopify:${principal.workspaceId}`)return null;
      await authorize(principal);
      return {connectorId:'shopify',allowedOperations:operations};
    },registrations:[{definition:shopifyDefinition,operations:Object.fromEntries(operations.map(operation=>[operation,{
      validateInput:input=>valid(operation,input),validateOutput:object,
      execute:async ({principal,input,signal})=>{
        try {
          return {ok:true,data:await principal.request(`/functions/v1/${operation==='publish'?'create-shopify-draft':'shopify-inventory'}`,{
            method:'POST',timeout:115000,signal,body:{...input,...(operation==='publish'?{}:{action:operation}),workspace_id:principal.workspaceId},
          })};
        }catch(error){
          // Expected provider errors are data, so explicit UI retries keep 409/partial-save guidance.
          return {ok:false,error:error.message,status:error.status||502};
        }
      },
    }]))}]});
  return Object.freeze({
    invoke:(s,operation,input,options)=>service.invoke({connectionId:`shopify:${s.workspaceId}`,operation,input},s,options),
    tools:s=>service.tools(`shopify:${s.workspaceId}`,s),
  });
}
