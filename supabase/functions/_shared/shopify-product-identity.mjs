/** Resume an existing identity before considering creation. Never replace a missing saved listing implicitly. */
export async function existingShopifyProduct({mapping,readById,readByTag}){
 if(mapping?.shopify_product_gid){
  const product=await readById(mapping.shopify_product_gid);
  if(!product||product.id!==mapping.shopify_product_gid)throw Error('The saved Shopify listing is missing. Review its link; no replacement was created.');
  if(product.status==='ARCHIVED')throw Error('The saved Shopify listing is archived. Review it in Shopify before approving.');
  if(mapping.shopify_variant_gid&&!product.variants.nodes.some(v=>v.id===mapping.shopify_variant_gid))throw Error('The saved Shopify variant no longer matches. Review its link before approving.');
  return product;
 }
 const products=await readByTag();
 if(products.length>1)throw Error('Several Shopify products carry this item reference. Review the duplicates before approving.');
 return products[0];
}
