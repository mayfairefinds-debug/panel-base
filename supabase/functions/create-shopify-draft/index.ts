import {existingShopifyProduct} from '../_shared/shopify-product-identity.mjs';
import {workspaceShopify} from '../_shared/workspace-connections.ts';
import { publicationPlan } from '../_shared/merchant-publishing.ts';
import {approvalPlan} from '../_shared/channel-policy.mjs';
import {publishMissingChannels} from '../_shared/channel-reapproval.mjs';
import {channelProductQuery} from '../_shared/sales_channels.ts';
import {publicListing,listingDisclaimer} from '../_shared/listing-evidence.mjs';
import {productSEO} from '../_shared/product-seo.mjs';
import { adminClient, authorizedUser, corsHeaders, errorMessage, isMember, jsonResponse } from "../_shared/http.ts";
import { shopifyGraphql as providerGraphql } from "../_shared/shopify_api.ts";
import { initializeShopifyStock } from "../_shared/shopify_stock.ts";
import { loadChannelCatalog, channelPricesMutation } from '../_shared/sales_channels.ts';
import { validateSalesPlan, whatnotMetafields, productWeight, SalesPlanError } from '../_shared/sales_plan.mjs';


function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

const productByTag = `query FindMayFaireProduct($query: String!) {
  products(first: 2, query: $query) { nodes { id title status variants(first: 1) { nodes { id } } } }
}`;

const productById = `query SavedMayFaireProduct($id: ID!) {
  product(id: $id) { id title status variants(first: 100) { nodes { id } } }
}`;

const createProduct = `mutation CreateMayFaireProduct($product: ProductCreateInput!, $media: [CreateMediaInput!]) {
  productCreate(product: $product, media: $media) {
    product { id title status variants(first: 1) { nodes { id } } }
    userErrors { field message }
  }
}`;

const activateProduct = `mutation ActivateMayFaireProduct($product: ProductUpdateInput!) {
  productUpdate(product: $product) {
    product { id status }
    userErrors { field message }
  }
}`;

const updateVariant = `mutation SetMayFaireProductPrice($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
  productVariantsBulkUpdate(productId: $productId, variants: $variants) {
    productVariants { id price }
    userErrors { field message }
  }
}`;

const publishProduct = `mutation PublishMayFaireProduct($id: ID!, $input: [PublicationInput!]!, $publicationId: ID!) {
  publishablePublish(id: $id, input: $input) {
    publishable { publishedOnPublication(publicationId: $publicationId) }
    userErrors { field message }
  }
}`;

