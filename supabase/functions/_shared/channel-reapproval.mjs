// Channel-only repair accepts no price, stock, media, or product-create operation.
export async function publishMissingChannels({productId,selected,read,publish}) {
  if (!productId || !selected.length) throw new Error('Choose at least one enabled channel.');
  const results=[];
  for (const channel of selected) {
    let product=await read(productId,channel.publicationId);
    if (!product) throw new Error('The existing Shopify product is missing. Review it before retrying.');
    if(product.status!=='ACTIVE') throw new Error('The Shopify product is not active. Review it in Shopify.');
    if(!product.publishedOnPublication) {
      await publish(productId,channel.publicationId);
      product=await read(productId,channel.publicationId);
      if(!product?.publishedOnPublication) throw new Error(`Shopify did not confirm publication to ${channel.name}. Retry approval.`);
    }
    results.push({key:channel.key,name:channel.name,publicationId:channel.publicationId,status:'published_to_channel',downstreamStatus:'unverified'});
  }
  return results;
}
