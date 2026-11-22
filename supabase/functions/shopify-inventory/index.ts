import {workspaceShopify} from '../_shared/workspace-connections.ts';
import { loadChannelCatalog } from '../_shared/sales_channels.ts';
import {validateSalesPlan} from '../_shared/sales_plan.mjs';
import { publicationPlan } from '../_shared/merchant-publishing.ts';
import { adminClient, authorizedUser, corsHeaders, isMember, jsonResponse, errorMessage } from '../_shared/http.ts';
import { shopifyGraphql } from '../_shared/shopify_api.ts';
import { stockQuantity } from '../_shared/shopify_stock.ts';
import { validateEdit, grams, stockInput } from './validation.mjs';

const fields = `id title sku price updatedAt inventoryQuantity inventoryPolicy
  product { id title description descriptionHtml vendor productType status updatedAt seo { title description } featuredImage { url altText } }
  inventoryItem { id tracked measurement { weight { value unit } }
    inventoryLevels(first:100) { nodes { location { id name isActive } quantities(names:["available"]) { name quantity } } pageInfo { hasNextPage } }
  }`;
const listQuery = `query MayFaireInventoryList($after:String,$query:String) { shop { name currencyCode } productVariants(first:20,after:$after,query:$query) { nodes { id title sku price inventoryQuantity product { id title status featuredImage { url altText } } } pageInfo { endCursor hasNextPage } } }`;
const detailQuery = `query MayFaireInventoryDetail($id:ID!) { shop { name currencyCode } productVariant(id:$id) { ${fields} } }`;
const productMutation = `mutation MayFaireInventoryProduct($product:ProductUpdateInput!) { productUpdate(product:$product) { product { id } userErrors { field message } } }`;
const variantMutation = `mutation MayFaireInventoryVariant($productId:ID!,$variants:[ProductVariantsBulkInput!]!) { productVariantsBulkUpdate(productId:$productId,variants:$variants) { productVariants { id } userErrors { field message } } }`;
const stockMutation = `mutation MayFaireInventoryQuantity($input:InventorySetQuantitiesInput!,$key:String!) { inventorySetQuantities(input:$input) @idempotent(key:$key) { inventoryAdjustmentGroup { createdAt } userErrors { field message code } } }`;
class EditError extends Error { constructor(message:string, public status=400) { super(message); } }
function check(operation:any) { if (operation?.userErrors?.length) throw new EditError(operation.userErrors.map((e:any)=>e.message).join('; '), operation.userErrors.some((e:any)=>String(e.code).includes('STALE')) ? 409 : 400); }