function checkUserErrors(operation: Record<string, unknown>, label: string): void {
  const errors = operation.userErrors as Array<{ message?: string }> | undefined;
  if (errors?.length) throw new Error(`${label}: ${errors.map((error) => error.message ?? "Shopify rejected the request.").join("; ")}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Use POST." }, 405);

  const admin = adminClient();
  let workspaceId: string | undefined;
  let itemId: string | undefined;
  let shopifyProductId: string | undefined;
  let claimedPublish = false;
  try {
    const { user } = await authorizedUser(req);
    const body = await req.json();
    itemId = typeof body.item_id === "string" ? body.item_id : "";
    if (!/^[0-9a-f-]{36}$/i.test(itemId)) return jsonResponse({ error: "A valid item_id is required." }, 400);
    const requestedWorkspace=typeof body.workspace_id==='string'?body.workspace_id:'';
    if(!/^[0-9a-f-]{36}$/i.test(requestedWorkspace)||!await isMember(admin,user.id,requestedWorkspace))return jsonResponse({error:'Workspace access required.'},403);
    const { data: item, error: itemError } = await admin.from("inventory_items").select("*").eq("workspace_id",requestedWorkspace).eq("id", itemId).maybeSingle();
    if (itemError) throw itemError;
    if (!item) return jsonResponse({ error: "Item not found." }, 404);
    workspaceId = String(item.workspace_id);
    if (body.workspace_id !== workspaceId) return jsonResponse({error:'This workspace has no connected Shopify store.'},403);
    if (!Number.isSafeInteger(body.expected_version)) return jsonResponse({error:'Refresh the item before publishing.'},400);
    if (!await isMember(admin, user.id, workspaceId)) return jsonResponse({ error: "You do not have access to this item." }, 403);
    if (body.expected_version !== undefined && item.version !== body.expected_version) return jsonResponse({ error: 'The item changed before approval. Review the latest result before publishing.' }, 409);
    if (item.status === "published") {
      const { data: mapping } = await admin.from("shopify_product_mappings").select("shopify_product_gid").eq("workspace_id", workspaceId).eq("item_id", itemId).maybeSingle();
      return jsonResponse({ status: "published", item_id: itemId, product_id: mapping?.shopify_product_gid ?? null, already_published: true });
    }
    // "draft" is accepted for items approved by the earlier draft-only workflow.
    if (!["ready_for_review", "attention", "draft"].includes(item.status)) return jsonResponse({ error: "Finish the review before publishing this item to Shopify." }, 409);
    const manualApproval = item.status === "attention";
    if (manualApproval && item.inspection_results?.selling_price?.mode !== "manual") return jsonResponse({ error: "Save a manual selling price before approving after failed AI research." }, 409);
    if (!item.approved_price_minor || Number(item.approved_price_minor) <= Number(item.intake_cost_minor)) return jsonResponse({ error: "The approved selling price must be above the purchase cost." }, 400);
    let title = String(item.listing_title ?? item.title ?? "").trim();
    let description = String(item.description ?? "").trim();
    if (!title || !description || !item.condition) return jsonResponse({ error: "Add a title, description, and condition before approval." }, 400);

    const connection=await workspaceShopify(admin,req,user.id,workspaceId);
    const {shop,token}=connection;
    const shopifyGraphql=<T>(s:string,t:string,q:string,v:Record<string,unknown>)=>providerGraphql<T>(s,t,q,v,connection.assertCurrent);
    const catalog = await loadChannelCatalog(shop, token,connection.assertCurrent);
    if (catalog.shop.currencyCode !== 'USD') throw new SalesPlanError('This inventory uses USD. Match the Shopify store currency before publishing.');
    const selectedPlan=await publicationPlan(admin,user.id,workspaceId,item,catalog.channels);
    if(body.expected_plan!==JSON.stringify(selectedPlan)) return jsonResponse({error:'Publishing destinations changed. Reopen the publication preview.'},409);
    const effectiveItem={...item,inspection_results:{...item.inspection_results,sales_plan:selectedPlan}};
    const { plan, selected } = validateSalesPlan(effectiveItem, catalog.channels);
    if(item.inspection_results?.channel_reapproval?.pending) {
      const {data:mapping,error:mappingError}=await admin.from('shopify_product_mappings').select('shopify_product_gid').eq('workspace_id',workspaceId).eq('item_id',itemId).maybeSingle();
      if(mappingError)throw mappingError;
      shopifyProductId=mapping?.shopify_product_gid;
      if(!shopifyProductId)throw new Error('No existing Shopify product is linked. Review this item.');
      const {data:lease,error:leaseError}=await admin.rpc('claim_shopify_publish',{p_workspace_id:workspaceId,p_item_id:itemId,p_expected_version:item.version,p_actor_id:user.id});
      if(leaseError)throw leaseError;
      if(!lease)return jsonResponse({error:'Approval is already running. Refresh before retrying.'},409);
      claimedPublish=true;
      await connection.assertCurrent();
      const channelResults=await publishMissingChannels({productId:shopifyProductId,selected,
        read:async(id:string,publicationId:string)=>{const data:any=await shopifyGraphql(shop,token,channelProductQuery,{id,publicationId});return data.product;},
        publish:async(id:string,publicationId:string)=>{const data:any=await shopifyGraphql(shop,token,publishProduct,{id,input:[{publicationId}],publicationId});checkUserErrors(data.publishablePublish,'Channel publication failed');}
      });
      await connection.assertCurrent();
      const completedAt=new Date().toISOString();
      // Idempotent external publishing precedes local completion. A failed save remains retryable.
      const {error:auditError}=await admin.from('audit_events').insert({workspace_id:workspaceId,item_id:itemId,actor_user_id:user.id,event_type:'shopify_channels_approved',after_json:{shopify_product_gid:shopifyProductId,channels:channelResults}});
      if(auditError)throw auditError;
      const observations={...item.inspection_results,sales_plan:JSON.stringify(plan),channel_reapproval:{...item.inspection_results.channel_reapproval,pending:false,completed_at:completedAt}};
      const {data:completed,error:completionError}=await admin.from('inventory_items').update({status:'published',inspection_results:observations}).eq('workspace_id',workspaceId).eq('id',itemId).eq('version',item.version).select('id');
      if(completionError)throw completionError;
      if(!completed?.length)throw new Error('This item changed while approving. Refresh and retry to finish recording confirmed channels.');
      const {error:jobError}=await admin.from('shopify_publish_jobs').update({status:'succeeded',last_error:null,updated_at:completedAt,lease_expires_at:completedAt}).eq('workspace_id',workspaceId).eq('item_id',itemId);
      if(jobError)throw jobError;
      return jsonResponse({status:'published',item_id:itemId,product_id:shopifyProductId,channels:channelResults,channel_only:true});
    }
    const listing=publicListing(item,catalog.shop.name);title=listing.title;description=listing.description;

    const { data: claimed, error: claimError } = await admin.rpc("claim_shopify_publish", {
      p_workspace_id: workspaceId,
      p_item_id: itemId, p_expected_version: item.version, p_actor_id: user.id,
    });
    if (claimError) throw claimError;
    if (claimed !== true) {
      return jsonResponse({ error: "A publish request for this item is already running. Refresh the item before retrying." }, 409);
    }
    claimedPublish = true;
    const tag = `mayfaire-item-${itemId}`;
    let product: { id: string; title: string; status: string; variants: { nodes: Array<{ id: string }> } } | undefined;
    const {data:savedMapping,error:savedMappingError}=await admin.from('shopify_product_mappings').select('shopify_product_gid,shopify_variant_gid').eq('workspace_id',workspaceId).eq('item_id',itemId).maybeSingle();
    if(savedMappingError)throw savedMappingError;
    product=await existingShopifyProduct({mapping:savedMapping,
      readById:async(id:string)=>{const data=await shopifyGraphql<{product:typeof product}>(shop,token,productById,{id});return data.product;},
      readByTag:async()=>{const data=await shopifyGraphql<{products:{nodes:NonNullable<typeof product>[]}}>(shop,token,productByTag,{query:`tag:${tag}`});return data.products.nodes;}
    });
    shopifyProductId = product?.id;
    let isNewProduct = false;

    if (!product) {
      const { data: photos, error: photosError } = await admin.from("inventory_photos")
        .select("storage_key, original_filename, sort_order")
        .eq("workspace_id", workspaceId).eq("item_id", itemId).eq("upload_status", "uploaded")
        .is("removed_at", null).order("sort_order").limit(10);
      if (photosError) throw photosError;
      if (!photos?.length) throw new Error("Upload at least one product photo before approval.");
      const media = [];
      for (const photo of photos) {
        const { data: signed, error } = await admin.storage.from("inventory-originals").createSignedUrl(String(photo.storage_key), 3600);
        if (error) throw error;
        media.push({ originalSource: signed.signedUrl, alt: title, mediaContentType: "IMAGE" });
      }
      const created = await shopifyGraphql<{ productCreate: Record<string, unknown> }>(shop, token, createProduct, {
        product: {
          title,
          seo: productSEO({...listing,descriptionSuffix:listingDisclaimer}),
          descriptionHtml: `<p><strong>Condition:</strong> ${escapeHtml(listing.condition)}</p><p>${escapeHtml(description).replaceAll("\n", "<br>")}</p>`,
          vendor: String(listing.vendor || catalog.shop.name || 'MayFaire Finds'),
          productType: listing.productType || 'Jewelry',
          tags: [...listing.tags, tag],
          // Active products can be published to a channel; productCreate leaves it unpublished
          // until the explicit approval below calls publishablePublish.
          status: "ACTIVE",
        },
        media,
      });
      checkUserErrors(created.productCreate, "Product creation failed");
      product = created.productCreate.product as typeof product;
      if (!product?.id) throw new Error("Shopify did not return a product ID.");
      shopifyProductId = product.id;
      isNewProduct = true;
      const { error: initialMappingError } = await admin.from("shopify_product_mappings").upsert({
        workspace_id: workspaceId, item_id: itemId, shopify_product_gid: product.id,
        shopify_variant_gid: product.variants.nodes[0]?.id ?? null, sync_status: "pending",
        last_error_code: null, last_error_message: null,
      }, { onConflict: "workspace_id,item_id" });
      if (initialMappingError) throw initialMappingError;
    }

    const variantId = savedMapping?.shopify_variant_gid || product.variants.nodes[0]?.id;
    if (!variantId) throw new Error("Shopify product has no product variant to price.");
    const price = (Number(item.approved_price_minor) / 100).toFixed(2);
    const variantResult = await shopifyGraphql<{ productVariantsBulkUpdate: Record<string, unknown> }>(shop, token, updateVariant, {
      productId: product.id,
      variants: [{ id: variantId, price, ...(productWeight(item) ? { inventoryItem: {
        measurement: { weight: { value: productWeight(item), unit: 'GRAMS' } }, requiresShipping: true,
      } } : {}) }],
    });
    checkUserErrors(variantResult.productVariantsBulkUpdate, "Price update failed");

    const metafields = whatnotMetafields(plan, product.id, catalog.shop.currencyCode);
    if (metafields.length) {
      const updated: any = await shopifyGraphql(shop, token, channelPricesMutation, { metafields });
      checkUserErrors(updated.metafieldsSet, 'Whatnot price update failed');
    }

    await initializeShopifyStock(admin, shop, token, item, product.id, variantId,connection.assertCurrent);

    if (!isNewProduct) {
      const activated = await shopifyGraphql<{ productUpdate: Record<string, unknown> }>(shop, token, activateProduct, {
        product: { id: product.id, status: 'ACTIVE', title,
          descriptionHtml: `<p><strong>Condition:</strong> ${escapeHtml(listing.condition)}</p><p>${escapeHtml(description).replaceAll('\n', '<br>')}</p>`,
          vendor: String(listing.vendor || catalog.shop.name || 'MayFaire Finds'),
          productType: listing.productType || 'Jewelry',
          tags: [...listing.tags, tag],
        },
      });
      checkUserErrors(activated.productUpdate, "Product activation failed");
    }

    const channelResults = [];
    for (const channel of selected) {
      const published = await shopifyGraphql<{ publishablePublish: Record<string, unknown> }>(shop, token, publishProduct, {
        id: product.id, input: [{ publicationId: channel.publicationId }], publicationId: channel.publicationId,
      });
      checkUserErrors(published.publishablePublish, `Publishing to ${channel.name} failed`);
      const publishable = published.publishablePublish.publishable as { publishedOnPublication?: boolean } | null;
      if (!publishable?.publishedOnPublication) throw new Error(`Shopify did not confirm publication to ${channel.name}.`);
      channelResults.push({ key: channel.key, name: channel.name, status: 'published_to_channel', downstreamStatus:'unverified' });
    }

    await connection.assertCurrent();
    const completedAt = new Date().toISOString();
    const { error: mappingError } = await admin.from("shopify_product_mappings").upsert({
      workspace_id: workspaceId, item_id: itemId, shopify_product_gid: product.id,
      shopify_variant_gid: variantId, sync_status: "succeeded", last_synced_at: completedAt,
      last_error_code: null, last_error_message: null,
    }, { onConflict: "workspace_id,item_id" });
    if (mappingError) throw mappingError;
    const { error: completionError } = await admin.rpc('merchant_complete_publication', {
      p_workspace_id: workspaceId, p_item_id: itemId,
      p_listing: { approved_price_minor:Number(item.approved_price_minor),listing_title:title,description,brand:listing.brand,vendor:listing.vendor,product_type:listing.productType,tags:listing.tags,sales_plan:JSON.stringify(plan) },
      p_audit: { shopify_product_gid:product.id,shopify_variant_gid:variantId,publication_gids:selected.map(channel=>channel.publicationId),channels:channelResults,listing_evidence_checks:listing.changes,manual_approval:manualApproval },
    });
    if(completionError) throw completionError;
    return jsonResponse({ status: "published", item_id: itemId, product_id: product.id, product_title: product.title, channels: channelResults });
  } catch (error) {
    const message = errorMessage(error).slice(0, 500);
    if (workspaceId && itemId && claimedPublish) {
      const { error: recoveryMappingError } = await admin.from("shopify_product_mappings").upsert({
        workspace_id: workspaceId, item_id: itemId, sync_status: "failed",
        last_error_code: "shopify_publish_failed", last_error_message: message,
      }, { onConflict: "workspace_id,item_id" });
      if (recoveryMappingError) console.error("Could not persist Shopify recovery state", recoveryMappingError);
      await admin.from("shopify_publish_jobs")
        .update({ status: "failed", last_error: message, updated_at: new Date().toISOString(), lease_expires_at: new Date().toISOString() })
        .eq("workspace_id", workspaceId).eq("item_id", itemId);
    }
    if (error instanceof Response) return jsonResponse({ error: await error.text() }, error.status);
    return jsonResponse({
      error: shopifyProductId
        ? `Shopify product ${shopifyProductId} exists, but publication did not finish: ${message}. Retry publication to resume.`
        : message,
      status: shopifyProductId ? "partial" : "failed",
      product_id: shopifyProductId ?? null,
    }, error instanceof SalesPlanError ? 400 : 500);
  }
});