async function mirror(admin:any, workspace:string, variant:any, currency='USD') {
  // Only matched, published app items are mirrors. Private intake data and intake quantity survive.
  const {data:mappings,error}=await admin.from('shopify_product_mappings').select('item_id').eq('workspace_id',workspace).eq('shopify_variant_gid',variant.id);
  if(error) throw error;
  for(const mapping of mappings || []) {
    const {data:item,error:readError}=await admin.from('inventory_items').select('*').eq('workspace_id',workspace).eq('id',mapping.item_id).maybeSingle(); if(readError) throw readError;
    if(!item || item.status!=='published') continue;
    if(item.currency_code && item.currency_code!==currency) throw new Error('The local item and Shopify use different currencies.');
    const weight=grams(variant.inventoryItem.measurement?.weight);
    const observations={...item.inspection_results}; if(weight!==null) observations.weight_g=String(weight);
    const values={listing_title:variant.product.title,description:variant.product.description,vendor:variant.product.vendor,product_type:variant.product.productType,
      sku:variant.sku || '',approved_price_minor:Math.round(Number(variant.price)*100),inspection_results:observations,
      ...(weight===null ? {} : {weight_grams:Math.round(weight)}),shopify_available_quantity:stockQuantity(variant),shopify_stock_tracked:variant.inventoryItem.tracked,shopify_stock_checked_at:new Date().toISOString()};
    const {data:saved,error:writeError}=await admin.from('inventory_items').update(values).eq('workspace_id',workspace).eq('id',item.id).eq('version',item.version).eq('status','published').select('id');
    if(writeError) throw writeError; if(!saved?.length) throw new Error('The local item changed during refresh. Refresh inventory to reconcile it.');
  }
}

Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST') return jsonResponse({error:'Use POST.'},405);
  let wrote=false, attempted=false;
  try {
    const {user}=await authorizedUser(req), body=await req.json(), workspace=String(body.workspace_id || '');
    if(!/^[a-f0-9-]{36}$/i.test(workspace)) throw new EditError('Choose a valid workspace.');
    const admin=adminClient(); if(!await isMember(admin,user.id,workspace)) throw new EditError('You do not have access to this workspace.',403);
    const action=body.action;
    if(!['list','get','sync','product','seo','variant','stock','repair','publication-preview'].includes(action)) throw new EditError('Choose an inventory action.');
    const connection=await workspaceShopify(admin,req,user.id,workspace,action==='publication-preview' ? ['read_products','read_publications'] : ['list','get','sync','repair'].includes(action) ? ['read_products','read_inventory','read_locations'] : ['write_products','write_inventory','read_locations']);
    const {shop,token}=connection;
    const gql=(query:string,variables:any)=>shopifyGraphql<any>(shop,token,query,variables,connection.assertCurrent);
    if(action==='publication-preview') {
      if(!/^[a-f0-9-]{36}$/i.test(body.item_id||''))throw new EditError('Choose an item.');
      const {data:item,error}=await admin.from('inventory_items').select('*').eq('workspace_id',workspace).eq('id',body.item_id).maybeSingle();
      if(error)throw error;if(!item)throw new EditError('Item not found.',404);
      if(item.version!==body.expected_version)throw new EditError('Item changed. Refresh before publishing.',409);
      const catalog=await loadChannelCatalog(shop,token,connection.assertCurrent),plan=await publicationPlan(admin,user.id,workspace,item,catalog.channels);
      validateSalesPlan({...item,inspection_results:{...item.inspection_results,sales_plan:plan}},catalog.channels);
      return jsonResponse({plan,channels:catalog.channels.filter((c:any)=>plan.destinations.includes(c.key)).map((c:any)=>({key:c.key,name:c.name})),currency:catalog.shop.currencyCode});
    }
    if(action==='repair') {
      if(typeof body.itemId!=='string'||!/^[a-f0-9-]{36}$/i.test(body.itemId)) throw new EditError('Choose a valid item.');
      const {data:item,error}=await admin.from('inventory_items').select('*').eq('workspace_id',workspace).eq('id',body.itemId).maybeSingle();
      if(error)throw error;if(!item||item.status!=='published')throw new EditError('Choose a published item in this workspace.');
      const {data:existing,error:mapError}=await admin.from('shopify_product_mappings').select('*').eq('workspace_id',workspace).eq('item_id',item.id).maybeSingle();if(mapError)throw mapError;
      if(existing?.shopify_variant_gid){const live=await gql(detailQuery,{id:existing.shopify_variant_gid});if(live.productVariant){await connection.assertCurrent();await mirror(admin,workspace,live.productVariant,live.shop.currencyCode);return jsonResponse({repaired:false,message:'Shopify link checked and refreshed.'});}}
      const sku=String(item.sku||'').trim();if(!sku)throw new EditError('No unique reference is saved. Choose the correct listing manually before linking.',409);
      const {data:duplicates,error:duplicateError}=await admin.from('inventory_items').select('id').eq('workspace_id',workspace).eq('sku',item.sku);if(duplicateError)throw duplicateError;
      if(duplicates?.length!==1)throw new EditError('Several inventory items share this reference. Resolve the duplicate before linking.',409);
      let after=null;const candidates:any[]=[];const cursors=new Set();
      do {const page=await gql(listQuery,{after,query:`sku:"${sku.replace(/["\\]/g,'')}"`});candidates.push(...page.productVariants.nodes.filter((v:any)=>v.sku?.trim()===sku&&v.product.status!=='ARCHIVED'));if(!page.productVariants.pageInfo.hasNextPage)break;after=page.productVariants.pageInfo.endCursor;if(!after||cursors.has(after))throw new EditError('Shopify search could not finish. Try again.',502);cursors.add(after);}while(true);
      if(candidates.length!==1)throw new EditError(candidates.length?'Several Shopify listings match. No link was changed.':'No Shopify listing has this exact reference. The original listing may have been deleted; no replacement was created.',409);
      const candidate=candidates[0];
      const {data:claimed,error:claimError}=await admin.from('shopify_product_mappings').select('item_id').eq('workspace_id',workspace).eq('shopify_variant_gid',candidate.id);if(claimError)throw claimError;
      if(claimed?.some((m:any)=>m.item_id!==item.id))throw new EditError('This Shopify listing is linked to another inventory item.',409);
      const {error:saveError}=await admin.from('shopify_product_mappings').upsert({workspace_id:workspace,item_id:item.id,shopify_product_gid:candidate.product.id,shopify_variant_gid:candidate.id,sync_status:'succeeded',last_synced_at:new Date().toISOString(),last_error_code:null,last_error_message:null},{onConflict:'workspace_id,item_id'});if(saveError)throw saveError;
      const live=await gql(detailQuery,{id:candidate.id});await connection.assertCurrent();await mirror(admin,workspace,live.productVariant,live.shop.currencyCode);
      return jsonResponse({repaired:true,message:'Found the exact Shopify reference and repaired the link.'});
    }
    if(action==='sync') {
      if(!Array.isArray(body.itemIds)||body.itemIds.length>20||body.itemIds.some((id:any)=>typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id))) throw new EditError('Choose up to twenty valid app items.');
      if(!body.itemIds.length) return jsonResponse({synced:0,warnings:[]});
      const {data:mappings,error}=await admin.from('shopify_product_mappings').select('item_id,shopify_variant_gid').eq('workspace_id',workspace).in('item_id',body.itemIds);
      if(error) throw error;const ids=[...new Set((mappings||[]).map((m:any)=>m.shopify_variant_gid).filter(Boolean))];
      if(!ids.length) return jsonResponse({synced:0,warnings:[]});
      const result=await gql(`query MayFaireInventorySnapshots($ids:[ID!]!) { shop { currencyCode } nodes(ids:$ids) { ... on ProductVariant { ${fields.replace('inventoryLevels(first:100)','inventoryLevels(first:10)')} } } }`,{ids});
      const warnings=[],issues=[];let synced=0;
      function issue(id:any,message:string){warnings.push(message);for(const mapping of mappings||[])if(mapping.shopify_variant_gid===id)issues.push({itemId:mapping.item_id,message});}
      for(const [index,variant] of result.nodes.entries()) { if(!variant?.inventoryItem){issue(ids[index],'Linked Shopify listing missing. Stored details are not current.');continue;} try{await connection.assertCurrent();await mirror(admin,workspace,variant,result.shop.currencyCode);synced++;}catch{issue(variant.id,'Shopify refresh failed. Stored details may be out of date.');} }
      return jsonResponse({synced,warnings,issues});
    }
    if(action==='list') {
      if(body.after && (typeof body.after!=='string'||body.after.length>1000)) throw new EditError('Invalid page cursor.');
      const search=String(body.search || '').trim().slice(0,120).replace(/["\\]/g,'');
      const result=await gql(listQuery,{after:body.after || null,query:search ? `title:*${search.replace(/[^\p{L}\p{N}\s._-]/gu,'')}* OR sku:*${search.replace(/[^\p{L}\p{N}\s._-]/gu,'')}*` : null});
      return jsonResponse({shop:result.shop,items:result.productVariants.nodes,pageInfo:result.productVariants.pageInfo,checkedAt:new Date().toISOString()});
    }
    if(!/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(body.variantId)) throw new EditError('Choose a valid Shopify variant.');
    const before=await gql(detailQuery,{id:body.variantId}); const current=before.productVariant;
    if(!current) throw new EditError('This Shopify variant no longer exists.',404);
    if(action!=='get') {
      const edit=validateEdit(action,body,current);
      attempted=true;
      if(action==='product'||action==='seo') { const result=await gql(productMutation,{product:{id:current.product.id,...edit}});check(result.productUpdate); }
      if(action==='variant') { const result=await gql(variantMutation,{productId:current.product.id,variants:[{id:current.id,...edit}]});check(result.productVariantsBulkUpdate); }
      if(action==='stock') { const result=await gql(stockMutation,{key:`mayfaire-edit-${body.requestId}`,input:stockInput(body,current)});check(result.inventorySetQuantities); }
      wrote=true;
    }
    const latest=action==='get' ? before : await gql(detailQuery,{id:body.variantId});
    const warnings=[];
    try { await connection.assertCurrent();await mirror(admin,workspace,latest.productVariant,latest.shop.currencyCode); } catch { warnings.push('Shopify is current, but the app copy could not refresh. Refresh this item to try again.'); }
    if(wrote) {
      const {error}=await admin.from('audit_events').insert({workspace_id:workspace,actor_user_id:user.id,event_type:'shopify_inventory_edited',after_json:{action,variant_id:body.variantId,request_id:body.requestId || null}});
      if(error) warnings.push('Shopify saved, but the activity record could not be written.');
    }
    return jsonResponse({shop:latest.shop,shopDomain:shop.replace('.myshopify.com',''),variant:latest.productVariant,warnings,saved:wrote,checkedAt:new Date().toISOString()});
  } catch(error) {
    if(error instanceof Response) return jsonResponse({error:'Sign in to manage Shopify inventory.'},error.status);
    const uncertain=attempted && !(error instanceof EditError);
    return jsonResponse({error:(wrote ? 'Shopify accepted the change, but confirmation could not load. Refresh before making another change. ' : uncertain ? 'The save could not be confirmed. Refresh Shopify before retrying. ' : '')+errorMessage(error).slice(0,500),mayHaveSaved:wrote||uncertain},error instanceof EditError ? error.status : (error as any)?.status || 502);
  }
});
